// Aba "Análise": as probabilidades e o dividendo provável (molde/chances.js) e a nota (backend/exportar/nota.py) em quatro perguntas; os critérios aparecem ao tocar. Sem pontos nem cortes.
// Dados em window.NOTA (dados/_nota.js). Nada aqui é recomendação.
(function (T) {
  T.analise = function (D) {
    const N = window.NOTA, br = T.br, esc = T.esc, t = D.empresa.ticker;
    const { x, fechada, faixa, bolsa } = T.nota(t);
    const quadro = N ? '<div class="an-chances">' + window.Chances.quadro({ p: x && x.p, faixa, bolsa, fechada, planos: '../planos.html', simples: true }) + '</div>' : '';
    const cab = '<section class="pg-sec"><div class="pg-cab"><h2 class="pg-h2">Análise</h2></div>';
    const mais = (titulo, corpo) => '<details class="an-mais"><summary>' + titulo + '</summary>' + corpo + '</details>';
    // uma pergunta: a resposta à vista e os critérios ao tocar
    const pergunta = (b, resumo, resp, itens) => '<details class="an-q"><summary>' + window.Nota.icone(b[4]) + '<span class="an-nome">' + b[1] + (resumo ? '<small>' + resumo + '</small>' : '') + '</span>' + resp + '</summary><ul>' + itens + '</ul></details>';
    if (!x) {
      // trancada: as quatro perguntas sem resposta, para mostrar o que a pessoa passa a ver (nenhum dado da empresa)
      const vazias = () => '<div class="an-caixa an-qs">' + window.Nota.BLOCOS.map((b) => pergunta(b, '', '<em class="nt-r" role="img" aria-label="resposta no plano Pro">🔒</em>',
        window.Nota.selos(N.criterios, b[0]).map((c) => '<li class="sem"><b class="an-marca">?</b><span class="an-nome">' + esc(c.nome) + '</span></li>').join(''))).join('') + '</div>';
      const aviso = fechada ? '<div class="an-caixa an-pro">' + window.Nota.anel(null, 'grande') + '<b>A nota de ' + esc(t) + ' é do plano Pro</b><p>Veja a nota, as chances e a resposta de cada pergunta.</p><a href="../planos.html">Ver o plano Pro</a></div>'
        : '<div class="an-caixa">A nota desta empresa ainda não foi calculada.</div>';
      return () => cab + aviso + (fechada ? '<div class="an-duas">' + vazias() + quadro + '</div>' : quadro) + (N ? mais('Como calculamos', window.Chances.como(null)) : '') + '</section>';
    }
    const v = x.v, vz = (n, f) => (n == null ? 'sem dado' : f(n));
    // o número da própria empresa em cada selo, em linguagem comum
    const VALOR = {
      pl: () => (v.pl == null ? 'sem dado' : v.pl <= 0 ? 'deu prejuízo' : 'custa ' + br(v.pl, 1) + ' anos de lucro'),
      pvp: () => (v.pvp == null || v.pvp5 == null ? 'sem dado' : br(v.pvp, 2) + 'x o patrimônio; costume ' + br(v.pvp5, 2) + 'x'),
      vpa: () => (v.pvp == null ? 'sem dado' : v.pvp <= 0 ? 'patrimônio negativo' : 'cada R$ 1 de patrimônio custa R$ ' + br(v.pvp, 2)),
      dfma: () => vz(v.dfma, (n) => (n <= 50 ? 'mais baixa que em ' + br(100 - n, 0) + '% dos dias' : 'mais alta que em ' + br(n, 0) + '% dos dias') + ', frente à própria média'),
      queda: () => vz(v.doze, (n) => (n < 0 ? 'caiu ' : 'subiu ') + br(Math.abs(n), 0) + '% em 12 meses, com dividendos'),
      dy5: () => vz(v.dy5, (n) => br(n, 1) + '% ao ano na média'),
      piso: () => (v.dymin == null ? 'sem dado' : 'pior ano: ' + br(v.dymin, 1) + '% em ' + esc(v.dyano)),
      teto: () => vz(v.rend, (n) => br(n, 1) + '% ao ano no ritmo atual'),
      lucro: () => vz(v.lucro, (n) => (n === 0 ? 'prejuízo no último ano' : n + (n === 1 ? ' ano seguido com lucro' : ' anos seguidos com lucro'))),
      alta: () => vz(v.alta, (m) => 'lucro típico por ação: R$ ' + m.map((n) => br(n, 2)).join(' → ')),
      calma: () => vz(v.vol, (n) => 'oscila ' + br(n, 0) + '% ao ano'),
      setor: () => esc(v.setor || 'sem dado'),
    };
    const C = N.criterios;
    const item = (c) => {
      const e = window.Nota.estado(x.ok[c.i]);
      return '<li class="' + e + '"><b class="an-marca" aria-label="' + window.Nota.DIZ[e] + '">' + window.Nota.MARCA[e] + '</b>'
        + '<span class="an-nome">' + esc(c.nome) + '<small>' + VALOR[c.id]() + '</small></span></li>';
    };
    // o número ao lado da pergunta: o do critério que decide e não foi atendido ou, se passou em todos, o principal
    const RESUMO = { preco: 'pl', dividendo: 'dy5', lucro: 'lucro', risco: 'calma' };
    const perguntas = '<div class="an-caixa an-qs">' + window.Nota.BLOCOS.map((b) => {
      const S = window.Nota.selos(C, b[0]), r = window.Nota.resposta(C, x.ok, b[0]), pesa = r !== 'sim' && S.find((c) => b[3].includes(c.id) && !x.ok[c.i]), id = pesa ? pesa.id : RESUMO[b[0]];
      return pergunta(b, (id === 'setor' ? 'setor: ' : '') + VALOR[id](), '<em class="nt-r ' + r + '">' + window.Nota.RESP[r] + '</em>', S.map(item).join(''));
    }).join('') + '</div>';
    const falta = C.filter((c, i) => c.ess && !x.ok[i]).map((c) => c.nome.toLowerCase()), juntos = falta.length > 1 ? falta.slice(0, -1).join(', ') + ' e ' + falta[falta.length - 1] : falta[0];
    const quase = x.liq && x.n >= N.historico[0].de - 10 && window.Nota.resposta(C, x.ok, 'risco') === 'sim';
    const frase = x.lista ? 'No topo do nosso ranking' : falta.length ? 'Para chegar ao topo falta: ' + juntos : quase ? 'Quase no topo do nosso ranking' : 'Fora do topo do nosso ranking';
    const posicao = x.liq ? '<a href="../ranking.html">' + x.pos + 'ª de ' + N.negociadas + ' empresas</a>' : 'Fora do <a href="../ranking.html">nosso ranking</a>: negocia pouco';
    const historico = '<table class="an-hist"><thead><tr><th>Nota</th><th>1 ano depois</th><th>3 anos depois</th></tr></thead><tbody>'
      + N.historico.map((h) => { const aqui = h === N.historico.find((q) => x.n >= q.de);
        return '<tr' + (aqui ? ' class="aqui"' : '') + '><th>' + h.faixa + (aqui ? '<small>esta empresa</small>' : '') + '</th><td><b>' + h.g1 + '%</b><small>' + h.p1 + '% perderam</small></td><td><b>' + h.g3 + '%</b><small>' + h.p3 + '% perderam</small></td></tr>'; }).join('')
      + '</tbody></table>';
    return () => cab
      + '<div class="an-caixa an-topo">' + window.Nota.anel(x.n, 'grande') + '<div class="an-diz"><p>' + frase + '</p><small>' + posicao + '</small></div></div>'
      + '<div class="an-duas">' + perguntas + quadro + '</div>'
      + '<div>' + mais('O que a nota mostrou desde 2014', '<p>Ganho total típico, com dividendos.</p>' + historico) + mais('Como calculamos', window.Chances.como(x.p)) + '</div></section>';
  };
})(window.Tela);
