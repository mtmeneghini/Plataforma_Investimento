/* Home: a busca le window.INDICE (dados/_indice.js); o quadro de chances le as empresas abertas de window.NOTA (dados/_nota.js) e e
   desenhado por molde/chances.js, o mesmo da aba Analise. */
(function () {
  'use strict';
  const I = window.INDICE || [];
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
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

  /* ---- quadro de probabilidades: as empresas abertas a todos ---- */
  const N = window.NOTA || { linhas: [] }, gr = (window.CONTA_CFG || {}).gratis || [];
  const ex = N.linhas.filter(l => l.p && (N.faixas || {})[l.t]).sort((a, b) => (gr.indexOf(a.t) + 1 || 99) - (gr.indexOf(b.t) + 1 || 99)).slice(0, 5);
  function pinta(l) {
    $('#h-q-corpo').innerHTML = '<div class="q-id"><b>' + esc(l.t) + '</b><span>' + esc(l.nome) + '</span></div>'
      + window.Chances.quadro({ p: l.p, faixa: N.faixas[l.t], bolsa: N.bolsa }) + '<a class="q-aj" href="empresa/' + encodeURIComponent(l.t) + '.html#pre">Ver a análise</a>';
    document.querySelectorAll('#h-chips button').forEach(b => { const on = b.dataset.t === l.t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  }
  if (ex.length) {
    $('#h-chips').innerHTML = ex.map(l => '<button type="button" role="tab" data-t="' + esc(l.t) + '">' + esc(l.t) + '</button>').join('');
    $('#h-chips').onclick = ev => { const b = ev.target.closest('button'); if (b) pinta(ex.find(x => x.t === b.dataset.t)); };
    pinta(ex[0]);
  } else $('#modelo').hidden = true;

  /* ---- listas: no celular aparece uma de cada vez ---- */
  const chl = $('.h-lchips');
  if (chl) chl.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    chl.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    document.querySelectorAll('.h-lista').forEach((x, i) => x.classList.toggle('on', i === +b.dataset.l));
  };
})();
