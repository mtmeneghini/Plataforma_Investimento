// Aba "Nossa análise": a nota dos critérios (backend/exportar/nota.py), o que a empresa atende e o que falta. Dados em window.NOTA (dados/_nota.js).
// O valor do modelo aparece só como conferência, para quem pode vê-lo; não entra na nota. Nada aqui é recomendação.
(function (T) {
  T.analise = function (D) {
    const N = window.NOTA, br = T.br, esc = T.esc, t = D.empresa.ticker;
    const x = N && N.linhas.find((l) => l.t === t);
    if (!x) return () => '<section class="pg-sec"><div class="an-caixa">A nota desta empresa ainda não foi calculada.</div></section>';
    const v = x.v, rs = (n) => 'R$ ' + br(n, 2), vz = (n, f) => (n == null ? 'sem dado' : f(n));
    const VALOR = {
      pl: () => (v.pl == null ? 'sem dado' : v.pl <= 0 ? 'prejuízo' : br(v.pl, 1)),
      dy5: () => vz(v.dy5, (n) => br(n, 1) + '% ao ano'),
      lucro: () => vz(v.lucro, (n) => (n === 0 ? 'prejuízo no último ano' : n + (n === 1 ? ' ano seguido' : ' anos seguidos'))),
      setor: () => esc(v.setor || 'sem dado'),
      dfma: () => vz(v.dfma, (n) => 'DfMA ' + br(n, 0)),
      teto: () => { const o = x.ok[N.criterios.findIndex((c) => c.id === 'teto')];      // sem o número (plano Pro), só o resultado da conta
        return v.teto != null ? 'teto ' + rs(v.teto) + ', cotação ' + rs(v.preco) : o == null ? 'sem dado' : 'dividendo projetado ' + (o ? 'acima' : 'abaixo') + ' de 5% da cotação'; },
      pvp5: () => (v.pvp == null || v.pvp5 == null ? 'sem dado' : br(v.pvp, 2) + ', média ' + br(v.pvp5, 2)),
      pvp3: () => (v.pvp == null || v.pvp3 == null ? 'sem dado' : br(v.pvp, 2) + ', média ' + br(v.pvp3, 2)),
      calma: () => (v.vol == null || N.vol_mediana == null ? 'sem dado' : br(v.vol, 0) + '% ao ano; metade das empresas fica até ' + br(N.vol_mediana, 0) + '%'),
    };
    const C = N.criterios, ess = C.filter((c) => c.ess), comp = C.filter((c) => !c.ess), atende = (c) => x.ok[C.indexOf(c)];
    const linha = (c) => {
      const o = atende(c);
      return '<li class="' + (o ? 'sim' : o === 0 ? 'nao' : 'sem') + '"><b class="an-marca" aria-label="' + (o ? 'atende' : o === 0 ? 'não atende' : 'sem dado') + '">' + (o ? '✓' : o === 0 ? '✕' : '–') + '</b>'
        + '<span class="an-nome">' + esc(c.nome) + '<small>' + VALOR[c.id]() + '</small></span><span class="an-pts">' + (o ? '+' + c.pts : '0 de ' + c.pts) + '</span></li>';
    };
    const falta = ess.filter((c) => !atende(c));
    const frase = !falta.length
      ? 'Atende os três essenciais e ' + comp.filter(atende).length + ' dos ' + comp.length + ' complementares.'
      : 'Falta ' + falta.map((c) => c.curto === 'Lucro' ? 'lucro em todos os anos' : c.curto === 'P/L' ? 'P/L até 12' : 'dividendo de 5%').join(' e ') + '. Sem os três essenciais, a nota para em 49.';
    const posicao = x.liq ? (x.lista ? 'Está na lista. ' : '') + x.pos + 'ª de ' + N.negociadas + ' no <a href="../ranking.html">ranking</a>' : 'Fora do <a href="../ranking.html">ranking</a>: negocia menos de R$ 1 milhão por dia';
    const pct = (n) => br(n, 1) + '%';
    const historico = '<table class="an-hist"><thead><tr><th>Nota</th><th>1 ano depois</th><th>3 anos depois</th></tr></thead><tbody>'
      + N.historico.map((h) => { const aqui = h.faixa === (x.n >= 85 ? '85 a 100' : x.n >= 65 ? '65 a 84' : 'até 49');
        return '<tr' + (aqui ? ' class="aqui"' : '') + '><th>' + h.faixa + (aqui ? '<small>esta empresa</small>' : '') + '</th><td><b>' + pct(h.r1) + '</b><small>' + h.p1 + '% perderam</small></td><td><b>' + pct(h.r3) + '</b><small>' + h.p3 + '% perderam</small></td></tr>'; }).join('')
      + '</tbody></table>';
    return (st, U) => {
      const valor = U && U.cen && !U.pouco ? U.cen[1] : null, preco = D.mercado.preco;
      const modelo = valor > 0
        ? 'Valor intrínseco de <b>' + rs(valor) + '</b>: a cotação de ' + rs(preco) + ' está <b>' + br(Math.abs(1 - preco / valor) * 100, 1) + '% ' + (preco <= valor ? 'abaixo' : 'acima') + '</b> dele.'
        : window.BLOQUEIO && !window.TELA.D ? 'Nesta empresa, o valor calculado pelo modelo faz parte do plano Pro.' : 'O modelo não tem uma estimativa confiável para esta empresa.';
      return '<section class="pg-sec"><div class="pg-cab"><h2 class="pg-h2">Nossa análise</h2><div class="pg-sub">o quanto ' + esc(t) + ' atende do que procuramos: preço baixo, dividendo e lucro constante</div></div>'
        + '<div class="an-caixa an-topo"><div class="an-nota"><b>' + x.n + '</b><span>de 100</span></div><div class="an-diz"><p>' + frase + '</p><small>' + posicao + '</small></div>' + window.barraNota(C, x.ok, true) + '</div>'
        + '<div class="an-duas"><div class="an-caixa"><h3>Essenciais <span>65 pontos</span></h3><ul>' + ess.map(linha).join('') + '</ul></div>'
        + '<div class="an-caixa"><h3>Complementares <span>35 pontos</span></h3><ul>' + comp.map(linha).join('') + '</ul></div></div>'
        + '<div class="an-caixa an-modelo"><h3>Conferência pelo modelo de valor <span>não entra na nota</span></h3><p>' + modelo + '</p></div>'
        + '<div class="an-caixa"><h3>O que essa nota mostrou desde 2019 <span>retorno típico ao ano</span></h3>' + historico + '</div>'
        + '<div class="pg-nota">Dados até ' + T.dmy(N.data) + '. O teste usa só empresas listadas hoje, e os critérios foram escolhidos olhando o mesmo período: o futuro tende a ser pior. Não é recomendação de compra ou de venda.</div></section>';
    };
  };
})(window.Tela);
