/* Home: os numeros vem de window.INDICE (dados/_indice.js, o mesmo indice das outras paginas), de window.HOME_DEMO (dados/_home.js, series das
   empresas) e, se existir, de window.BACKTEST (dados/_backtest.js, resultado rodado fora do projeto). O quadro 'Quanto vale' repete o do
   Resumo da empresa (pagina.js, out.rh), com os 3 cenarios gravados no indice (valuation_modelo.py). */
(function () {
  'use strict';
  const I = window.INDICE || [], D = window.HOME_DEMO || {};
  const E = I.filter(e => e.preco), V = E.filter(e => e.valor_int != null && e.cen);
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rs = v => 'R$ ' + nf(v, 2);
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); };
  const link = (e, h) => 'empresa/' + e.ticker + '.html' + (h || '');

  /* ---- topo: menu no celular ---- */
  const nav = $('#h-nav'), ham = $('.h-ham');
  const fecha = () => { nav.classList.remove('on'); ham.setAttribute('aria-expanded', 'false'); };
  ham.onclick = () => { const on = nav.classList.toggle('on'); ham.setAttribute('aria-expanded', on); };
  nav.addEventListener('click', e => { if (e.target.tagName === 'A') fecha(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') fecha(); });

  /* ---- busca ---- */
  const q = $('#h-q'), res = $('#h-res');
  let achados = [], sel = -1;
  function busca() {
    const t = norm(q.value.trim());
    if (!t) { res.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
    const a = I.filter(e => norm(e.ticker).startsWith(t)), b = I.filter(e => !a.includes(e) && (norm(e.nome).includes(t) || norm(e.ticker).includes(t)));
    achados = a.concat(b).slice(0, 6); sel = achados.length ? 0 : -1;
    res.innerHTML = achados.length ? achados.map((e, i) => '<a role="option" href="' + link(e) + '"' + (i === 0 ? ' class="on"' : '') + '><b>' + esc(e.ticker) + '</b><small>' + esc(e.nome) + '</small></a>').join('') : '<p>Nenhuma empresa encontrada.</p>';
    res.hidden = false; q.setAttribute('aria-expanded', 'true');
  }
  q.addEventListener('input', busca);
  q.addEventListener('keydown', ev => {
    const as = [...res.querySelectorAll('a')];
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); if (!as.length) return; sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((x, i) => x.classList.toggle('on', i === sel)); }
    else if (ev.key === 'Enter' && achados[sel >= 0 ? sel : 0]) location.href = link(achados[sel >= 0 ? sel : 0]);
    else if (ev.key === 'Escape') { res.hidden = true; }
  });
  document.addEventListener('click', ev => { if (!ev.target.closest('.h-busca')) res.hidden = true; });

  /* ---- quadro 'Cotacao x Valor': diz em uma frase se a acao esta abaixo ou acima do valor e mostra as duas barras com rotulo e numero ---- */
  const NOMES = ['Pessimista', 'Base', 'Otimista'];
  let atual = null, cen = 1;
  function quadro(e) {
    const cn = (e.cen || [])[cen] || {}, P = e.preco, nome = NOMES[cen].toLowerCase();
    const valor = cn.valor > 0 ? cn.valor : null, teto = valor && cn.teto > 0 ? cn.teto : null;
    const margem = valor ? (1 - P / valor) * 100 : null, margT = teto ? (1 - P / teto) * 100 : null;
    const prov = cn.dy != null ? cn.dy * P / 100 : null;
    const id = '<div class="q-id"><b>' + esc(e.ticker) + '</b><span>' + esc(e.nome) + '</span></div>';
    const abas = '<div class="q-cen-w"><span class="h-seg-d">Cenário</span><div class="h-seg q-cen" role="tablist" aria-label="Cenário">' + NOMES.map((n, i) => '<button type="button" role="tab" data-c="' + i + '" aria-selected="' + (i === cen) + '"' + (i === cen ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div></div>';
    if (!valor) {
      return id + '<div class="q-ver q-no"><h3>Valor intrínseco indisponível neste cenário</h3><p>A cotação fechou em ' + rs(P) + ' em ' + dmy(e.data) + '. Veja os outros cenários.</p></div>' + abas;
    }
    const est = margem >= 0.05 ? 'ab' : margem <= -0.05 ? 'ac' : 'no';
    const dif = nf(Math.abs(margem), 1) + '%', difRs = rs(Math.abs(valor - P));
    const tit = est === 'ab' ? 'Está <b>' + dif + ' abaixo</b> do valor' : est === 'ac' ? 'Está <b>' + dif + ' acima</b> do valor' : 'Está <b>no valor</b>';
    const chip = est === 'ab' ? 'Abaixo do valor' : est === 'ac' ? 'Acima do valor' : 'No valor';
    const topo = Math.max(P, valor), pv = 100 * valor / topo, pp = 100 * P / topo, pc = x => x.toFixed(2) + '%';
    const gapL = Math.min(pv, pp), gapW = Math.abs(pv - pp), centro = Math.min(window.innerWidth < 760 ? 72 : 80, Math.max(window.innerWidth < 760 ? 28 : 20, gapL + gapW / 2));
    const gapTxt = est === 'ab' ? 'Folga de <b>' + difRs + '</b>' : est === 'ac' ? '<b>' + difRs + '</b> acima do valor' : '';
    const cv = est === 'ab' ? 'var(--verde2)' : est === 'ac' ? '#9A5712' : 'var(--tinta)';
    const barra = (cls, w, extra) => '<div class="q-b"><i class="' + cls + '" data-w="' + pc(w) + '" style="width:0"></i>' + (extra || '') + '</div>';
    const hach = est === 'no' ? '' : '<i class="g ' + est + '" style="left:' + pc(gapL) + ';width:' + pc(gapW) + '"></i>';
    let h = id + '<div class="q-ver q-' + est + '"><span class="q-chip">' + chip + '</span><h3>' + tit + '</h3>'
      + '<p>O mercado cobra <b>' + rs(P) + '</b>, mas o modelo calcula que ela vale <b>' + rs(valor) + '</b>.</p></div>'
      + '<div class="q-barras">'
      + '<div class="q-l"><span><b>Valor intrínseco</b><small>quanto o modelo diz que ela vale</small></span><strong style="color:' + cv + '">' + rs(valor) + '</strong></div>'
      + barra('v', pv, est === 'ac' ? hach : '')
      + '<div class="q-l"><span><b>Cotação hoje</b><small>quanto o mercado cobra · ' + dmy(e.data) + '</small></span><strong>' + rs(P) + '</strong></div>'
      + barra('c', pp, est === 'ab' ? hach : '')
      + (est === 'no' ? '' : '<div class="q-gap ' + est + '"><div class="q-br" style="left:' + pc(gapL) + ';width:' + pc(gapW) + '"></div><div class="q-gl" style="left:' + pc(centro) + '">' + gapTxt + '</div></div>')
      + '</div>';
    const tTeto = !teto ? '' : '<div class="q-t"><span class="q-tl">Preço teto</span><strong style="color:' + (teto >= P ? 'var(--verde2)' : '#9A5712') + '">' + rs(teto) + '</strong>'
      + '<span>Máximo para pagar e ainda receber uma boa renda em dividendos. '
      + (margT >= 0.05 ? 'Cotação ' + nf(margT, 1) + '% abaixo do teto.' : margT <= -0.05 ? 'Cotação ' + nf(-margT, 1) + '% acima do teto.' : 'Cotação no teto.') + '</span></div>';
    const tDy = '<div class="q-t"><span class="q-tl">Dividendos projetados</span><strong style="color:var(--verde2)">' + (cn.dy != null ? nf(cn.dy, 1) + '%' : '—') + '</strong>'
      + '<span>ao ano' + (prov > 0 ? ' · ' + rs(prov) + ' por ação nos próximos 12 meses' : ' · sem provento projetado') + '</span></div>';
    h += '<div class="q-tt">' + tTeto + tDy + '</div>';
    h += '<div class="q-rod">' + abas + '<a class="q-aj" href="' + link(e) + '">Ver a empresa</a></div>';
    return h;
  }
  function cresce(box) {                                           // as barras crescem de zero ate o tamanho certo (uma vez por troca)
    const bs = box.querySelectorAll('i[data-w]');
    requestAnimationFrame(() => requestAnimationFrame(() => bs.forEach(b => { b.style.width = b.dataset.w; })));
  }

  /* ---- 10 anos de historico: lucro liquido por ano, dados reais das series das empresas ---- */
  const bi = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1000 ? s + nf(a / 1000, a >= 10000 ? 0 : 1) + ' bi' : s + nf(a, 0) + ' mi'; };
  /* em cima das barras so o numero: a unidade (bilhoes ou milhoes) e uma para o grafico todo e vai no subtitulo */
  function barras(e) {
    const d = D[e.ticker], box = $('#h-barras');
    if (!d) { box.innerHTML = '<p class="h-vazio">Sem histórico para esta empresa.</p>'; $('#h-demo-n').textContent = e.ticker; return; }
    const ser = d.rep, n = ser.length;
    const todos = ser.filter(x => x != null), mx = Math.max(0, ...todos), mn = Math.min(0, ...todos), span = (mx - mn) || 1;
    const y = v => 100 * (mx - v) / span, topo = y(0);              // % do alto da area; topo = linha do zero
    $('#h-demo-n').textContent = e.ticker + ' · lucro líquido';
    const emBi = Math.max(mx, -mn) >= 1000, uni = v => { const x = emBi ? v / 1000 : v, a = Math.abs(x); return (v < 0 ? '−' : '') + nf(a, emBi && a < 9.95 ? 1 : 0); };
    $('#h-demo-s').textContent = 'R$ ' + (emBi ? 'bilhões' : 'milhões') + ' por ano, de ' + d.anos[0] + ' a ' + d.anos[d.anos.length - 1];
    const seg = (v0, v1, i, cls) => {                                // trecho de v0 a v1 na coluna i
      const hi = Math.max(v0, v1), lo = Math.min(v0, v1), w = 100 / n * .72;
      return '<i class="' + cls + (v1 >= 0 ? ' up' : ' dn') + '" style="left:' + (100 * i / n + (100 / n - w) / 2) + '%;width:' + w + '%;top:' + y(hi) + '%;height:' + (100 * (hi - lo) / span) + '%"></i>';
    };
    let cols = '', rot = '', dicas = '';
    ser.forEach((v, i) => {
      if (v == null) return;
      cols += seg(0, v, i, v >= 0 ? 'p' : 'n');
      rot += '<b style="left:' + (100 * (i + .5) / n) + '%;' + (v >= 0 ? 'top:calc(' + y(v) + '% - 18px)' : 'top:calc(' + y(v) + '% + 4px)') + '">' + uni(v) + '</b>';
      dicas += '<s title="' + d.anos[i] + ': lucro líquido ' + bi(v) + '" style="left:' + (100 * i / n) + '%;width:' + (100 / n) + '%"></s>';
    });
    box.innerHTML = '<div class="h-plot">' + cols + '<u style="top:' + topo + '%"></u>' + rot + dicas + '</div><div class="h-anos">' + d.anos.map(a => '<span><i>' + String(a).slice(0, 2) + '</i>' + String(a).slice(2) + '</span>').join('') + '</div>'
      + '<p class="h-leg"><span><i class="p"></i>Lucro líquido</span></p>';
  }

  function pinta() {
    const e = atual; if (!e) return;
    $('#h-q-corpo').innerHTML = quadro(e); cresce($('#h-q-corpo'));
    barras(e);
    document.querySelectorAll('#h-chips button, #h-chips2 button').forEach(b => { const on = b.dataset.t === e.ticker; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  }
  const gr = (window.CONTA_CFG || {}).gratis || [];                 // empresas com valuation aberto vem primeiro
  const ex = V.filter(e => D[e.ticker]).sort((a, b) => gr.includes(b.ticker) - gr.includes(a.ticker)).slice(0, 6);
  if (ex.length) {
    const chips = ex.map(e => '<button type="button" role="tab" data-t="' + esc(e.ticker) + '">' + esc(e.ticker) + '</button>').join('');
    ['#h-chips', '#h-chips2'].forEach(s => { $(s).innerHTML = chips; $(s).onclick = ev => { const b = ev.target.closest('button'); if (b) { atual = ex.find(x => x.ticker === b.dataset.t); pinta(); } }; });
    $('#h-quadro').onclick = ev => { const b = ev.target.closest('button[data-c]'); if (b) { cen = +b.dataset.c; pinta(); } };
    const rt = $('#h-chips-rot'); if (rt) rt.textContent = 'Navegue por estas ' + ex.length + ' empresas';
    atual = ex[0]; pinta();
  }

  /* ---- rentabilidade: so existe se dados/_backtest.js foi incluido na pagina ---- */
  function backtest() {
    const el = $('#h-bt'), B = window.BACKTEST;
    if (!el || !B || !B.series) return;
    const S = B.series.filter(s => s.pts && s.pts.length > 1), P = B.periodos || [];
    if (!S.length) return;
    const todos = [0].concat(...S.map(s => s.pts)), lo = Math.min(...todos), hi = Math.max(...todos), pad = (hi - lo) * .08 || 1;
    const A = lo - pad, Bz = hi + pad, yv = v => 100 * (1 - (v - A) / (Bz - A));               // % do alto da area
    const n = Math.max(...S.map(s => s.pts.length)), x = i => 1000 * i / (n - 1);
    const caminho = s => s.pts.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + (3 * yv(v)).toFixed(1)).join('');
    const passo = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find(p => (Bz - A) / p <= 5) || 5000;
    const grade = []; for (let g = Math.ceil(A / passo) * passo + 0; g <= Bz; g += passo) grade.push(g || 0);
    let tops = S.map(s => ({ s, t: yv(s.pts[s.pts.length - 1]) })).sort((a, b) => a.t - b.t);
    tops.forEach((o, i) => { if (i && o.t < tops[i - 1].t + 14) o.t = tops[i - 1].t + 14; });
    const rot = P.length ? [0, Math.floor((P.length - 1) / 2), P.length - 1].map(i => '<span>' + esc(P[i]) + '</span>').join('') : '';
    const fim = s => s.pts[s.pts.length - 1];
    el.innerHTML = '<div class="h-bt-t">' + esc(B.titulo || 'Rentabilidade acumulada') + '</div>'
      + '<div class="h-bt-area"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="' + esc(S.map(s => s.nome + ': ' + (fim(s) >= 0 ? '+' : '−') + nf(Math.abs(fim(s)), 0) + '%').join('; ')) + '">'
      + grade.map(g => '<line x1="0" x2="1000" y1="' + (3 * yv(g)).toFixed(1) + '" y2="' + (3 * yv(g)).toFixed(1) + '"' + (g === 0 ? ' class="z"' : '') + '/>').join('')
      + S.map(s => '<path class="gl" d="' + caminho(s) + '" stroke="' + esc(s.cor) + '"/><path d="' + caminho(s) + '" stroke="' + esc(s.cor) + '"/>').join('') + '</svg>'
      + grade.map(g => '<em style="top:' + yv(g).toFixed(1) + '%">' + (g > 0 ? '+' : '') + nf(g || 0, 0) + '%</em>').join('')
      + '<ul class="h-bt-pil">' + tops.map(o => '<li style="top:' + o.t.toFixed(1) + '%;border-color:' + esc(o.s.cor) + '"><span style="background:' + esc(o.s.cor) + '"></span>' + esc(o.s.nome) + ' <b>' + (fim(o.s) >= 0 ? '+' : '−') + nf(Math.abs(fim(o.s)), 0) + '%</b></li>').join('') + '</ul></div>'
      + (rot ? '<div class="h-bt-x">' + rot + '</div>' : '');
    stats(S, P);
    if (B.metodo) { $('#h-bt-m').textContent = B.metodo; $('#h-bt-d').hidden = false; }
  }
  /* numeros grandes ao lado do grafico: quanto R$ 100 mil viraram em cada serie (tudo calculado do proprio backtest) */
  function stats(S, P) {
    const box = $('#h-sim-n'); if (!box) return;
    const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(P[0] || ''), ini = m ? MES[+m[2] - 1] + '/' + m[3] : 'o início';
    const fim = s => s.pts[s.pts.length - 1], acha = k => S.find(s => s.nome.toLowerCase().includes(k));
    const ab = acha('modelo'), cdi = acha('cdi'), ib = acha('ibov');
    const ord = [ab, cdi, ib].filter(Boolean).concat(S.filter(s => ![ab, cdi, ib].includes(s)));
    box.innerHTML = '<p>R$ 100 mil aplicados em ' + ini + ' teriam virado:</p><ul>' + ord.map((s, i) => '<li' + (s === ab ? ' class="d"' : '') + '><i style="background:' + esc(s.cor) + '"></i><b>R$ ' + nf(100000 * (1 + fim(s) / 100), 0) + '</b><span>' + esc(s.nome) + ' <em>' + (fim(s) >= 0 ? '+' : '−') + nf(Math.abs(fim(s)), 0) + '%</em></span></li>').join('') + '</ul>';
    if (ab && cdi && ib) {
      const bate = fim(ab) > fim(cdi) && fim(ab) > fim(ib), dobro = fim(ab) >= 2 * fim(cdi) && fim(ab) >= 2 * fim(ib);
      if (!bate) $('#h-sim-h').textContent = 'Simulação: ações abaixo do valor contra CDI e Ibovespa';
      if (bate) $('#h-sim-sub').textContent = 'Desde ' + ini + ', a carteira das ações abaixo do valor rendeu ' + nf(fim(ab), 0) + '%, contra ' + nf(fim(cdi), 0) + '% do CDI e ' + nf(fim(ib), 0) + '% do Ibovespa' + (dobro ? ': mais que o dobro de cada um.' : '.');
    }
  }
  backtest();
})();
