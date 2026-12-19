// Resumo, secoes "Dividendos" e "Insiders": o que a acao pagou, quando costuma pagar, e o que diretores, conselheiros e controlador fizeram com as acoes.
(function (T) {
  const { INK, MUT, VERDE } = T.cores;
  const CINZA = '#93A6C1';
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const dinheiro = (v) => (v === 0 ? 'R$ 0' : v >= 1e6 ? 'R$ ' + T.br(v / 1e6, 1) + ' mi' : v >= 1e4 ? 'R$ ' + T.br(v / 1e3, 0) + ' mil' : 'R$ ' + T.br(v, 0));
  const acoes = (q) => (q >= 1e6 ? T.br(q / 1e6, 2) + ' mi de ações' : q >= 1e4 ? T.br(q / 1e3, 0) + ' mil ações' : T.br(q, 0) + ' ações');
  const curto = (ym) => MES[+ym.slice(5) - 1] + '/' + ym.slice(2, 4);
  const f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
  const dia = (iso) => new Date(iso + 'T00:00:00Z');
  const diffDias = (a, b) => Math.round((dia(b) - dia(a)) / 86400000);
  const somaDias = (iso, n) => new Date(dia(iso).getTime() + n * 86400000).toISOString().slice(0, 10);

  T.dividendos = function (D) {
    const P = D.proventos, ev = P.eventos, M = D.mercado, H = D.valuation.historico, preco = M.preco;
    const doze = P.doze_meses, maior = ev[doze.maior];
    const temMisto = P.por_exercicio.some((x) => x.misto > 0);
    const topo = Math.max(...P.por_exercicio.map((x) => x.total));
    const colunas = {};
    [['0', 'payout'], ['1', 'payout_rec']].filter(([rec]) => rec === '0' || D.disponibilidade.recorrente).forEach(([rec, chave]) => {
      colunas[rec] = P.por_exercicio.map((x, i) => {
        if (x.sem_dado) {
          const vazio = { a: String(x.ano), v: '—', hj: '0%', hd: '0%', op: '1', po: '—', titulo: 'exercício ' + x.ano + ': sem dado de proventos por evento (' + (P.cobertura ? P.cobertura.nota : '') + ')' };
          if (temMisto) vazio.hm = '0%';
          return vazio;
        }
        const o = {
          a: x.parcial ? x.ano + '*' : x.estimado ? x.ano + '~' : String(x.ano), v: T.br(x.total, 2), hj: f3(x.jcp / topo * 100) + '%', hd: f3(x.dividendos / topo * 100) + '%',
          op: x.parcial || x.estimado ? '.55' : '1', po: x.parcial ? '—' : T.br(H[chave][i], 0) + '%',
          titulo: 'exercício ' + x.ano + (x.parcial ? ' (declarado até agora)' : x.estimado ? ' (estimado: declarado na DMPL ÷ ações)' : '') + ': JCP R$ ' + T.br(x.jcp, 3) + ' · dividendos R$ ' + T.br(x.dividendos, 3) + (temMisto ? ' · dividendos e JCP R$ ' + T.br(x.misto, 3) : '') + ' por ação',
        };
        if (temMisto) o.hm = f3(x.misto / topo * 100) + '%';
        return o;
      });
    });
    const linha = (i) => {
      const p = ev[i];
      return { tipo: p.tipo_nome, apr: T.dmy(p.aprovacao), com: T.dmy(p.data_com), ex: T.dmy(p.data_ex), pg: T.dmy(p.pagamento), v: 'R$ ' + T.br(p.valor, 4),
        liq: p.liquido == null ? '—' : 'R$ ' + T.br(p.liquido, 4), ir: p.tipo === 'MISTO' ? 'IR conforme a parcela de JCP' : p.irrf_pct ? T.br(p.irrf_pct, 1) + '%' : 'sem IR na fonte', exe: String(p.exercicio) };
    };
    const C = P.calendario, PALETA = ['#F1F4F8', '#E3EFFA', '#C6DEF4', '#9DC3EA', '#5C9BD3', '#2670B8'];
    const cal = (lista) => lista.map((x) => {
      const nivel = x.anos === 0 ? 0 : Math.ceil(5 * x.anos / C.n_anos - 1e-9);
      return { m: MES[x.mes - 1], n: x.anos, t: x.anos ? x.anos + '/' + C.n_anos : '–', bg: PALETA[nivel], fg: nivel >= 4 ? '#FFFFFF' : x.anos ? INK : '#9AA5B5',
        titulo: MES[x.mes - 1] + ': em ' + x.anos + ' dos ' + C.n_anos + ' anos de ' + C.anos_de + ' a ' + C.anos_ate };
    });
    const SITUACAO = { 'a pagar': 'a pagar', 'data vencida, liquidacao nao conferida': 'data vencida, pagamento não conferido' };
    const anuncio = (i) => {
      const p = ev[i];
      return { t: p.tipo_nome + ' · R$ ' + T.br(p.valor, 4) + ' por ação', d: 'data-ex ' + T.dmy(p.data_ex) + (p.data_ex_calculada ? ' (calculada)' : '') + ' · pagamento ' + T.dmy(p.pagamento), s: SITUACAO[p.situacao] || p.situacao };
    };
    const aviso = D.avisos.find((a) => a.chave === 'provento_atipico');
    const alerta = aviso && aviso.data_aprovacao === maior.aprovacao
      ? 'Atenção: dos R$ ' + T.br(doze.bruto, 2) + ', R$ ' + T.br(maior.valor, 2) + ' vêm de um ' + (maior.tipo === 'DIVIDENDO_INTERMEDIARIO' ? 'dividendo intermediário' : maior.tipo === 'MISTO' ? 'provento de dividendos e JCP' : 'provento') + ' aprovado em ' + T.dmy(maior.aprovacao) + ', ' + aviso.texto
      : '';
    return {
      frase: 'Nos últimos 12 meses, cada ação teve direito a R$ ' + T.br(doze.bruto, 2) + ' brutos: ' + T.br(doze.yield_bruto, 1) + '% da cotação de R$ ' + T.br(preco, 2) + '.',
      dy: T.br(doze.yield_bruto, 1) + '%', dyl: doze.liquido == null ? '—' : T.br(doze.yield_liquido, 1) + '%', dpa: 'R$ ' + T.br(doze.bruto, 2), dpal: doze.liquido == null ? '—' : 'R$ ' + T.br(doze.liquido, 2),
      po: { 0: T.br(H.payout[H.payout.length - 1], 0) + '%', 1: H.payout_rec ? T.br(H.payout_rec[H.payout_rec.length - 1], 0) + '%' : '—' }, freq: T.br(P.media_pagamentos_5a, 1),
      alerta, colunas, apagar: P.a_pagar.map(linha), semapagar: !P.a_pagar.length, ultimos: P.ultimos.map(linha), anuncios: P.ultimos.slice(0, 4).map(anuncio), semanuncios: !P.ultimos.length,
      calcom: cal(C.data_com), calpg: cal(C.pagamento), preco_em: T.dmy(M.data),
    };
  };

  T.insiders = function (D) {
    const I = D.insiders, mcap = D.mercado.multiplos.valor_mercado.hoje * 1e6;
    const pers = I.periodos_12m, vend = pers.map((p) => p.vendas), comp = pers.map((p) => p.compras), ref = I.ultimo_mes;
    const negs = I.negocios.slice().sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : a.grupo < b.grupo ? 1 : a.grupo > b.grupo ? -1 : a.natureza < b.natureza ? 1 : a.natureza > b.natureza ? -1 : 0));
    const nomeGrupo = {}; I.janelas['1'].grupos.forEach((g) => { nomeGrupo[g.grupo] = g.nome; });
    const ultimos4 = vend.slice(0, 4);
    const titulo12 = comp[4] > vend[4] ? 'Os insiders compraram mais do que venderam' : vend[4] > Math.max(...ultimos4) ? 'Os insiders venderam acima do costume'
      : vend[4] < Math.min(...ultimos4) ? 'Os insiders venderam abaixo do costume' : 'Os insiders venderam dentro do costume';
    const escala = Math.max(...vend, ...comp) || 1;
    const janelas = {};
    for (const w of [1, 2, 5]) {
      const J = I.janelas[String(w)], ini = J.inicio, fim = J.fim;
      const d0 = ini + '-01', ultimoDia = new Date(Date.UTC(+fim.slice(0, 4), +fim.slice(5), 0)).getUTCDate(), d1 = fim + '-' + String(ultimoDia).padStart(2, '0');
      const dentro = negs.filter((x) => x.mes >= ini && x.mes <= fim);
      const dias = {};
      for (const x of dentro) { const e = dias[x.data] || (dias[x.data] = [0, 0]); e[x.natureza === 'compra' ? 0 : 1] += x.volume; }
      const mx = Math.max(1, ...Object.values(dias).map((v) => Math.max(...v)));
      const traco = [];
      for (const d of Object.keys(dias).sort()) {
        const [c, v] = dias[d], pos = f2(diffDias(d0, d) / Math.max(1, diffDias(d0, d1)) * 100) + '%';
        if (v) traco.push({ l: pos, t: '26px', h: (Math.max(2, 26 * v / mx)).toFixed(1) + 'px', c: CINZA, titulo: T.dmy(d) + ': venda de ' + dinheiro(v) });
        if (c) { const h = Math.max(3, 26 * c / mx); traco.push({ l: pos, t: (26 - h).toFixed(1) + 'px', h: h.toFixed(1) + 'px', c: VERDE, titulo: T.dmy(d) + ': compra de ' + dinheiro(c) }); }
      }
      const meio = somaDias(d0, Math.floor(diffDias(d0, d1) / 2));
      const mg = Math.max(1, ...J.grupos.map((g) => g.vendas));
      const grupos = J.grupos.map((g) => ({ n: g.nome, v: dinheiro(g.vendas), c: dinheiro(g.compras), w: f2(g.vendas / mg * 100) + '%', qv: T.br(g.acoes_vendidas, 0), qp: T.br(g.acoes_plano, 0) }));
      const nomeW = { 1: 'Nos últimos 12 meses', 2: 'Em 2 anos', 5: 'Em 5 anos' }[w];
      const titulo = w === 1 ? titulo12 : nomeW + ', os insiders venderam ' + dinheiro(J.vendas) + ' e compraram ' + dinheiro(J.compras);
      const sub = w === 1 ? 'Vendas de ' + dinheiro(J.vendas) + '; nos quatro períodos de 12 meses anteriores, de ' + dinheiro(Math.min(...ultimos4)) + ' a ' + dinheiro(Math.max(...ultimos4)) + '.'
        : 'De ' + curto(ini) + ' a ' + curto(fim) + '.';
      janelas[w] = {
        titulo, sub, intervalo: curto(ini) + ' a ' + curto(fim), vend: dinheiro(J.vendas), nv: J.n_vendas, qv: acoes(J.acoes_vendidas), comp: dinheiro(J.compras), nc: J.n_compras, qc: acoes(J.acoes_compradas),
        saldo: 'Receberam ' + acoes(J.acoes_plano) + ' em planos de remuneração e, no mercado, venderam ' + acoes(J.acoes_vendidas) + ' e ' + (J.acoes_compradas ? 'compraram ' + acoes(J.acoes_compradas) + '.' : 'não compraram.'),
        peso: 'As vendas do período equivalem a ' + T.br(J.vendas / mcap * 100, 2) + '% do valor de mercado de hoje.',
        traco, t0: curto(ini), tm: curto(meio.slice(0, 7)), t1: curto(fim), grupos,
        barras: pers.map((p, k) => ({ rot: k === 4 ? '12 meses' : p.inicio.slice(2, 4) + '–' + p.fim.slice(2, 4), quando: curto(p.inicio) + ' a ' + curto(p.fim), v: dinheiro(vend[k]), c: dinheiro(comp[k]),
          mostrac: comp[k] > 0, hv: (vend[k] / escala * 150).toFixed(1) + 'px', hc: (comp[k] ? Math.max(2, comp[k] / escala * 150) : 0).toFixed(1) + 'px',
          corv: k >= 5 - w ? CINZA : '#D3DBE6', fundo: k >= 5 - w ? '#F1F4F8' : 'transparent' })),
        tabela: dentro.map((x) => ({ d: T.dmy(x.data), g: nomeGrupo[x.grupo] || x.grupo, op: x.natureza === 'compra' ? 'Compra' : 'Venda', cor: x.natureza === 'compra' ? VERDE : INK,
          q: T.br(x.quantidade, 0), p: 'R$ ' + T.br(x.volume / x.quantidade, 2), v: dinheiro(x.volume), link: x.link, m: curto(x.mes) })),
      };
    }
    const antes = I.antes_das_janelas;
    const fora = antes && antes.vendas > 0
      ? 'As janelas começam em ' + curto(pers[0].inicio) + ': antes disso há ' + dinheiro(antes.vendas) + ' em vendas que não aparecem aqui' + (antes.vendas_controlador ? ', dos quais ' + dinheiro(antes.vendas_controlador) + ' do grupo do controlador.' : '.')
      : '';
    const mr = +ref.slice(5);
    return { fora, periodos: 'Períodos de 12 meses, de ' + MES[mr % 12] + ' a ' + MES[mr - 1], janelas, ultima: T.dmy(I.ultima_negociacao), ref: curto(ref), desde: curto(I.primeiro_mes) };
  };
})(window.Tela);
