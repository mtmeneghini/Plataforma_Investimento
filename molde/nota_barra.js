// A nota desenhada como régua de 100 pontos: cada critério ocupa a largura do seu peso; verde = atende. Usada no ranking e na aba "Nossa análise".
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.barraNota = function (criterios, ok, grande) {
    const grupo = (ess) => criterios.map((c, i) => ({ c, v: ok[i] })).filter((x) => !!x.c.ess === ess);
    const parte = (ess, rotulo) => {
      const g = grupo(ess), pts = g.reduce((a, x) => a + x.c.pts, 0);
      return '<div class="nb-grupo" style="flex:' + pts + ' 1 0">'
        + '<div class="nb-segs">' + g.map((x) => '<i class="' + (x.v ? 'sim' : x.v === 0 ? 'nao' : 'sem') + '" style="flex:' + x.c.pts + ' 1 0" title="' + esc(x.c.nome + ': ' + (x.v ? 'atende, +' + x.c.pts : x.v === 0 ? 'não atende' : 'sem dado')) + '">' + (grande ? x.c.pts : '') + '</i>').join('') + '</div>'
        + (grande ? '<div class="nb-rot">' + rotulo + '</div>' : '') + '</div>';
    };
    return '<div class="nb' + (grande ? ' grande' : '') + '" role="img" aria-label="' + esc(criterios.filter((c, i) => ok[i]).length + ' de ' + criterios.length + ' critérios atendidos') + '">' + parte(true, 'essenciais') + parte(false, 'complementares') + '</div>';
  };
  const st = document.createElement('style');
  st.textContent = '.nb{display:flex;gap:8px;width:100%}.nb-grupo{min-width:0}.nb-segs{display:flex;gap:2px;height:14px}.nb-segs i{display:block;min-width:0;border-radius:3px;font-style:normal}'
    + '.nb-segs i.sim{background:#1B7F4B}.nb-segs i.nao{background:#E3E8EF}.nb-segs i.sem{background:repeating-linear-gradient(45deg,#EDF0F5 0 3px,#D5DCE6 3px 6px)}'
    + '.nb.grande .nb-segs{height:30px}.nb.grande .nb-segs i{display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#5C6A7C}.nb.grande .nb-segs i.sim{color:#fff}'
    + '.nb-rot{font-size:12.5px;color:#5C6A7C;margin-top:6px}';
  document.head.appendChild(st);
})();
