// Monta, a partir de window.DADOS (arquivo de dados da empresa), tudo o que a pagina precisa para desenhar.
(function (T) {
  const D = window.DADOS;
  const V = D.disponibilidade;                                  // quais blocos tem dado (calculado pelo exportador); bloco sem dado nao e lido
  const quando = (ok, f) => (ok ? f() : null);
  const X = {
    V,
    ticker: D.empresa.ticker,
    TX: T.textos(D),
    N: D.empresa.notas || {},
    USU: (D.valuation.premissas || {}).usuario || null,
    KP: T.cartoes(D),
    D: quando(V.proventos && (V.premissas || (D.valuation.premissas || {}).planilha), () => T.valuation(D)),
    R: Object.assign({}, T.resumoA(D), T.resumoB(D)),
    A: { div: quando(V.proventos, () => T.dividendos(D)), ins: quando(V.insiders, () => T.insiders(D)) },
    PER: D.periodos,
    TB: T.tabelas(D),
    G: quando(V.proventos, () => T.graficosAcionista(D)),
    NRP: T.principaisEventos(D),
  };
  X.TX.valDesde = X.D ? String(X.D.meses.length ? X.D.meses[0].a : '') : '';
  const sec = (r) => T.nos('<section style="display:flex;flex-direction:column;gap:14px;padding:30px 0 34px">' + T.resultado(D, r) + '</section>');
  X.RES = { nao: sec(false), sim: V.recorrente ? sec(true) : T.nos('') };
  window.TELA = X;
})(window.Tela);
