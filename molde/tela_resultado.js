// Resumo, secao 3 "Resultado": cartoes por nivel (receita a lucro), evolucao desde o inicio da janela, cascatas e "Gracas ao que".
// Gera HTML a partir do arquivo de dados; tela.js o converte nos nos que o motor da pagina desenha.
(function (T) {
  const { INK, MUT, LINE, AZUL, BOM, RUIM } = T.cores;
  const LAR = '#C8721F';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  const CARD = 'background:#fff;border:1px solid ' + LINE + ';border-radius:20px;box-shadow:0 1px 3px rgba(23,33,47,.07);padding:18px;display:flex;flex-direction:column;gap:10px;min-width:0';
  const COR = { rec: '#2670B8', bru: '#C8721F', ope: '#0E9A78', ant: '#8A5CC2', liq: '#C23B5A' };
  const NOME = { rec: 'Receita', bru: 'Resultado bruto', ope: 'Resultado operacional', ant: 'Resultado antes do IR', liq: 'Lucro líquido' };
  const RC = { r_rec: '#2670B8', r_bru: '#C8721F', r_ope: '#0E9A78', r_liq: '#C23B5A', c_rec: '#2670B8', c_cus: '#C8721F', c_des: '#0E9A78', c_fin: '#8A5CC2', c_imp: '#7C8CA3', r_lpa: '#8A5CC2' };
  const br = T.br, sg = T.sinal;
  const f1 = (x) => x.toFixed(1);
  const ceilPasso = (lo, st) => Math.ceil(lo / st - 1e-12) * st;
  const pc = (v, ap) => (v == null ? 'n.a.' : (ap ? '≈ ' : '') + (v >= 0 ? '+' : '−') + br(Math.abs(v), 1) + '%');
  const pcs = (v, d = 0) => (v == null ? '—' : (v >= 0 ? '+' : '−') + br(Math.abs(v), d) + '%');
  const cagrI = (v, i0, i1, n) => (v == null || v[i0] == null || v[i1] == null || v[i0] <= 0 || v[i1] <= 0 ? null : (Math.pow(v[i1] / v[i0], 1 / n) - 1) * 100);
  const mult = (v) => (v[0] && v[v.length - 1] && (v[0] > 0) === (v[v.length - 1] > 0) ? v[v.length - 1] / v[0] : null);
  const fmtBig = (v) => (v == null ? '—' : 'R$ ' + (Math.abs(v) >= 1000 ? br(v / 1000, 1) + ' bi' : br(v, 0) + ' mi'));
  const titulo = (n, t, sub) => '<div style="text-align:center;padding-bottom:6px"><h2 style="margin:0;font-size:24px;font-weight:800;text-transform:uppercase;letter-spacing:.03em"><span style="color:#B7C1CF;margin-right:12px">' + n + '.</span>' + esc(t) + '</h2><div style="color:' + MUT + ';font-size:13px;margin-top:5px">' + esc(sub) + '</div></div>';
  const subT = (t, s = '') => '<div style="display:flex;align-items:center;gap:14px;margin-top:18px"><div style="flex:1;border-top:1px solid #D5DCE6"></div><div style="text-align:center"><div style="font-weight:800;font-size:13.5px;text-transform:uppercase;letter-spacing:.04em">' + esc(t) + '</div>' + (s ? '<div style="font-size:12.5px;color:' + MUT + '">' + esc(s) + '</div>' : '') + '</div><div style="flex:1;border-top:1px solid #D5DCE6"></div></div>';
  const passos = (lo, hi, alvo = 5) => { for (const p of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) if ((hi - lo) / p <= alvo) return p; const e = Math.pow(10, Math.floor(Math.log10((hi - lo) / alvo))); for (const m of [1, 2, 5, 10]) if ((hi - lo) / (m * e) <= alvo) return m * e; return 10 * e; };   // faixa muito larga: passo em potencia de 10
  const wrap = (txt, n = 13) => { const ls = []; let cur = ''; for (const w of txt.split(/\s+/).filter(Boolean)) { if (cur.length + w.length + 1 > n && cur) { ls.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } return ls.concat([cur]); };
  const ordenaFins = (fins, folga) => { fins.sort((a, b) => a[0] - b[0]); for (let j = 1; j < fins.length; j++) if (fins[j][0] - fins[j - 1][0] < folga) fins[j][0] = fins[j - 1][0] + folga; };

  // ---------------------------------------------------------------- graficos
  function cascata(tit, iniRot, fimRot, b, nomes, w = 590, h = 250) {
    const itens = b.itens.filter((x) => Math.abs(x.valor) >= 0.05);
    const cols = [['ini', iniRot, b.inicio]].concat(itens.map((x) => [x.id, x.nome, x.valor])).concat([['fim', fimRot, b.fim]]);
    const n = cols.length, ml = 8, mr = 8, mt = 30, mb = 52;
    let acc = b.inicio; const niveis = [[0, b.inicio]];
    for (const [, , v] of cols.slice(1, -1)) { niveis.push([acc, acc + v]); acc += v; }
    niveis.push([0, b.fim]);
    const lo = Math.min(0, ...niveis.map(([a, c]) => Math.min(a, c))), hi = Math.max(...niveis.map(([a, c]) => Math.max(a, c))) * 1.12;
    const Y = (v) => mt + (h - mt - mb) * (1 - (v - lo) / (hi - lo)), cw = (w - ml - mr) / n, bw = cw * 0.58;
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="' + esc(tit) + '" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    o.push('<line x1="' + ml + '" y1="' + f1(Y(0)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(0)) + '" stroke="#D5DCE6"/>');
    cols.forEach(([k, nm, v], i) => {
      const [a, c] = niveis[i], x = ml + i * cw + (cw - bw) / 2, topo = Y(Math.max(a, c)), base = Y(Math.min(a, c));
      const cor = k === 'ini' || k === 'fim' ? (k === 'fim' ? AZUL : '#93A6C1') : v >= 0 ? '#14806A' : '#C9695E';
      o.push('<rect x="' + f1(x) + '" y="' + f1(topo) + '" width="' + f1(bw) + '" height="' + f1(Math.max(1.5, base - topo)) + '" rx="3" fill="' + cor + '"><title>' + esc(nm) + ': ' + esc(k !== 'ini' && k !== 'fim' ? sg(v, 1, '') : br(v, 1)) + ' R$ mi</title></rect>');
      const lab = k === 'ini' || k === 'fim' ? br(v, 0) : sg(v, 0, '');
      o.push('<text x="' + f1(x + bw / 2) + '" y="' + f1(topo - 6) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="' + INK + '" stroke="#fff" stroke-width="3.5" paint-order="stroke">' + lab + '</text>');
      wrap(nm, 12).slice(0, 3).forEach((ln, j) => o.push('<text x="' + f1(x + bw / 2) + '" y="' + (h - mb + 16 + j * 13) + '" text-anchor="middle" font-size="11" fill="' + MUT + '" font-weight="' + (k === 'ini' || k === 'fim' ? 700 : 500) + '">' + esc(ln) + '</text>'));
      if (i < n - 1) o.push('<line x1="' + f1(x + bw) + '" y1="' + f1(Y(c)) + '" x2="' + f1(x + cw) + '" y2="' + f1(Y(c)) + '" stroke="#B7C1CF" stroke-dasharray="3 3"/>');
    });
    o.push('</svg>');
    return o.join('');
  }

  function linhas(series, rot, o_) {
    const { quebra = null, w = 1180, h = 380, base100 = true, fmt = (v) => br(v, 0), dashAte = null, ymin = null, ticksFmt = (v) => br(v, 0), mr = 170, xstep = 1 } = o_ || {};
    const S = series.map(([nome, vals0, cor, lw]) => { const vals = vals0.map((x) => (x == null || !Number.isFinite(x) ? null : x)); const i0 = vals.findIndex((v) => v != null); return [nome, vals.map((x) => (x == null || (base100 && !vals[i0]) ? null : base100 ? x / vals[i0] * 100 : x)), cor, lw]; });
    const ml = 44, mt = 30, mb = 30, n = rot.length, todos = S.flatMap(([, v]) => v.filter((x) => x != null));
    if (!todos.length) return '<div style="color:' + MUT + ';font-size:12px;padding:16px 0">Sem dados no período.</div>';   // nenhum ponto na serie
    const mx = Math.max(...todos), mn = Math.min(...todos);
    let hi = mx > 0 ? mx * 1.06 : Math.abs(mn) * 0.12; const lo = mn >= 0 || ymin != null ? (ymin == null ? 0 : ymin) : mn * 1.1;
    if (!(hi > lo)) hi = lo + 1;   // serie toda igual (ex.: tudo zero): evita escala de altura zero
    const cw = (w - ml - mr) / (n - 1), X = (i) => ml + i * cw, Y = (v) => mt + (h - mt - mb) * (1 - (v - lo) / (hi - lo)), st = passos(lo, hi);
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Evolução desde ' + esc(rot[0]) + '" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    const gs = []; for (let g = ceilPasso(lo, st); g <= hi; g += st) gs.push(g);
    for (const g of gs) o.push('<line x1="' + ml + '" y1="' + f1(Y(g)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(g)) + '" stroke="#EDF0F5"/><text x="' + (ml - 8) + '" y="' + f1(Y(g) + 4) + '" text-anchor="end" font-size="11" fill="' + MUT + '">' + esc(ticksFmt(g)) + '</text>');
    if (base100) o.push('<line x1="' + ml + '" y1="' + f1(Y(100)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(100)) + '" stroke="#8E9AAC" stroke-dasharray="5 4"/>');
    rot.forEach((r, i) => { if ((i % xstep === 0 && (n - 1 - i >= xstep || i === n - 1)) || i === n - 1) o.push('<text x="' + f1(X(i)) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="11.5" fill="' + MUT + '">' + esc(r) + '</text>'); });
    const fins = [];
    for (const [nome, v, cor, lw] of S) {
      for (let i = 0; i < n - 1; i++) {
        if (v[i] == null || v[i + 1] == null) continue;
        const d = dashAte != null && i < dashAte ? ' stroke-dasharray="5 4"' : '';
        o.push('<line x1="' + f1(X(i)) + '" y1="' + f1(Y(v[i])) + '" x2="' + f1(X(i + 1)) + '" y2="' + f1(Y(v[i + 1])) + '" stroke="' + cor + '" stroke-width="' + lw + '" stroke-linecap="round"' + d + '/>');
      }
      v.forEach((x, i) => { if (x != null) o.push('<circle cx="' + f1(X(i)) + '" cy="' + f1(Y(x)) + '" r="' + (lw < 3 ? 3.2 : 4) + '" fill="#fff" stroke="' + cor + '" stroke-width="2"><title>' + esc(nome) + ' · ' + esc(rot[i]) + ': ' + esc(fmt(x)) + '</title></circle>'); });
      let last = -1; v.forEach((x, i) => { if (x != null) last = i; });
      if (last >= 0) fins.push([Y(v[last]), nome, v[last], cor, lw]);      // serie sem nenhum ponto nao tem rotulo final
    }
    ordenaFins(fins, 16);
    for (const [y, nome, vv, cor, lw] of fins) o.push('<text x="' + (w - mr + 10) + '" y="' + f1(y + 4) + '" font-size="12.5" font-weight="' + (lw >= 3 ? 800 : 600) + '" fill="' + cor + '">' + esc(nome) + (nome ? ' ' : '') + '<tspan fill="' + INK + '" font-weight="800">' + esc(fmt(vv)) + '</tspan></text>');
    o.push('</svg>');
    return o.join('');
  }
  const pctLinhas = (series, rot, w = 380, mr = 60) => linhas(series, rot, { w, h: 125, base100: false, fmt: (v) => br(v, 1) + '%', ticksFmt: (v) => br(v, 0) + '%', xstep: 3, mr });

  function miniBarras(rot, vals, cor, w = 380, h = 150, fmt = (v) => br(v, 0), unit = 'R$ mi') {
    const vv = vals.filter((v) => v != null); if (!vv.length) vv.push(0);
    const n = vals.length, ml = 6, mr = 6, mt = 18, mb = Math.min(...vv) < 0 ? 36 : 22, cw = (w - ml - mr) / n, bw = cw * 0.62;
    const mx = Math.max(Math.max(...vv), 0), mn = Math.min(Math.min(...vv), 0), amp = (mx - mn) || 1, Y = (v) => mt + (h - mt - mb) * (mx - v) / amp;
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    o.push('<line x1="' + ml + '" y1="' + f1(Y(0)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(0)) + '" stroke="#D5DCE6"/>');
    vals.forEach((v, i) => {
      const x = ml + i * cw + (cw - bw) / 2, ult = i === n - 1;
      const rotulo = () => o.push('<text x="' + f1(x + bw / 2) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="10.5" fill="' + MUT + '">' + esc(ult ? '12m' : rot[i]) + '</text>');
      if (v == null) { if (i % 3 === 0 || ult) rotulo(); return; }
      const [y0, y1] = v >= 0 ? [Y(v), Y(0)] : [Y(0), Y(v)];
      o.push('<rect x="' + f1(x) + '" y="' + f1(y0) + '" width="' + f1(bw) + '" height="' + f1(Math.max(2, y1 - y0)) + '" rx="2.5" fill="' + cor + '" opacity="' + (ult ? 1 : 0.5) + '"><title>' + esc(rot[i]) + ': ' + esc(fmt(v)) + ' ' + esc(unit) + '</title></rect>');
      if (i === 0 || i === n - 1) o.push('<text x="' + f1(x + bw / 2) + '" y="' + f1(v >= 0 ? y0 - 5 : y1 + 12) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + INK + '">' + esc(fmt(v)) + '</text>');
      if (i % 3 === 0 || ult) rotulo();
    });
    o.push('</svg>');
    return o.join('');
  }

  function evoSvg(rot, S, w = 1100, h = 380, mr = 240) {
    const n = rot.length, ml = 62, mt = 16, mb = 30;
    const ser = S.map(([k, nome, v, cor, lw]) => { const f = v.findIndex((x) => x != null && x > 0); return [k, nome, v, v.map((x, i) => (f < 0 || i < f || x == null ? null : (x / v[f] - 1) * 100)), cor, lw]; });
    const todos = ser.flatMap((s) => s[3].filter((x) => x != null)), mxr = Math.max(...todos) / 100 + 1, log = mxr > 6 && Math.min(...todos) > -90;
    let lo = Math.min(...todos, 0) < 0 ? Math.min(...todos, 0) * 1.12 : 0, hi = Math.max(...todos) * 1.08;
    if (log) { lo = (Math.min(...todos, 0) / 100 + 1) * 0.85; hi = mxr * 1.2; }
    const cw = (w - ml - mr) / (n - 1), X = (i) => ml + i * cw;
    const Y = log ? (p) => mt + (h - mt - mb) * (1 - (Math.log(p / 100 + 1) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) : (p) => mt + (h - mt - mb) * (1 - (p - lo) / (hi - lo));
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Evolução percentual desde o início da janela" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    let gs = [];
    if (log) gs = [-50, 0, 100, 200, 400, 900, 1900, 4900].filter((p) => lo <= p / 100 + 1 && p / 100 + 1 <= hi);
    else { const st = [10, 20, 25, 50, 100, 200, 500, 1000].find((p) => (hi - lo) / p <= 6); for (let g = ceilPasso(lo, st); g <= hi; g += st) gs.push(g); }
    for (const g of gs) o.push('<line x1="' + ml + '" y1="' + f1(Y(g)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(g)) + '" stroke="' + (g === 0 ? '#8E9AAC' : '#EDF0F5') + '"/><text x="' + (ml - 8) + '" y="' + f1(Y(g) + 4) + '" text-anchor="end" font-size="11" fill="' + MUT + '">' + esc(g ? pcs(g) : '0%') + '</text>');
    rot.forEach((r, i) => o.push('<text x="' + f1(X(i)) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="11.5" fill="' + MUT + '">' + esc(r) + '</text>'));
    const fins = [];
    for (const [k, nome, v, pv, cor, lw] of ser) {
      o.push('<g class="s_' + k + '">');
      for (let i = 0; i < n - 1; i++) if (pv[i] != null && pv[i + 1] != null) o.push('<line x1="' + f1(X(i)) + '" y1="' + f1(Y(pv[i])) + '" x2="' + f1(X(i + 1)) + '" y2="' + f1(Y(pv[i + 1])) + '" stroke="' + cor + '" stroke-width="' + lw + '" stroke-linecap="round"/>');
      pv.forEach((x, i) => { if (x != null) o.push('<circle cx="' + f1(X(i)) + '" cy="' + f1(Y(x)) + '" r="' + (lw < 3 ? 3.2 : 4) + '" fill="#fff" stroke="' + cor + '" stroke-width="2"><title>' + esc(nome) + ' · ' + esc(rot[i]) + ': ' + esc(pcs(x, 1)) + ' desde ' + esc(rot[0]) + ' (' + (k === 'r_lpa' ? 'R$ ' + esc(br(v[i], 2)) + ' por ação' : 'R$ ' + esc(br(v[i], 0)) + ' mi') + ')</title></circle>'); });
      let last = -1; pv.forEach((x, i) => { if (x != null) last = i; });
      if (last >= 0) fins.push([Y(pv[last]), k, nome, pv[last], cor, lw]); o.push('</g>');
    }
    ordenaFins(fins, 16);
    for (const [y, k, nome, vv, cor, lw] of fins) o.push('<text class="s_' + k + '" x="' + (w - mr + 10) + '" y="' + f1(y + 4) + '" font-size="12.5" font-weight="' + (lw >= 3 ? 800 : 600) + '" fill="' + cor + '">' + esc(nome) + ' <tspan fill="' + INK + '" font-weight="800">' + esc(pcs(vv)) + '</tspan></text>');
    o.push('</svg>');
    return [o.join(''), log];
  }

  function evoTriSvg(rot, ant, S, w = 1100, h = 380, mr = 240) {
    const n = rot.length, ml = 62, mt = 16, mb = 34;
    const vals = S.flatMap(([, , v]) => v.filter((p) => p[0] != null).map((p) => p[0]));
    let lo = Math.min(...vals, 0), hi = Math.max(...vals, 0); const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    const st = [5, 10, 20, 25, 50, 100].find((p) => (hi - lo) / p <= 7), gs = []; for (let g = Math.ceil(lo / st) * st; g <= hi; g += st) gs.push(g);
    const Y = (p) => mt + (h - mt - mb) * (1 - (p - lo) / (hi - lo)), cw = (w - ml - mr) / (n - 1), X = (i) => ml + i * cw;
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Variação contra o mesmo trimestre do ano anterior" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    for (const gv of gs) o.push('<line x1="' + ml + '" y1="' + f1(Y(gv)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(gv)) + '" stroke="' + (gv === 0 ? '#8E9AAC' : '#EDF0F5') + '"/><text x="' + (ml - 8) + '" y="' + f1(Y(gv) + 4) + '" text-anchor="end" font-size="11" fill="' + MUT + '">' + esc(gv ? pcs(gv) : '0%') + '</text>');
    rot.forEach((r, i) => o.push('<text x="' + f1(X(i)) + '" y="' + (h - 16) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + INK + '">' + esc(r) + '</text><text x="' + f1(X(i)) + '" y="' + (h - 3) + '" text-anchor="middle" font-size="10.5" fill="' + MUT + '">contra ' + esc(ant[i]) + '</text>'));
    const fins = [];
    for (const [k, nome, v, cor, lw] of S) {
      o.push('<g class="s_' + k + '">');
      for (let i = 0; i < n - 1; i++) if (v[i][0] != null && v[i + 1][0] != null) o.push('<line x1="' + f1(X(i)) + '" y1="' + f1(Y(v[i][0])) + '" x2="' + f1(X(i + 1)) + '" y2="' + f1(Y(v[i + 1][0])) + '" stroke="' + cor + '" stroke-width="' + lw + '" stroke-linecap="round"/>');
      v.forEach(([yy, va, vb], i) => { if (yy != null) o.push('<circle cx="' + f1(X(i)) + '" cy="' + f1(Y(yy)) + '" r="' + (lw < 3 ? 3.6 : 4.4) + '" fill="#fff" stroke="' + cor + '" stroke-width="2"><title>' + esc(nome) + ' · ' + esc(rot[i]) + ': ' + esc(pcs(yy, 1)) + ' contra ' + esc(ant[i]) + ' (R$ ' + esc(br(va, 0)) + ' mi contra R$ ' + esc(br(vb, 0)) + ' mi)</title></circle>'); });
      let last = -1; v.forEach((p, i) => { if (p[0] != null) last = i; });
      if (last < 0) { o.push('</g>'); continue; }   // serie sem nenhum ponto: nao desenha
      if (last >= 0) fins.push([Y(v[last][0]), k, nome, v[last][0], cor, lw]); o.push('</g>');
    }
    ordenaFins(fins, 16);
    for (const [y, k, nome, vv, cor, lw] of fins) o.push('<text class="s_' + k + '" x="' + (w - mr + 10) + '" y="' + f1(y + 4) + '" font-size="12.5" font-weight="' + (lw >= 3 ? 800 : 600) + '" fill="' + cor + '">' + esc(nome) + ' <tspan fill="' + INK + '" font-weight="800">' + esc(pcs(vv, 1)) + '</tspan></text>');
    o.push('</svg>');
    return o.join('');
  }

  // ---------------------------------------------------------------- secao
  T.resultado = function (D, recVis) {
    const per = D.periodos, S = D.series, R = D.resumo.resultado, anos = per.anos, nA = anos.length, n = nA + 1, rot = anos.concat(['12m']);
    const tk = recVis ? 'pgr' : 'pg', ult = nA - 1, i22 = ult - 3, i20 = ult - 5;
    const col = (id) => (S[id] ? S[id].v.slice(0, n) : new Array(n).fill(null));      // serie que a empresa nao tem: campo vazio
    const PF = D.perfil, sl = (k, padrao) => (PF ? (PF.slots[k] ? PF.slots[k].serie : null) : padrao);        // banco e seguradora: series e nomes do perfil
    const nomeSl = (k, padrao) => (PF && PF.slots[k] ? PF.slots[k].nome : padrao);
    if (PF) for (const k of ['rec', 'bru', 'ope']) if (PF.slots[k]) NOME[k] = PF.slots[k].nome;
    const X = { rec: col(sl('rec', 'dre_receita') || '_'), bru: col(sl('bru', 'dre_bruto') || '_'), ope: col(sl('ope', 'dre_ebit') || '_'), ant: col('dre_lair'), liq: col('dre_lucro') };
    const tem = (k) => X[k].some((v) => v != null);                    // cartao sem nenhum dado (ex.: holding sem receita na DRE) nao aparece
    const lrec = col('lucro_recorrente'), liqRep = X.liq.slice();
    if (recVis) X.liq = lrec.slice();
    const H = X;
    let LP = col('lpa_calculado'), LPR = col('lpa_recorrente'); if (recVis) [LP, LPR] = [LPR, LP];
    const SR = [['r_rec', nomeSl('rec', 'Receita'), H.rec, RC.r_rec, 2.2], ['r_bru', nomeSl('bru', 'Resultado bruto'), H.bru, RC.r_bru, 2.2], ['r_ope', nomeSl('ope', 'Resultado operacional'), H.ope, RC.r_ope, 2.2],
      ['r_liq', recVis ? 'Lucro líquido recorrente' : 'Lucro líquido', H.liq, RC.r_liq, 3.6], ['r_lpa', recVis ? 'LPA recorrente' : 'Lucro por ação', LP, RC.r_lpa, 2.4]]
      .filter(([, , v]) => !PF || v.some((x) => x != null));
    const blocos = [];
    const wEvo = window.matchMedia('(min-width: 1600px)').matches ? Math.min(1800, document.documentElement.clientWidth - (document.documentElement.classList.contains('cs-recolhido') ? 60 : 224)) - 100 : 1100;
    for (const [wk, s] of [['3', i22], ['5', i20], ['m', 0]]) {
      const [svg, lg] = evoSvg(rot.slice(s), SR.map(([k, nm, v, cor, lw]) => [k, nm, v.slice(s), cor, lw]), wEvo);
      blocos.push('<div class="gR' + wk + '_' + tk + '" style="display:none">' + svg + (lg ? '<div style="font-size:11.5px;color:' + MUT + ';margin-top:2px">Escala logarítmica: a mesma inclinação é o mesmo crescimento.</div>' : '') + '</div>');
    }
    const tri = R.trimestres, TRI_ATU = per.trimestres.slice(4), TRI_ANT = per.trimestres.slice(0, 4);
    const TQ = { rec: tri.receita, bru: tri.bruto, ope: tri.operacional, liq: recVis ? tri.lucro_recorrente : tri.lucro };
    const Sx = SR.filter((s) => s[0] !== 'r_lpa').map(([k, nm, , cor, lw]) => [k, nm, TQ[k.slice(2)].map((q) => [q.variacao, q.atual, q.anterior]), cor, lw]);
    const nota = (tipo) => (D.resumo.explicacoes.find((e) => e.tipo === tipo) || {}).texto;
    let notaT = 'Cada ponto compara o trimestre com o mesmo trimestre do ano anterior, o que tira a sazonalidade. Só há 4 comparações porque a plataforma tem os trimestres de ' + per.trimestres[0] + ' em diante (4T = exercício menos 9 meses, C).';
    if (nota('nota_trimestral')) notaT += ' ' + nota('nota_trimestral');
    blocos.push('<div class="gRt_' + tk + '" style="display:none">' + evoTriSvg(TRI_ATU, TRI_ANT, Sx, wEvo) + '<div style="font-size:11.5px;color:' + MUT + ';margin-top:4px;max-width:1100px">' + esc(notaT) + '</div></div>');
    const inputs = '<input class="wr" type="radio" name="jan_' + tk + '" id="w3_' + tk + '"><input class="wr" type="radio" name="jan_' + tk + '" id="w5_' + tk + '" checked><input class="wr" type="radio" name="jan_' + tk + '" id="wm_' + tk + '"><input class="wr" type="radio" name="jan_' + tk + '" id="wt_' + tk + '">'
      + '<input class="wr" type="radio" name="vis_' + tk + '" id="vr_' + tk + '" checked>' + Object.keys(RC).filter((k) => k.startsWith('r_')).map((k) => '<input class="wr" type="checkbox" id="k_' + k + '_' + tk + '"' + (k === 'r_lpa' ? '' : ' checked') + '>').join('');
    const tabs = '<div class="tabrow"><label for="w3_' + tk + '" class="l3_' + tk + '">3 anos</label><label for="w5_' + tk + '" class="l5_' + tk + '">5 anos</label><label for="wm_' + tk + '" class="lm_' + tk + '">Tudo desde ' + rot[0] + '</label><label for="wt_' + tk + '" class="lt_' + tk + '">Trimestres</label></div>';
    const chip = (ks, nomes) => ks.map((k, i) => '<label for="k_' + k + '_' + tk + '" class="kk_' + k + '"><i style="background:' + RC[k] + '"></i>' + esc(nomes[i]) + '</label>').join('');
    const chipsR = '<div class="chips_' + tk + ' chipsR_' + tk + '">' + chip(SR.map((s) => s[0]), SR.map((s) => s[1])) + '</div>';
    const evo = '<div style="' + CARD + ';padding:16px 18px;position:relative">' + inputs + tabs + chipsR + '<div class="vw_' + tk + '">' + blocos.join('') + '</div></div>';

    // cartoes e LPA. Em tela larga os graficos sao desenhados na largura real (a letra nao amplia) e os cartoes ficam numa linha so
    const larga = window.matchMedia('(min-width: 1600px)').matches;
    const menu = document.documentElement.classList.contains('cs-recolhido') ? 60 : 224;
    const area = Math.min(1800, document.documentElement.clientWidth - menu) - 64;
    const nCartoes = ['rec', 'bru', 'ope'].filter((k) => !PF || tem(k)).length + 1;
    const wCartao = larga ? Math.round((area - 14 * (nCartoes - 1)) / nCartoes - 36) : 590;
    const wInteiro = larga ? area - 36 : 1160, wMeio = larga ? Math.round((area - 14) / 2 - 36) : 590;
    const rec = X.rec, marg = (k) => X[k].map((v, i) => (v == null || !rec[i] ? null : v / rec[i] * 100));
    const cresc = [null].concat(Array.from({ length: n - 2 }, (_, j) => (H.rec[j + 1] / H.rec[j] - 1) * 100)).concat([null]);
    const cg = (v) => [cagrI(v, i22, ult, 3), cagrI(v, i20, ult, 5)];
    const card = (k, painel, leg, extra = '') => {
      const [c3, c5] = cg(H[k]), m = mult(H[k]);
      const chip_ = m ? '<span style="font-size:12px;font-weight:700;border-radius:6px;padding:3px 8px;background:' + ((m || 1) >= 1 ? '#E3F5EB' : '#FBE9E5') + ';color:' + ((m || 1) >= 1 ? BOM : RUIM) + ';white-space:nowrap">×' + br(m, 1) + ' desde ' + rot[0] + '</span>' : '';
      return '<div style="' + CARD + ';padding:16px 18px;gap:4px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + MUT + '">' + esc(recVis && k === 'liq' ? 'Lucro líquido recorrente' : NOME[k]) + '</div>' + chip_ + '</div>'
        + '<div style="font-size:26px;font-weight:700;letter-spacing:-.02em;line-height:1.1">' + esc(fmtBig(X[k][X[k].length - 1])) + ' <span style="font-size:12px;color:' + MUT + ';font-weight:500">12 meses</span></div>'
        + '<div style="font-size:12px;color:' + MUT + '">CAGR 3a <b style="color:' + INK + '">' + esc(pc(c3)) + '</b> · CAGR 5a <b style="color:' + INK + '">' + esc(pc(c5)) + '</b></div>' + extra
        + miniBarras(rot, X[k], COR[k], wCartao, 140) + '<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + MUT + ';margin-top:6px">' + esc(leg) + '</div>' + pctLinhas(painel, rot, wCartao, 60) + '</div>';
    };
    const [r3, r5] = cg(recVis ? liqRep : lrec);
    const ex = '<div style="font-size:12px;color:' + MUT + '">' + (recVis ? 'Reportado' : 'Sem não recorrentes') + ' · CAGR 3a <b style="color:' + INK + '">' + esc(pc(r3)) + '</b> · CAGR 5a <b style="color:' + INK + '">' + esc(pc(r5)) + '</b></div>';
    const dRec = PF ? 'das ' + NOME.rec.toLowerCase() : 'da receita';
    const cards = [!PF || tem('rec') ? card('rec', [['', cresc, COR.rec, 2.6]], PF ? 'Crescimento anual · ' + NOME.rec.toLowerCase() : 'Crescimento anual da receita') : null,
      !PF || tem('bru') ? card('bru', [['', marg('bru'), COR.bru, 2.6]], 'Margem · % ' + dRec) : null,
      !PF || tem('ope') ? card('ope', [['', marg('ope'), COR.ope, 2.6]], 'Margem · % ' + dRec) : null,
      card('liq', [['', marg('liq'), COR.liq, 2.6]], 'Margem líquida · % ' + dRec, ex)].filter(Boolean);
    const [l3, l5] = cg(LP), [q3, q5] = cg(LPR), mL = mult(LP), brl = (v) => 'R$ ' + br(v, 2);
    const chipL = mL ? '<span style="font-size:12px;font-weight:700;border-radius:6px;padding:3px 8px;background:#E3F5EB;color:' + BOM + ';white-space:nowrap">×' + br(mL, 1) + ' desde ' + rot[0] + '</span>' : '';
    cards.push('<div style="' + CARD + ';padding:16px 18px;gap:4px;grid-column:1/-1"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + MUT + '">' + (recVis ? 'LPA recorrente' : 'Lucro por ação (LPA)') + ' · ' + D.empresa.classe + '</div>' + chipL + '</div>'
      + '<div style="font-size:26px;font-weight:700;letter-spacing:-.02em;line-height:1.1">' + esc(brl(LP[LP.length - 1])) + ' <span style="font-size:12px;color:' + MUT + ';font-weight:500">12 meses</span></div>'
      + '<div style="font-size:12px;color:' + MUT + '">CAGR 3a <b style="color:' + INK + '">' + esc(pc(l3)) + '</b> · CAGR 5a <b style="color:' + INK + '">' + esc(pc(l5)) + '</b></div>'
      + '<div style="font-size:12px;color:' + MUT + '">' + (recVis ? 'Reportado' : 'Sem não recorrentes') + ' (' + esc(brl(LPR[LPR.length - 1])) + ') · CAGR 3a <b style="color:' + INK + '">' + esc(pc(q3)) + '</b> · CAGR 5a <b style="color:' + INK + '">' + esc(pc(q5)) + '</b></div>'
      + miniBarras(rot, LP, '#8A5CC2', wInteiro, 150, (v) => br(v, 2), 'R$ por ação') + '</div>');
    const grade = '<div class="pg-cartoes" style="--n:' + nCartoes + '">' + cards.join('') + '</div>';

    // cascatas
    const nm = { receita: 'Receita', margem_bruta: 'Resultado bruto', despesas: 'Resultado operacional', financeiro: 'Resultado financeiro' };
    const [c1, c2] = R.cascatas;
    const box = (tt, g) => '<div style="' + CARD + ';padding:16px 18px;gap:4px"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + MUT + '">' + tt + '</div>' + g + '</div>';
    const ponte = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:14px">'
      + [c1, c2].map((c) => c ? box('Resultado antes do IR · ' + c.para + ' contra ' + c.de + ' · R$ mi', cascata(c.para, c.de, c.para, c, nm, wMeio, 250))
        : box('Resultado antes do IR', '<div style="color:' + MUT + ';font-size:12px;padding:20px 0">Sem dados: a empresa não publica resultado bruto nos dois períodos comparados.</div>')).join('') + '</div>';

    // "Gracas ao que": textos lidos nas notas (curadoria); sem eles, o bloco fica vazio
    const col_ = (c) => {
      if (!c) return '';
      const ex_ = D.resumo.explicacoes.filter((e) => e.periodo === c.para && e.comparado_com === c.de);
      const itens = ex_.filter((e) => e.tipo === 'item').sort((a, b) => a.ordem - b.ordem), leitura = ex_.find((e) => e.tipo === 'leitura');
      const lc = c.lucro_controladores;
      const tit = c.para + ' contra ' + c.de + ' · lucro ' + pcs(lc.variacao, 1) + ' (R$ ' + br(lc.para, 1) + ' mi contra R$ ' + br(lc.de, 1) + ' mi)';
      const li = itens.map((e) => '<li style="margin:0 0 6px">' + esc(e.texto) + ' <span style="color:' + MUT + ';font-size:11px">(' + esc(e.camada) + ')</span></li>').join('');
      const lei = leitura ? '<div style="margin-top:6px;font-size:13px"><b>Leitura:</b> ' + esc(leitura.texto) + '</div>' : '';
      const fonte = (itens[0] || {}).fonte || '';
      return '<div style="' + CARD + ';padding:16px 18px;gap:6px"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:' + MUT + '">' + esc(tit) + '</div><ul style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.5">' + li + '</ul>' + lei + '<div style="margin-top:8px;font-size:11px;color:' + MUT + '">' + esc(fonte) + '</div></div>';
    };
    const expl = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:14px">' + col_(c1) + col_(c2) + '</div>';
    const obs = nota('observacao');
    const leg = (obs ? 'Observações: ' + obs + ' ' : '') + 'Evolução % e CAGR sobre anos fechados (' + anos[i22] + '→' + anos[ult] + ' e ' + anos[i20] + '→' + anos[ult] + '); 0% = início da janela; aba Trimestres: variação contra o mesmo trimestre do ano anterior. '
      + (PF ? '' : 'Cascata: receita = crescimento da receita à margem bruta anterior; bruto = variação da margem bruta; operacional = despesas operacionais; a cascata termina no resultado antes do IR, antes de imposto e minoritários. ') + 'R (DRE) e C (índices, margens, CAGR). '
      + 'LPA (C): lucro dos controladores ÷ média ponderada de ações da nota de LPA (' + D.empresa.classe + '), anos fechados e 12 meses.';
    return titulo(3, 'Resultado', (PF ? PF.sub_resultado : 'receita → resultado bruto → resultado operacional → lucro líquido') + (recVis ? ' · visão recorrente: lucro e LPA sem não recorrentes' : ''))
      + subT('Cada nível e sua margem', 'R$ mi; 12m = 12 meses até o ' + per.trimestre_atual + '; LPA em R$ por ação') + grade
      + subT('Evolução desde o início da janela', '0% = ponto de partida da janela · Trimestres: variação contra o mesmo trimestre do ano anterior') + evo
      + (PF ? '' : subT('Graças ao quê', 'variação do resultado antes do IR; todas as barras: maior é melhor') + ponte + expl)
      + '<div style="font-size:11.5px;color:' + MUT + ';margin-top:6px;max-width:1100px">' + esc(leg) + '</div>';
  };

  // converte HTML em nos do motor da pagina: [tag, atributos, filhos] ou texto
  T.nos = function (html) {
    const t = document.createElement('template'); t.innerHTML = html;
    const conv = (n) => {
      if (n.nodeType === 3) return n.nodeValue;
      const at = {}; for (const a of Array.from(n.attributes)) at[a.name] = a.value;
      return [n.localName, at, Array.from(n.childNodes).map(conv)];
    };
    return Array.from(t.content.childNodes).map(conv);
  };
})(window.Tela);
