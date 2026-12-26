// Resumo, secao 3 "Resultado": cartoes por nivel (receita a lucro), evolucao desde o inicio da janela, cascatas e "Gracas ao que".
// Gera HTML a partir do arquivo de dados; tela.js o converte nos nos que o motor da pagina desenha.
(function (T) {
  const { INK, MUT, LINE, AZUL, BOM, RUIM } = T.cores;
  const LAR = '#C8721F';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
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
  const fmtBig = T.grana;
  const titulo = (n, t, sub) => '<div class="pg-cab"><h2 class="pg-h2"><span class="pg-n">' + n + '.</span>' + esc(t) + '</h2><div class="pg-sub">' + esc(sub) + '</div></div>';
  const subT = (t, s = '') => '<div style="display:flex;align-items:center;gap:14px;margin-top:18px"><div style="flex:1;border-top:1px solid #D5DCE6"></div><div style="text-align:center"><div style="font-weight:800;font-size:17px;letter-spacing:-.01em">' + esc(t) + '</div>' + (s ? '<div style="font-size:14px;color:' + MUT + '">' + esc(s) + '</div>' : '') + '</div><div style="flex:1;border-top:1px solid #D5DCE6"></div></div>';
  const passos = (lo, hi, alvo = 5) => { for (const p of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) if ((hi - lo) / p <= alvo) return p; const e = Math.pow(10, Math.floor(Math.log10((hi - lo) / alvo))); for (const m of [1, 2, 5, 10]) if ((hi - lo) / (m * e) <= alvo) return m * e; return 10 * e; };   // faixa muito larga: passo em potencia de 10
  const wrap = (txt, n = 13) => { const ls = []; let cur = ''; for (const w of txt.split(/\s+/).filter(Boolean)) { if (cur.length + w.length + 1 > n && cur) { ls.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } return ls.concat([cur]); };
  const ordenaFins = (fins, folga) => { fins.sort((a, b) => a[0] - b[0]); for (let j = 1; j < fins.length; j++) if (fins[j][0] - fins[j - 1][0] < folga) fins[j][0] = fins[j - 1][0] + folga; };

  // ---------------------------------------------------------------- graficos
  // de um resultado ao outro. Em tela larga, colunas; no celular, uma linha por causa, com o nome por extenso
  function cascata(tit, iniRot, fimRot, b, nomes, w = 590, h = 270) {
    const itens = b.itens.filter((x) => Math.abs(x.valor) >= 0.05);
    const cols = [['ini', iniRot, b.inicio]].concat(itens.map((x) => [x.id, x.nome, x.valor])).concat([['fim', fimRot, b.fim]]);
    const E = T.escalaMi(cols.map((c) => c[2])), num = (v, k) => (k === 'ini' || k === 'fim' ? '' : v > 0 ? '+' : '') + T.br(v / E.div, E.div > 1 ? 1 : 0);
    let acc = b.inicio; const niveis = [[0, b.inicio]];
    for (const [, , v] of cols.slice(1, -1)) { niveis.push([acc, acc + v]); acc += v; }
    niveis.push([0, b.fim]);
    const cor = (k, v) => (k === 'ini' ? '#93A6C1' : k === 'fim' ? AZUL : v >= 0 ? '#14806A' : '#C9695E');
    const lo = Math.min(0, ...niveis.map(([a, c]) => Math.min(a, c))), topo = Math.max(...niveis.map(([a, c]) => Math.max(a, c)));
    if (w < 460) {
      const X = (v) => (v - lo) / ((topo - lo) || 1) * 100;
      return '<div class="cs-lin" role="img" aria-label="' + esc(tit) + '">' + cols.map(([k, nm, v], i) => {
        const [a, c] = niveis[i], e = X(Math.min(a, c)), l = Math.max(1, X(Math.max(a, c)) - e);
        return '<div class="' + (k === 'ini' || k === 'fim' ? 'tot' : '') + '"><span>' + esc(nm) + '</span><b style="color:' + (k === 'ini' || k === 'fim' ? INK : v >= 0 ? BOM : RUIM) + '">' + num(v, k) + '</b><u><i style="left:' + f1(Math.min(e, 99)) + '%;width:' + f1(l) + '%;background:' + cor(k, v) + '"></i></u></div>';
      }).join('') + '</div>';
    }
    const n = cols.length, ml = 4, mr = 4, mt = 30, mb = 46, hi = topo * 1.06 || 1;
    const Y = (v) => mt + (h - mt - mb) * (1 - (v - lo) / (hi - lo)), cw = (w - ml - mr) / n, bw = Math.min(110, cw * 0.62);
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="' + esc(tit) + '" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    o.push('<line x1="' + ml + '" y1="' + f1(Y(0)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(0)) + '" stroke="#D5DCE6"/>');
    cols.forEach(([k, nm, v], i) => {
      const [a, c] = niveis[i], x = ml + i * cw + (cw - bw) / 2, tp = Y(Math.max(a, c)), base = Y(Math.min(a, c)), ponta = k === 'ini' || k === 'fim';
      o.push('<rect x="' + f1(x) + '" y="' + f1(tp) + '" width="' + f1(bw) + '" height="' + f1(Math.max(1.5, base - tp)) + '" rx="3" fill="' + cor(k, v) + '"><title>' + esc(nm) + ': ' + (ponta ? '' : v > 0 ? '+' : '') + br(v, 1) + ' R$ mi</title></rect>');
      o.push('<text x="' + f1(x + bw / 2) + '" y="' + f1(tp - 7) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + (ponta ? INK : v >= 0 ? BOM : RUIM) + '" stroke="#fff" stroke-width="3.5" paint-order="stroke">' + num(v, k) + '</text>');
      wrap(nm, Math.max(9, Math.floor(cw / 7.4))).slice(0, 3).forEach((ln, j) => o.push('<text x="' + f1(x + bw / 2) + '" y="' + (h - mb + 18 + j * 15) + '" text-anchor="middle" font-size="13" fill="' + (ponta ? INK : MUT) + '" font-weight="' + (ponta ? 700 : 500) + '">' + esc(ln) + '</text>'));
      if (i < n - 1) o.push('<line x1="' + f1(x + bw) + '" y1="' + f1(Y(c)) + '" x2="' + f1(x + cw) + '" y2="' + f1(Y(c)) + '" stroke="#B7C1CF" stroke-dasharray="3 3"/>');
    });
    o.push('</svg>');
    return o.join('');
  }

  function linhas(series, rot, o_) {
    const { quebra = null, w = 1180, h = 380, base100 = true, fmt = (v) => br(v, 0), dashAte = null, ymin = null, ticksFmt = (v) => br(v, 0), mr = 170, xstep = 1, alvo = 5 } = o_ || {};
    const S = series.map(([nome, vals0, cor, lw]) => { const vals = vals0.map((x) => (x == null || !Number.isFinite(x) ? null : x)); const i0 = vals.findIndex((v) => v != null); return [nome, vals.map((x) => (x == null || (base100 && !vals[i0]) ? null : base100 ? x / vals[i0] * 100 : x)), cor, lw]; });
    const ml = 40, mt = 14, mb = 28, n = rot.length, todos = S.flatMap(([, v]) => v.filter((x) => x != null));
    if (!todos.length) return '<div style="color:' + MUT + ';font-size:12px;padding:16px 0">Sem dados no período.</div>';   // nenhum ponto na serie
    const mx = Math.max(...todos), mn = Math.min(...todos);
    let hi = mx > 0 ? mx * 1.06 : Math.abs(mn) * 0.12; const lo = mn >= 0 || ymin != null ? (ymin == null ? 0 : ymin) : mn * 1.1;
    if (!(hi > lo)) hi = lo + 1;   // serie toda igual (ex.: tudo zero): evita escala de altura zero
    const cw = (w - ml - mr) / (n - 1), X = (i) => ml + i * cw, Y = (v) => mt + (h - mt - mb) * (1 - (v - lo) / (hi - lo)), st = passos(lo, hi, alvo);
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Evolução desde ' + esc(rot[0]) + '" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    const gs = []; for (let g = ceilPasso(lo, st); g <= hi; g += st) gs.push(g);
    for (const g of gs) o.push('<line x1="' + ml + '" y1="' + f1(Y(g)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(g)) + '" stroke="#EDF0F5"/><text x="' + (ml - 8) + '" y="' + f1(Y(g) + 4) + '" text-anchor="end" font-size="12" fill="' + MUT + '">' + esc(ticksFmt(g)) + '</text>');
    if (base100) o.push('<line x1="' + ml + '" y1="' + f1(Y(100)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(100)) + '" stroke="#8E9AAC" stroke-dasharray="5 4"/>');
    rot.forEach((r, i) => { if ((i % xstep === 0 && (n - 1 - i >= xstep || i === n - 1)) || i === n - 1) o.push('<text x="' + f1(X(i)) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="12.5" fill="' + MUT + '">' + esc(r) + '</text>'); });
    const fins = [];
    for (const [nome, v, cor, lw] of S) {
      for (let i = 0; i < n - 1; i++) {
        if (v[i] == null || v[i + 1] == null) continue;
        const d = dashAte != null && i < dashAte ? ' stroke-dasharray="5 4"' : '';
        o.push('<line x1="' + f1(X(i)) + '" y1="' + f1(Y(v[i])) + '" x2="' + f1(X(i + 1)) + '" y2="' + f1(Y(v[i + 1])) + '" stroke="' + cor + '" stroke-width="' + lw + '" stroke-linecap="round"' + d + '/>');
      }
      v.forEach((x, i) => { if (x != null) o.push('<circle cx="' + f1(X(i)) + '" cy="' + f1(Y(x)) + '" r="' + (lw < 3 ? 3.2 : 4) + '" fill="#fff" stroke="' + cor + '" stroke-width="2"><title>' + esc(nome) + ' · ' + esc(rot[i]) + ': ' + esc(fmt(x)) + '</title></circle>'); });
      let last = -1; v.forEach((x, i) => { if (x != null) last = i; });
      if (last >= 0) fins.push([Y(v[last]), nome, v[last], cor, lw, X(last)]);      // serie sem nenhum ponto nao tem rotulo final
    }
    ordenaFins(fins, 16);
    for (const [y, nome, vv, cor, lw, xf] of fins) o.push('<text x="' + f1((fins.length === 1 ? xf : w - mr) + 10) + '" y="' + f1(y + 4) + '" font-size="13.5" font-weight="' + (lw >= 3 ? 800 : 600) + '" fill="' + cor + '">' + esc(nome) + (nome ? ' ' : '') + '<tspan fill="' + INK + '" font-weight="800">' + esc(fmt(vv)) + '</tspan></text>');
    o.push('</svg>');
    return o.join('');
  }
  const pctLinhas = (series, rot, w = 380, mr = 60) => linhas(series, rot.map((r) => (w < 560 ? String(r).replace(/^20(?=\d\d$)/, '') : r)), { w, h: 132, base100: false, alvo: 3, fmt: (v) => br(v, 1) + '%', ticksFmt: (v) => br(v, 0) + '%', xstep: w < 300 ? 3 : 2, mr });

  // uma barra por exercicio, com o valor de cada uma em cima. O ano vai com dois digitos quando a barra e estreita
  function miniBarras(rot, vals, cor, w = 380, h = 170, fmt = (v) => T.curto(v), dica = fmt) {
    const vv = vals.filter((v) => v != null); if (!vv.length) vv.push(0);
    const n = vals.length, neg = Math.min(...vv) < 0, mt = 22, mb = neg ? 40 : 22, cw = w / n, bw = Math.min(64, cw * 0.66), fs = cw < 27 ? 11 : cw < 34 ? 12 : 13;
    const mx = Math.max(Math.max(...vv), 0), mn = Math.min(Math.min(...vv), 0), amp = (mx - mn) || 1, Y = (v) => mt + (h - mt - mb) * (mx - v) / amp;
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif;font-variant-numeric:tabular-nums">'];
    o.push('<line x1="0" y1="' + f1(Y(0)) + '" x2="' + w + '" y2="' + f1(Y(0)) + '" stroke="#D5DCE6"/>');
    vals.forEach((v, i) => {
      const x = i * cw + (cw - bw) / 2, ult = i === n - 1, meio = f1(x + bw / 2);
      o.push('<text x="' + meio + '" y="' + (h - 5) + '" text-anchor="middle" font-size="12.5" font-weight="' + (ult ? 700 : 500) + '" fill="' + (ult ? INK : MUT) + '">' + esc(ult ? '12m' : cw < 44 ? String(rot[i]).slice(2) : rot[i]) + '</text>');
      if (v == null) { o.push('<text x="' + meio + '" y="' + f1(Y(0) - 5) + '" text-anchor="middle" font-size="12" fill="' + MUT + '">—</text>'); return; }
      const [y0, y1] = v >= 0 ? [Y(v), Y(0)] : [Y(0), Y(v)];
      o.push('<rect x="' + f1(x) + '" y="' + f1(y0) + '" width="' + f1(bw) + '" height="' + f1(Math.max(2, y1 - y0)) + '" rx="3" fill="' + cor + '" opacity="' + (ult ? 1 : 0.5) + '"><title>' + esc(rot[i]) + ': ' + esc(dica(v)) + '</title></rect>');
      o.push('<text x="' + meio + '" y="' + f1(v >= 0 ? y0 - 6 : y1 + 14) + '" text-anchor="middle" font-size="' + fs + '" font-weight="' + (ult ? 800 : 600) + '" fill="' + (ult ? INK : '#3F4D61') + '">' + esc(fmt(v)) + '</text>');
    });
    o.push('</svg>');
    return o.join('');
  }
  // tela estreita: o nome e o numero final de cada linha vao embaixo do grafico, por extenso, em vez de espremidos ao lado
  const legendaFim = (L) => '<div class="ev-leg">' + L.slice().sort((a, b) => b[2] - a[2]).map(([k, nome, v, cor, d]) => '<span class="s_' + k + '"><i style="background:' + cor + '"></i><span>' + esc(nome) + '</span><b>' + esc(pcs(v, d)) + '</b></span>').join('') + '</div>';

  const mxLarg = (S) => S.some(([, , v]) => { const b = v.find((x) => x != null && x > 0); return b && Math.max(...v.filter((x) => x != null)) / b > 10; });      // "+1.900%" pede margem maior
  function evoSvg(rot, S, w = 1100, h = 380, mr = 240) {
    const curto = w < 720; if (curto) { mr = 14; h = 270; }
    const n = rot.length, ml = mxLarg(S) ? 64 : 54, mt = 16, mb = 30;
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
    for (const g of gs) o.push('<line x1="' + ml + '" y1="' + f1(Y(g)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(g)) + '" stroke="' + (g === 0 ? '#8E9AAC' : '#EDF0F5') + '"/><text x="' + (ml - 8) + '" y="' + f1(Y(g) + 4) + '" text-anchor="end" font-size="12.5" fill="' + MUT + '">' + esc(g ? pcs(g) : '0%') + '</text>');
    const pula = curto && n > 7 ? 2 : 1;
    rot.forEach((r, i) => { if ((n - 1 - i) % pula === 0) o.push('<text x="' + f1(X(i)) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="12.5" fill="' + MUT + '">' + esc(curto && n > 7 ? String(r).replace(/^20(?=\d\d$)/, '') : r) + '</text>'); });
    const fins = [];
    for (const [k, nome, v, pv, cor, lw] of ser) {
      o.push('<g class="s_' + k + '">');
      for (let i = 0; i < n - 1; i++) if (pv[i] != null && pv[i + 1] != null) o.push('<line x1="' + f1(X(i)) + '" y1="' + f1(Y(pv[i])) + '" x2="' + f1(X(i + 1)) + '" y2="' + f1(Y(pv[i + 1])) + '" stroke="' + cor + '" stroke-width="' + lw + '" stroke-linecap="round"/>');
      pv.forEach((x, i) => { if (x != null) o.push('<circle cx="' + f1(X(i)) + '" cy="' + f1(Y(x)) + '" r="' + (lw < 3 ? 3.2 : 4) + '" fill="#fff" stroke="' + cor + '" stroke-width="2"><title>' + esc(nome) + ' · ' + esc(rot[i]) + ': ' + esc(pcs(x, 1)) + ' desde ' + esc(rot[0]) + ' (' + (k === 'r_lpa' ? 'R$ ' + esc(br(v[i], 2)) + ' por ação' : 'R$ ' + esc(br(v[i], 0)) + ' mi') + ')</title></circle>'); });
      let last = -1; pv.forEach((x, i) => { if (x != null) last = i; });
      if (last >= 0) fins.push([Y(pv[last]), k, nome, pv[last], cor, lw]); o.push('</g>');
    }
    ordenaFins(fins, 16);
    if (!curto) for (const [y, k, nome, vv, cor, lw] of fins) o.push('<text class="s_' + k + '" x="' + (w - mr + 10) + '" y="' + f1(y + 4) + '" font-size="13.5" font-weight="' + (lw >= 3 ? 800 : 600) + '" fill="' + cor + '">' + esc(nome) + ' <tspan fill="' + INK + '" font-weight="800">' + esc(pcs(vv)) + '</tspan></text>');
    o.push('</svg>');
    if (curto) o.push(legendaFim(fins.map(([, k, nome, vv, cor]) => [k, nome, vv, cor, 0])));
    return [o.join(''), log];
  }

  function evoTriSvg(rot, ant, S, w = 1100, h = 380, mr = 240) {
    const curto = w < 720; if (curto) { mr = 34; h = 280; }
    const n = rot.length, ml = 54, mt = 16, mb = 40;
    const vals = S.flatMap(([, , v]) => v.filter((p) => p[0] != null).map((p) => p[0]));
    let lo = Math.min(...vals, 0), hi = Math.max(...vals, 0); const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    const st = [5, 10, 20, 25, 50, 100].find((p) => (hi - lo) / p <= 7), gs = []; for (let g = Math.ceil(lo / st) * st; g <= hi; g += st) gs.push(g);
    const Y = (p) => mt + (h - mt - mb) * (1 - (p - lo) / (hi - lo)), cw = (w - ml - mr) / (n - 1), X = (i) => ml + i * cw;
    const o = ['<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Variação contra o mesmo trimestre do ano anterior" style="display:block;max-width:100%;height:auto;font-family:Inter,sans-serif">'];
    for (const gv of gs) o.push('<line x1="' + ml + '" y1="' + f1(Y(gv)) + '" x2="' + (w - mr) + '" y2="' + f1(Y(gv)) + '" stroke="' + (gv === 0 ? '#8E9AAC' : '#EDF0F5') + '"/><text x="' + (ml - 8) + '" y="' + f1(Y(gv) + 4) + '" text-anchor="end" font-size="12.5" fill="' + MUT + '">' + esc(gv ? pcs(gv) : '0%') + '</text>');
    rot.forEach((r, i) => o.push('<text x="' + f1(X(i)) + '" y="' + (h - 20) + '" text-anchor="middle" font-size="13" font-weight="700" fill="' + INK + '">' + esc(r) + '</text><text x="' + f1(X(i)) + '" y="' + (h - 4) + '" text-anchor="middle" font-size="12" fill="' + MUT + '">' + (curto ? '× ' : 'contra ') + esc(ant[i]) + '</text>'));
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
    if (!curto) for (const [y, k, nome, vv, cor, lw] of fins) o.push('<text class="s_' + k + '" x="' + (w - mr + 10) + '" y="' + f1(y + 4) + '" font-size="13.5" font-weight="' + (lw >= 3 ? 800 : 600) + '" fill="' + cor + '">' + esc(nome) + ' <tspan fill="' + INK + '" font-weight="800">' + esc(pcs(vv, 1)) + '</tspan></text>');
    o.push('</svg>');
    if (curto) o.push(legendaFim(fins.map(([, k, nome, vv, cor]) => [k, nome, vv, cor, 1])));
    return o.join('');
  }

  // ---------------------------------------------------------------- secao
  T.resultado = function (D) {
    const per = D.periodos, S = D.series, R = D.resumo.resultado, anos = per.anos, nA = anos.length, n = nA + 1, rot = anos.concat(['12m']);
    const tk = 'pg', ult = nA - 1, i22 = ult - 3, i20 = ult - 5;
    const col = (id) => (S[id] ? S[id].v.slice(0, n) : new Array(n).fill(null));      // serie que a empresa nao tem: campo vazio
    const PF = D.perfil, sl = (k, padrao) => (PF ? (PF.slots[k] ? PF.slots[k].serie : null) : padrao);        // banco e seguradora: series e nomes do perfil
    const nomeSl = (k, padrao) => (PF && PF.slots[k] ? PF.slots[k].nome : padrao);
    if (PF) for (const k of ['rec', 'bru', 'ope']) if (PF.slots[k]) NOME[k] = PF.slots[k].nome;
    const X = { rec: col(sl('rec', 'dre_receita') || '_'), bru: col(sl('bru', 'dre_bruto') || '_'), ope: col(sl('ope', 'dre_ebit') || '_'), ant: col('dre_lair'), liq: col('dre_lucro') };
    const tem = (k) => X[k].some((v) => v != null);                    // cartao sem nenhum dado (ex.: holding sem receita na DRE) nao aparece
    const H = X;
    const LP = col('lpa_calculado');
    const SR = [['r_rec', nomeSl('rec', 'Receita'), H.rec, RC.r_rec, 2.2], ['r_bru', nomeSl('bru', 'Resultado bruto'), H.bru, RC.r_bru, 2.2], ['r_ope', nomeSl('ope', 'Resultado operacional'), H.ope, RC.r_ope, 2.2],
      ['r_liq', 'Lucro líquido', H.liq, RC.r_liq, 3.6], ['r_lpa', 'Lucro por ação', LP, RC.r_lpa, 2.4]]
      .filter(([, , v]) => !PF || v.some((x) => x != null));
    const blocos = [];
    const area = T.area(), wEvo = T.dentro(area);
    for (const [wk, s] of [['3', i22], ['5', i20], ['m', 0]]) {
      const [svg, lg] = evoSvg(rot.slice(s), SR.map(([k, nm, v, cor, lw]) => [k, nm, v.slice(s), cor, lw]), wEvo);
      blocos.push('<div class="gR' + wk + '_' + tk + '" style="display:none">' + svg + (lg ? '<div style="font-size:13px;color:' + MUT + ';margin-top:2px">Escala logarítmica: a mesma inclinação é o mesmo crescimento.</div>' : '') + '</div>');
    }
    const tri = R.trimestres, TRI_ATU = per.trimestres.slice(4), TRI_ANT = per.trimestres.slice(0, 4);
    const TQ = { rec: tri.receita, bru: tri.bruto, ope: tri.operacional, liq: tri.lucro };
    const Sx = SR.filter((s) => s[0] !== 'r_lpa').map(([k, nm, , cor, lw]) => [k, nm, TQ[k.slice(2)].map((q) => [q.variacao, q.atual, q.anterior]), cor, lw]);
    const nota = (tipo) => (D.resumo.explicacoes.find((e) => e.tipo === tipo) || {}).texto;
    let notaT = 'Cada ponto compara o trimestre com o mesmo trimestre do ano anterior, o que tira a sazonalidade. Só há 4 comparações porque a plataforma tem os trimestres de ' + per.trimestres[0] + ' em diante (4T = exercício menos 9 meses, C).';
    if (nota('nota_trimestral')) notaT += ' ' + nota('nota_trimestral');
    blocos.push('<div class="gRt_' + tk + '" style="display:none">' + evoTriSvg(TRI_ATU, TRI_ANT, Sx, wEvo) + '<div style="font-size:13px;color:' + MUT + ';margin-top:4px;max-width:1100px">' + esc(notaT) + '</div></div>');
    const inputs = '<input class="wr" type="radio" name="jan_' + tk + '" id="w3_' + tk + '"><input class="wr" type="radio" name="jan_' + tk + '" id="w5_' + tk + '" checked><input class="wr" type="radio" name="jan_' + tk + '" id="wm_' + tk + '"><input class="wr" type="radio" name="jan_' + tk + '" id="wt_' + tk + '">'
      + '<input class="wr" type="radio" name="vis_' + tk + '" id="vr_' + tk + '" checked>' + Object.keys(RC).filter((k) => k.startsWith('r_')).map((k) => '<input class="wr" type="checkbox" id="k_' + k + '_' + tk + '"' + (k === 'r_lpa' ? '' : ' checked') + '>').join('');
    const tabs = '<div class="tabrow pg-pils"><label for="w3_' + tk + '" class="l3_' + tk + '">3 anos</label><label for="w5_' + tk + '" class="l5_' + tk + '">5 anos</label><label for="wm_' + tk + '" class="lm_' + tk + '">Desde ' + rot[0] + '</label><label for="wt_' + tk + '" class="lt_' + tk + '">Trimestres</label></div>';
    const chip = (ks, nomes) => ks.map((k, i) => '<label for="k_' + k + '_' + tk + '" class="kk_' + k + '"><i style="background:' + RC[k] + '"></i>' + esc(nomes[i]) + '</label>').join('');
    const chipsR = '<div class="chips_' + tk + ' chipsR_' + tk + '">' + chip(SR.map((s) => s[0]), SR.map((s) => s[1])) + '</div>';
    const evo = '<div class="pg-card rs-card" style="position:relative">' + inputs + tabs + chipsR + '<div class="vw_' + tk + '">' + blocos.join('') + '</div></div>';

    // cartoes e LPA. Em tela larga os graficos sao desenhados na largura real (a letra nao amplia) e os cartoes ficam numa linha so
    const larga = window.matchMedia('(min-width: 1600px)').matches;
    const nCartoes = ['rec', 'bru', 'ope'].filter((k) => !PF || tem(k)).length + 1;
    const colsC = larga ? nCartoes : T.colunasDe(area, 520, 9), wCartao = T.dentro((area - 14 * (colsC - 1)) / colsC);
    const colsP = T.colunasDe(area, 520, 2), wInteiro = T.dentro(area), wMeio = T.dentro((area - 14 * (colsP - 1)) / colsP);
    const rec = X.rec, marg = (k) => X[k].map((v, i) => (v == null || !rec[i] ? null : v / rec[i] * 100));
    const cresc = [null].concat(Array.from({ length: n - 2 }, (_, j) => (H.rec[j + 1] / H.rec[j] - 1) * 100)).concat([null]);
    const cg = (v) => [cagrI(v, i22, ult, 3), cagrI(v, i20, ult, 5)];
    // cabecalho comum dos cartoes: nome, valor dos 12 meses e o quanto cresceu; o cartao fica aberto para receber o segundo grafico
    const cresce = (rotulo, v) => (v == null ? '' : '<span>' + rotulo + ' <b style="color:' + (v >= 0 ? BOM : RUIM) + '">' + esc(pc(v)) + ' ao ano</b></span>');
    const cartaoNivel = (nome, valor, m, c3, c5, un, barras, extra = '') => '<div class="pg-card rs-card"' + extra + '><div class="rs-topo"><div class="rs-nome">' + esc(nome) + '</div>'
      + (m ? '<span class="ps-selo" style="background:' + (m >= 1 ? '#E3F5EB' : '#FBE9E5') + ';color:' + (m >= 1 ? BOM : RUIM) + '">' + br(m, 1) + ' vezes o de ' + rot[0] + '</span>' : '') + '</div>'
      + '<div class="rs-num">' + esc(valor) + ' <small>em 12 meses</small></div>'
      + '<div class="rs-cresce">' + cresce('Em 3 anos', c3) + cresce('Em 5 anos', c5) + '</div><div class="rs-un">' + esc(un) + ', por ano</div>' + barras;
    const card = (k, painel, leg) => {
      const [c3, c5] = cg(H[k]), m = mult(H[k]);
      const E = T.escalaMi(X[k]);
      return cartaoNivel(NOME[k], fmtBig(X[k][X[k].length - 1]), m, c3, c5, E.un, miniBarras(rot, X[k], COR[k], wCartao, 170, (v) => T.curto(v / E.div), (v) => fmtBig(v))) + '<div class="rs-tit">' + esc(leg) + '</div>' + pctLinhas(painel, rot, wCartao, 58) + '</div>';
    };
    const dRec = PF ? 'das ' + NOME.rec.toLowerCase() : 'da receita';
    const cards = [!PF || tem('rec') ? card('rec', [['', cresc, COR.rec, 2.6]], PF ? 'Crescimento anual · ' + NOME.rec.toLowerCase() : 'Crescimento anual da receita') : null,
      !PF || tem('bru') ? card('bru', [['', marg('bru'), COR.bru, 2.6]], 'Margem · % ' + dRec) : null,
      !PF || tem('ope') ? card('ope', [['', marg('ope'), COR.ope, 2.6]], 'Margem · % ' + dRec) : null,
      card('liq', [['', marg('liq'), COR.liq, 2.6]], 'Margem líquida · % ' + dRec)].filter(Boolean);
    const [l3, l5] = cg(LP), mL = mult(LP), brl = (v) => 'R$ ' + br(v, 2);
    cards.push(cartaoNivel('Lucro por ação (LPA), ' + D.empresa.classe, brl(LP[LP.length - 1]), mL, l3, l5, 'R$ por ação', miniBarras(rot, LP, '#8A5CC2', wInteiro, 170, (v) => br(v, Math.abs(v) >= 9.95 ? 1 : 2), (v) => brl(v)), ' style="grid-column:1/-1"') + '</div>');
    const grade = '<div class="pg-cartoes" style="--n:' + nCartoes + '">' + cards.join('') + '</div>';

    // cascatas
    const nm = { receita: 'Receita', margem_bruta: 'Resultado bruto', despesas: 'Resultado operacional', financeiro: 'Resultado financeiro' };
    const [c1, c2] = R.cascatas;
    const curtoDe = (c) => {                                          // o que aconteceu com o lucro liquido, em uma frase
      const lc = c.lucro_controladores; if (!lc || lc.para == null || lc.de == null) return '';
      const v = lc.variacao, verbo = lc.para >= 0 && lc.de >= 0 && v != null ? (v >= 0 ? 'subiu ' : 'caiu ') + br(Math.abs(v), 1) + '%' : 'mudou';
      return 'No fim da conta, o lucro líquido ' + verbo + ': de ' + T.grana(lc.de) + ' para ' + T.grana(lc.para) + '.';
    };
    const ponte = '<div class="pg-pares">'
      + [c1, c2].map((c) => (c ? '<div class="pg-card rs-card"><div class="rs-nome">Resultado antes do IR: ' + c.para + ' contra ' + c.de + '</div><div class="rs-un">' + T.escalaMi([c.inicio, c.fim].concat(c.itens.map((x) => x.valor))).un + '</div>' + cascata(c.para, c.de, c.para, c, nm, wMeio) + '<div class="pg-conclui">' + esc(curtoDe(c)) + '</div></div>'
        : '<div class="pg-card rs-card"><div class="rs-nome">Resultado antes do IR</div><div class="ps-vazio">Sem dados: a empresa não publica resultado bruto nos dois períodos comparados.</div></div>')).join('') + '</div>';

    // "Gracas ao que": textos lidos nas notas (curadoria); empresa sem texto nao mostra quadro vazio
    const col_ = (c) => {
      if (!c) return '';
      const ex_ = D.resumo.explicacoes.filter((e) => e.periodo === c.para && e.comparado_com === c.de);
      const itens = ex_.filter((e) => e.tipo === 'item').sort((a, b) => a.ordem - b.ordem), leitura = ex_.find((e) => e.tipo === 'leitura');
      if (!itens.length && !leitura) return '';
      const li = itens.map((e) => '<li>' + esc(e.texto) + '</li>').join(''), fonte = (itens[0] || {}).fonte || '';
      return '<div class="pg-card rs-card"><div class="rs-nome">O que explica ' + esc(c.para) + ' contra ' + esc(c.de) + '</div>' + (li ? '<ul class="rs-lista">' + li + '</ul>' : '') + (leitura ? '<div class="rs-lista"><b>Leitura:</b> ' + esc(leitura.texto) + '</div>' : '') + (fonte ? '<div class="pg-peq">' + esc(fonte) + '</div>' : '') + '</div>';
    };
    const textos = col_(c1) + col_(c2), expl = textos ? '<div class="pg-pares">' + textos + '</div>' : '';
    const obs = nota('observacao');
    const leg = (obs ? 'Observações: ' + obs + ' ' : '') + 'Evolução % e CAGR sobre anos fechados (' + anos[i22] + '→' + anos[ult] + ' e ' + anos[i20] + '→' + anos[ult] + '); 0% = início da janela; aba Trimestres: variação contra o mesmo trimestre do ano anterior. '
      + (PF ? '' : 'Cascata: receita = crescimento da receita à margem bruta anterior; bruto = variação da margem bruta; operacional = despesas operacionais; a cascata termina no resultado antes do IR, antes de imposto e minoritários. ') + 'R (DRE) e C (índices, margens, CAGR). '
      + 'LPA (C): lucro dos controladores ÷ média ponderada de ações da nota de LPA (' + D.empresa.classe + '), anos fechados e 12 meses.';
    return titulo(3, 'Resultado', (PF ? PF.sub_resultado : 'receita → resultado bruto → resultado operacional → lucro líquido'))
      + subT('Cada nível e sua margem', '12m = os 12 meses até o ' + per.trimestre_atual) + grade
      + subT('Quem cresceu mais', 'todos partem do 0%: a linha mostra quanto cada um cresceu desde o primeiro ano') + evo
      + (PF ? '' : subT('Graças ao quê', 'o que somou (verde) e o que tirou (vermelho) entre um período e outro') + ponte + expl)
      + T.saiba('Como ler e de onde vêm os números', esc(leg));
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
