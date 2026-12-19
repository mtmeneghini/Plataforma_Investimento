// Cartoes do topo (valor de mercado, P/L, P/VPA, dividend yield, ROE, divida liquida / EBITDA): 6 exercicios fechados e hoje.
(function (T) {
  T.cartoes = function (D) {
    const per = D.periodos, S = D.series, M = D.mercado.multiplos, n = per.anos.length;
    const col = T.colunas(D), ult = n - 6;                              // os 6 ultimos exercicios fechados
    const anos = per.anos.slice(ult);
    const sem = () => new Array(anos.length + 1).fill(null);        // serie que a empresa nao tem: campo vazio
    const serie = (id) => (S[id] ? S[id].v.slice(ult, n).concat([S[id].v[col['12m']]]) : sem());
    const mult = (id) => (M[id] ? M[id].anos.slice(ult).concat([M[id].hoje]) : sem());
    const rot = (hoje) => anos.concat([hoje ? 'hoje' : '12m']);
    const med = (id) => (M[id] ? M[id].mediana5 : null);
    const BI = 1e-3;
    return {
      mcap: { un: 'bimcap', dec: 1, v: M.valor_mercado.anos.slice(ult).map((x) => (x == null ? null : x * BI)).concat([M.valor_mercado.hoje == null ? null : M.valor_mercado.hoje * BI]), r: null, rot: rot(true), med: null },
      pl: { un: 'x', dec: 1, v: mult('pl'), r: mult('pl_rec'), rot: rot(true), med: [med('pl'), med('pl_rec')] },
      pvpa: { un: 'x', dec: 2, v: mult('pvpa'), r: null, rot: rot(true), med: null },
      dy: { un: 'pct', dec: 1, v: mult('dy'), r: null, rot: rot(true), med: null },
      roe: { un: 'pct', dec: 1, v: serie('roe'), r: serie('roe_recorrente'), rot: rot(false), med: null },
      dle: D.perfil ? { un: D.perfil.cartao6.un, dec: D.perfil.cartao6.dec, v: serie(D.perfil.cartao6.serie), r: null, rot: rot(false), med: null, rotulo: D.perfil.cartao6.rot }
        : { un: 'x', dec: 2, v: serie('dl_ebitda'), r: serie('dl_ebitda_ajustado'), rot: rot(false), med: null, rotulo: 'Dív. líquida / EBITDA' },
    };
  };
})(window.Tela);
