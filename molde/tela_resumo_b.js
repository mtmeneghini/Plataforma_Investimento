// Resumo, parte B: balanco e fluxo de caixa (caixa operacional, de investimento e de financiamento da DFC).
(function (T) {
  const { INK, MUT, BOM, RUIM, AZUL } = T.cores;
  const f1 = (x) => x.toFixed(1);
  const partes = (t) => { const i = t.indexOf(','); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i)]; };
  const seta = (d, t) => (d == null || Number(Math.abs(d).toFixed(2)) < 0.005 || t.startsWith('0') ? '' : d > 0 ? '▲ ' : '▼ ') + t;
  const arred0 = (d) => Math.round(d);

  T.resumoB = function (D) {
    const per = D.periodos, S = D.series, anos = per.anos, n = anos.length, col = T.colunas(D), TRIS = per.trimestres;
    const ult = anos[n - 1], pen = anos[n - 2], rotA = anos.concat([per.rotulo_12m]);
    const ind = (id, p) => { const v = S[id].v[p === 'TTM' ? col['12m'] : col[p]]; return v == null ? null : v; };

    // barras com zero no meio quando ha valores negativos; neutro = sem cor de "bom" ou "ruim" (saida de caixa para investir ou pagar nao e defeito)
    // saida: fluxo que e quase sempre saida de caixa (investimento, capex, dividendos): a barra mostra o tamanho da saida, para cima;
    // um periodo de entrada (valor positivo) desce da linha do zero, em verde-claro. O numero e o titulo seguem com o sinal da DFC.
    const barras = (vals, rotulos, tri, fmt, neutro, saida, altura = 64) => {
      const pl = vals.map((v) => (v == null ? null : saida ? -v : v));
      const nums = pl.filter((v) => v != null);
      const mx = Math.max(...nums, 0), mi = Math.min(...nums, 0), amp = (mx - mi) || 1, zero = altura * mx / amp;
      return pl.map((v, i) => {
        const ultimo = i === pl.length - 1, h = v == null ? 0 : Math.max(2, altura * Math.abs(v) / amp);
        const cor = saida && v != null && v < 0 ? '#7FB8A4' : !neutro && v != null && v < 0 ? '#C9695E' : ((ultimo && tri) || (!tri && i === n - 1)) ? AZUL : !(ultimo && !tri) ? '#93A6C1' : '#9DC3EA';
        return { t: f1((v || 0) < 0 ? zero : zero - h) + 'px', h: f1(h) + 'px', c: cor, titulo: rotulos[i] + ': ' + (vals[i] == null ? 'sem dado' : fmt(vals[i])) };
      });
    };

    // cartao de um fluxo da DFC. bom: so o caixa operacional pinta de verde ou vermelho; nos demais a mudanca e so informada
    const fluxo = (nome, id, tri, bom, saidaFixa) => {
      const fmt = (v) => (v == null ? 'n.a.' : 'R$ ' + T.br(v, 0) + ' mi');
      const vals = (tri ? TRIS : anos.concat(['TTM'])).map((p) => ind(id, p));
      const atual = tri ? vals[vals.length - 1] : ind(id, ult), ant = tri ? ind(id, per.trimestre_comparavel) : ind(id, pen);
      const quando = tri ? per.trimestre_atual : ult, rotAnt = tri ? per.trimestre_comparavel : pen;
      // variacao do tamanho do fluxo (em modulo): "▲ 25%" = saiu ou entrou mais caixa que no periodo anterior
      let d = null, selo;
      if (atual != null && ant != null && Math.sign(atual) === Math.sign(ant) && ant !== 0) d = (Math.abs(atual) / Math.abs(ant) - 1) * 100;
      if (atual != null && ant != null && Math.sign(atual) !== Math.sign(ant) && ant !== 0 && atual !== 0) selo = 'mudou de sinal vs ' + rotAnt;
      else selo = d == null ? 'n.a. vs ' + rotAnt : seta(d, T.sinal(d, 0)) + ' vs ' + rotAnt;
      const sem = d == null || arred0(d) === 0;
      const sfg = sem || !bom ? MUT : d > 0 ? BOM : RUIM, sbg = sem || !bom ? '#EFF2F6' : d > 0 ? '#E3F5EB' : '#FBE9E5';
      // barras para cima quando o fluxo e saida: investimento, capex e dividendos sempre; financiamento so se for saida em todos os periodos
      const saida = saidaFixa === true || (saidaFixa === 'se_todos' && vals.some((v) => v != null) && vals.every((v) => v == null || v <= 0));
      const media = (k) => { const j = anos.slice(n - k, n).map((p) => ind(id, p)).filter((v) => v != null); return j.length === k ? fmt(T.media(j)) : 'n.a.'; };
      const chips = tri ? [{ k: '12 meses', v: fmt(ind(id, 'TTM')), c: INK }]
        : [{ k: 'média 3 anos', v: media(3), c: INK }, { k: 'média 5 anos', v: media(5), c: INK }, { k: '12 meses', v: fmt(ind(id, 'TTM')), c: INK }];
      const [vi, vd] = partes(atual == null ? '—' : T.br(atual, 0));
      return { t: nome, tag: saida ? 'R · barra = saída de caixa' : 'R', v: atual == null ? '—' : T.br(atual, 0), vi, vd, pre: 'R$', pos: 'mi', quando, selo, sfg, sbg,
        bars: barras(vals, tri ? TRIS : rotA, tri, fmt, !bom, saida), chips, ini: tri ? TRIS[0] : anos[0], fim: tri ? TRIS[TRIS.length - 1] : '12m' };
    };

    // balanco na ultima data
    const B = D.resumo.balanco;
    const COR_TEM = { caixa: '#0B5F55', receber: '#14806A', estoques: '#34B3A3', imobilizado: '#6FCBBE', direito_uso: '#A8E0D8', intangivel: '#D3F0EB', outros: '#CBD2DE',
      ativos_fin: '#14806A', tributos: '#34B3A3', investimentos: '#6FCBBE', ativo_seg: '#14806A' };
    const COR_VEIO = { divida: '#2B3750', arrendamentos: '#56627D', fornecedores: '#8791A8', impostos: '#AEB6C6', outras: '#CBD2DE', patrimonio: AZUL,
      depositos: '#2B3750', valor_justo: '#56627D', provisoes: '#8791A8', fiscais: '#AEB6C6', passivo_seg: '#2B3750' };
    const linha = (x, cores) => ({ n: x.nome, v: x.valor ? T.grana(x.valor) : 'R$ 0', p: !x.valor ? '0%' : x.pct / 100 >= 0.005 ? T.br(x.pct, 0) + '%' : '<1%', c: cores[x.id], w: x.pct.toFixed(3) + '%' });
    const balanco = {
      frase: B.frase_seguradora ? 'De tudo o que ' + D.empresa.artigo_nome + ' tem, ' + T.br(B.pct_acionistas, 0) + '% é dos acionistas e ' + T.br(B.pct_atividade_seguradora, 0) + '% é devido por contratos de seguro, resseguro e previdência (provisões técnicas e depósitos).' : B.frase_banco ? 'De tudo o que ' + D.empresa.artigo_nome + ' tem, ' + T.br(B.pct_acionistas, 0) + '% é dos acionistas e ' + T.br(B.pct_divida_e_alugueis, 0) + '% vem de depósitos e captações; o ativo é ' + T.br(B.alavancagem, 1) + ' vezes o patrimônio (alavancagem).' : 'De tudo o que ' + D.empresa.artigo_nome + ' tem, ' + T.br(B.pct_acionistas, 0) + '% é dos acionistas, ' + T.br(B.pct_divida_e_alugueis, 0) + '% é dívida e aluguéis a pagar e ' + T.br(B.pct_outros, 0) + '% é devido a fornecedores, governo e outros.',
      tem: B.tem.map((x) => linha(x, COR_TEM)), veio: B.veio.map((x) => linha(x, COR_VEIO)), total: T.grana(B.total),
    };

    // fluxo de caixa: os tres totais da DFC e, de apoio, capex e dividendos pagos (so as linhas que a empresa tem)
    const tem = (id) => !!S[id] && !S[id].na && S[id].v.some((v) => v != null);
    const LINHAS = [['Caixa das atividades operacionais', 'dfc_fco', true, false], ['Caixa das atividades de investimento', 'dfc_fci', false, true],
      ['Caixa das atividades de financiamento', 'dfc_fcf', false, 'se_todos'], ['Compra de imobilizado e intangível (capex)', 'dfc_capex', false, true], ['Dividendos e JCP pagos', 'dfc_div', false, true]];
    const caixa = {};
    for (const tri of ['0', '1']) caixa[tri] = LINHAS.filter(([, id]) => tem(id)).map(([nome, id, bom, saida]) => fluxo(nome, id, tri === '1', bom, saida));
    // visao anual: os mesmos cartoes da trimestral (tocar na barra troca o numero). inverte: fluxo de saida, a barra sobe com o tamanho da saida
    const rotC = anos.concat(['12m']);
    const caixaAnual = LINHAS.filter(([, id]) => tem(id)).map(([nome, id, bom, saida]) => {
      const v = anos.concat(['TTM']).map((p) => ind(id, p));
      const inverte = saida === true || (saida === 'se_todos' && v.every((x) => x == null || x <= 0));
      const media = (k) => { const j = anos.slice(n - k).map((p) => ind(id, p)).filter((x) => x != null); return j.length === k ? T.grana(T.media(j)) : null; };
      return { id: 'a_' + id, nome, v, rot: rotC, un: 'mi', bom: bom ? 1 : 0, anual: true, inverte, sub: inverte ? 'a barra mostra quanto dinheiro saiu' : bom ? 'dinheiro que o negócio gerou' : 'para cima, dinheiro que entrou; para baixo, que saiu',
        chips: [['Média de 3 anos', media(3)], ['Média de 5 anos', media(5)]].filter((c) => c[1]) };
    });
    // frase sobre o investimento: quanto do caixa operacional foi para investir, nos 12 meses e no ultimo exercicio
    let frase = '';
    if (tem('dfc_fco') && tem('dfc_fci')) {
      const parte = (p) => { const o = ind('dfc_fco', p), i = ind('dfc_fci', p); return o != null && i != null && o > 0 && i < 0 ? -i / o * 100 : null; };
      const a = parte('TTM'), b = parte(ult), c = parte(pen);
      if (a != null) {
        const dir = b != null && c != null ? (Math.abs(ind('dfc_fci', ult)) > Math.abs(ind('dfc_fci', pen)) ? ' O caixa de investimento de ' + ult + ' foi maior que o de ' + pen + '.' : ' O caixa de investimento de ' + ult + ' foi menor que o de ' + pen + '.') : '';
        frase = 'Nos 12 meses, o caixa de investimento foi de ' + T.grana(-ind('dfc_fci', 'TTM')) + ': ' + T.br(a, 0) + '% do caixa operacional.' + dir;
      }
    }
    return { caixa, caixa_anual: caixaAnual, frase_caixa: frase, balanco };
  };
})(window.Tela);
