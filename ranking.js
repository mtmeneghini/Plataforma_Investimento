// Ranking pela nota dos critérios. Dados em window.NOTA (dados/_nota.js); a régua vem de molde/nota_barra.js.
(function () {
  const N = window.NOTA, alvo = document.getElementById('ranking');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const br = (n, d) => (n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const dmy = (s) => s.split('-').reverse().join('/');
  const essenciais = N.criterios.map((c, i) => (c.ess ? i : null)).filter((i) => i != null);
  const setores = [...new Set(N.linhas.map((l) => l.setor).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
  const f = { nota: 'todas', setor: '', pouco: false };
  const FILTRO = { todas: () => true, ess: (l) => essenciais.every((i) => l.ok[i]), lista: (l) => l.lista };
  alvo.innerHTML = '<h1>Ranking pelos nossos critérios</h1><p class="sub">Uma nota de 0 a 100 para cada empresa: preço baixo, dividendo e lucro constante valem mais. Sem os três essenciais, a nota para em 49. A lista são as até ' + N.lista_max + ' primeiras com nota 85 ou mais; no empate, vem antes a que oscila menos. Não é recomendação de compra.</p>'
    + '<div class="rk-pesos"><h2>Como a nota é formada</h2>' + window.barraNota(N.criterios, N.criterios.map(() => 1), true)
    + '<ol>' + N.criterios.map((c) => '<li><b>' + c.pts + '</b> ' + esc(c.nome) + '</li>').join('') + '</ol></div>'
    + '<div class="rk-barra"><div class="rk-chips" role="group" aria-label="Filtrar pela nota"></div>'
    + '<label>Setor<select id="rk-setor"><option value="">Todos</option>' + setores.map((s) => '<option>' + esc(s) + '</option>').join('') + '</select></label>'
    + '<label class="rk-marca"><input type="checkbox" id="rk-pouco"> Mostrar pouco negociadas</label></div>'
    + '<div class="rk-lista"></div>'
    + '<div class="rk-hist"><h2>O que a nota mostrou desde 2019</h2><table><thead><tr><th>Nota</th><th>Retorno típico em 1 ano</th><th>Ao ano em 3 anos</th></tr></thead><tbody>'
    + N.historico.map((h) => '<tr><th>' + h.faixa + '</th><td><b>' + br(h.r1, 1) + '%</b><small>' + h.p1 + '% perderam</small></td><td><b>' + br(h.r3, 1) + '%</b><small>' + h.p3 + '% perderam</small></td></tr>').join('')
    + '</tbody></table><p>Preços até ' + dmy(N.data) + '. O teste usa só empresas listadas hoje, e os critérios foram escolhidos olhando o mesmo período: o futuro tende a ser pior. Comprada de abril de 2019 para cá, com revisão mensal, no máximo 10% em cada empresa e o resto no CDI, a lista rendeu ' + br(N.carteira.lista, 1) + '% ao ano, contra ' + br(N.carteira.cdi, 1) + '% do CDI e ' + br(N.carteira.ibov, 1) + '% do Ibovespa, com queda de até ' + N.carteira.queda + '%. Antes de impostos.</p></div>';
  const chips = alvo.querySelector('.rk-chips'), lista = alvo.querySelector('.rk-lista');
  function desenha() {
    const base = N.linhas.filter((l) => (f.pouco || l.liq) && (!f.setor || l.setor === f.setor));
    chips.innerHTML = [['todas', 'Todas'], ['ess', 'Com os 3 essenciais'], ['lista', 'A lista']].map(([k, r]) => '<button type="button" data-f="' + k + '" aria-pressed="' + (f.nota === k) + '">' + r + ' <span>' + base.filter(FILTRO[k]).length + '</span></button>').join('');
    const L = base.filter(FILTRO[f.nota]);
    lista.innerHTML = '<div class="rk-l rk-cab"><span></span><span>Empresa</span><span>Nota</span><span>Critérios atendidos</span><span>P/L</span><span>Div. 5 anos</span><span>DfMA</span><span>Oscilação</span></div>'
      + (L.length ? L.map((l, k) => (k && L[k - 1].lista && !l.lista ? '<div class="rk-fim">Fim da lista: ' + L.slice(0, k).filter((q) => q.lista).length + ' empresas acima</div>' : '')
        + '<a class="rk-l' + (l.lista ? ' na' : '') + '" href="empresa/' + encodeURIComponent(l.t) + '.html#pre"><span class="rk-pos">' + (l.pos || '—') + '</span><span class="rk-emp"><b>' + esc(l.t) + '</b><small>' + esc(l.nome || '') + (l.liq ? '' : ' · pouco negociada') + '</small></span><span class="rk-nota">' + l.n + '</span><span class="rk-reg">' + window.barraNota(N.criterios, l.ok) + '</span>'
        + '<span class="rk-n"><i>P/L</i>' + (l.v.pl > 0 ? br(l.v.pl, 1) : '—') + '</span><span class="rk-n"><i>Div. 5 anos</i>' + (l.v.dy5 == null ? '—' : br(l.v.dy5, 1) + '%') + '</span><span class="rk-n"><i>DfMA</i>' + br(l.v.dfma, 0) + '</span><span class="rk-n"><i>Oscilação</i>' + (l.v.vol == null ? '—' : br(l.v.vol, 0) + '%') + '</span></a>').join('')
        : '<div class="rk-vazio">Nenhuma empresa com este filtro. Volte para "Todas" ou escolha outro setor.</div>');
  }
  chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { f.nota = b.dataset.f; desenha(); } });
  alvo.querySelector('#rk-setor').addEventListener('change', (e) => { f.setor = e.target.value; desenha(); });
  alvo.querySelector('#rk-pouco').addEventListener('change', (e) => { f.pouco = e.target.checked; desenha(); });
  desenha();
})();
