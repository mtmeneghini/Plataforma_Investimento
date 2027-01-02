/* Siglas explicadas num toque: sublinha a primeira vez de cada bloco e abre um balão. Não mexe no conteúdo da página
   (usa o destaque do navegador), então não atrapalha as telas que se redesenham. Navegador antigo: fica como era. */
(function () {
  'use strict';
  if (!window.CSS || !CSS.highlights || !window.Highlight) return;
  var T = [
    ['P\\/L', 'Preço sobre lucro: quantos anos do lucro atual o preço paga. Quanto menor, mais barato.'],
    ['P\\/VPA?', 'Preço sobre patrimônio: quanto se paga por cada R$ 1 que é dos donos da empresa.'],
    ['ROE', 'Lucro dividido pelo patrimônio: quanto o dinheiro dos donos rendeu em um ano.'],
    ['ROIC', 'Quanto rende o dinheiro investido no negócio, o dos donos e o emprestado.'],
    ['EV\\/EBITDA', 'Preço da empresa inteira, com a dívida, dividido pela geração de caixa do negócio.'],
    ['EBITDA', 'O que o negócio gera antes de juros, impostos e desgaste de máquinas.'],
    ['EBIT', 'Lucro da operação, antes de juros e impostos.'],
    ['[Pp]ayout', 'Parte do lucro que vira dividendo.'],
    ['DY|[Dd]ividend [Yy]ield', 'Dividendos de um ano divididos pelo preço da ação.'],
    ['LPA', 'Lucro por ação.'],
    ['DPA', 'Dividendo por ação.'],
    ['DfMA', 'Distância do preço até a sua média dos últimos 200 pregões.'],
    ['CAGR', 'Crescimento médio por ano.'],
    ['Basileia', 'Capital do banco comparado aos riscos que ele assume. Quanto maior, mais folga.'],
    ['[Pp]reço [Tt]eto', 'Máximo para pagar e ainda receber a renda exigida em dividendos.'],
    ['[Vv]alor [Ii]ntrínseco', 'Quanto o modelo calcula que a ação vale, pelo lucro e pelos dividendos esperados.']
  ].map(function (x) { return [new RegExp('(^|[^A-Za-zÀ-ú\\/])(' + x[0] + ')(?![A-Za-zÀ-ú\\/])'), x[1]]; });
  var FORA = 'a,button,input,select,textarea,label,option,th,script,style,[data-act],[data-ir],.pg-aba,.cs-menu,.cs-topo,.gl-balao';
  var itens = [], balao = null, marcado = 0;
  var estilo = document.createElement('style');
  estilo.textContent = '::highlight(sigla){text-decoration:underline dotted #7C93B3;text-underline-offset:3px}'
    + '.gl-balao{position:absolute;z-index:60;max-width:270px;background:#17212F;color:#fff;font:500 13px/1.45 Inter,system-ui,sans-serif;border-radius:10px;padding:10px 12px;box-shadow:0 8px 24px rgba(23,33,47,.28);text-transform:none;letter-spacing:0;text-align:left}';
  document.head.appendChild(estilo);
  function marca() {
    marcado = 0; itens = [];
    var vistos = new Map(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var pai = n.parentElement;
      if (!pai || n.nodeValue.length < 2 || pai.closest(FORA)) continue;
      var bloco = pai.closest('.pg-card,section,table,div') || document.body, v = vistos.get(bloco) || {};
      for (var i = 0; i < T.length; i++) {
        var m = !v[i] && T[i][0].exec(n.nodeValue);
        if (!m) continue;
        var r = document.createRange(), ini = m.index + m[1].length;
        r.setStart(n, ini); r.setEnd(n, ini + m[2].length);
        itens.push([r, T[i][1]]); v[i] = 1;
      }
      vistos.set(bloco, v);
    }
    var h = new Highlight(); itens.forEach(function (x) { h.add(x[0]); }); CSS.highlights.set('sigla', h);
  }
  function fecha() { if (balao) { balao.remove(); balao = null; } }
  function em(x, y) {
    for (var i = 0; i < itens.length; i++) {
      var q = itens[i][0].getClientRects();
      for (var j = 0; j < q.length; j++) if (x >= q[j].left - 4 && x <= q[j].right + 4 && y >= q[j].top - 6 && y <= q[j].bottom + 6) return [q[j], itens[i][1]];
    }
    return null;
  }
  document.addEventListener('click', function (ev) {
    fecha();
    if (ev.target.closest && ev.target.closest(FORA)) return;
    var a = em(ev.clientX, ev.clientY);
    if (!a) return;
    balao = document.createElement('div'); balao.className = 'gl-balao'; balao.setAttribute('role', 'tooltip'); balao.textContent = a[1];
    document.body.appendChild(balao);
    balao.style.left = Math.max(8, Math.min(a[0].left + scrollX, scrollX + document.documentElement.clientWidth - balao.offsetWidth - 8)) + 'px';
    balao.style.top = (a[0].bottom + scrollY + 8) + 'px';
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') fecha(); });
  addEventListener('resize', fecha);
  function agenda() { if (!marcado) marcado = setTimeout(marca, 250); }
  function liga() {
    agenda();
    new MutationObserver(function (l) {
      if (l.every(function (m) { return [].every.call(m.addedNodes, function (n) { return n === balao; }) && [].every.call(m.removedNodes, function (n) { return n.className === 'gl-balao'; }); })) return;
      agenda();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', liga); else liga();
})();
