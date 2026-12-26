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
    D: quando(V.proventos && (V.premissas || (D.valuation.premissas || {}).planilha), () => T.valuation(D)),       // com as premissas: so o dono (ou o rascunho local)
    RV: D.valuation.resultado || null,                          // so o resultado do modelo (quem nao e o dono nao recebe as premissas)
    R: Object.assign({}, T.resumoA(D), T.resumoB(D)),
    A: { div: quando(V.proventos, () => T.dividendos(D)), ins: quando(V.insiders, () => T.insiders(D)) },
    PER: D.periodos,
    TB: T.tabelas(D),
    G: quando(V.proventos, () => T.graficosAcionista(D)),
  };
  X.TX.valDesde = X.D ? String(X.D.meses.length ? X.D.meses[0].a : '') : '';
  X.refazer = () => { X.A.div = quando(V.proventos, () => T.dividendos(D)); X.RES = { nao: T.nos('<section class="pg-sec">' + T.resultado(D) + '</section>') }; };        // desenhado na largura da tela
  X.refazer();
  X.QT = T.trimestres ? T.trimestres(D) : null;                               // pagina antiga guardada no navegador, sem os scripts novos: segue sem estas visoes
  X.PS = T.analise ? T.analise(D) : null;                             // aba Nossa analise (tela_analise.js)
  X.POL = T.politica ? T.politica(D) : null;                                    // politica de dividendos, na aba Valuation
  window.TELA = X;
})(window.Tela);
