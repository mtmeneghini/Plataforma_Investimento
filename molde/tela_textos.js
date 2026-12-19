// Textos da pagina que dependem da empresa e dos periodos: saem do arquivo de dados, nunca ficam escritos no molde.
(function (T) {
  // niveis do selo (doc 03, secao 1): o selo diz o quanto o dado foi checado, nao quais blocos existem (bloco sem dado diz isso no proprio bloco)
  const SELOS = {
    N0: 'N0 Importado: dado bruto da CVM carregado, com origem.',
    N1: 'N1 Checado: as checagens automáticas rodaram e as falhas estão registradas. Não significa conferido contra o documento.',
    N2: 'N2 Mapeado: toda linha da CVM tem linha canônica e os itens fecham com os subtotais. Não significa conferido contra o documento.',
    N3: 'N3 Enriquecido: notas, release e avisos lidos, com fonte (D&A, capex, dívida, ações, proventos, política de dividendos e não recorrentes).',
    N4: 'N4 Validado: N3 sem pendência bloqueante, conciliado com o release e com revisão de consistência registrada.',
  };
  T.textos = function (D) {
    const E = D.empresa, P = D.periodos, anos = P.anos, nA = anos.length, ult = nA - 1;
    const a = (i) => anos[i], c2 = (s) => String(s).slice(2);
    const CAL = (D.proventos || {}).calendario || {};
    const tri = P.trimestre_atual, anoTri = '20' + tri.slice(2);
    return {
      artigoNome: E.artigo_nome || ('a ' + E.nome_curto), nomeCurto: E.nome_curto,
      j5: a(nA - 6) + '–' + c2(a(ult)),
      guidAno: (((D.valuation || {}).guidance || []).find((x) => x.item === 'remuneracao_acionistas') || {}).ano || '',
      ticker: E.ticker, href: E.ticker + '.html', nome: E.nome, titulo: E.nome + ' · ' + E.ticker,
      conferida: E.conferida || '', conferidaTxt: 'Conferida: lucro por ação, dividendo por ação, payout e P/L anuais de ' + (E.conferida || '') + ' conferidos contra os documentos da companhia (DFP, avisos e fatos relevantes). Não muda o selo: os demais números seguem o nível do selo.',
      selo: E.selo, seloTxt: SELOS[E.selo] || 'Nível de validação dos dados desta empresa', indice: E.indice, setor: E.setor, classe: E.classe,
      tri, dataPreco: T.dmy(D.mercado.data), dataBalanco: T.dmy(P.data_balanco),
      docBalanco: tri.startsWith('4T') ? 'DFP ' + anoTri : 'ITR ' + tri,
      ano0: a(0), anoFim: a(ult), anoCorrente: String(P.ano_corrente),
      j5Fim: 'fim de ano ' + a(nA - 6) + '–' + c2(a(ult)) + ' e hoje',
      j5Anos: a(nA - 6) + ' a ' + a(ult) + ' e 12 meses',
      todosAnos: a(0) + ' a ' + a(ult),
      cal5: a(nA - 5) + '–' + c2(a(ult)), cal5De: a(nA - 5), cal5Ate: a(ult),
      calAnos: String(CAL.n_anos || ''), calDe: String(CAL.anos_de || ''), calAte: String(CAL.anos_ate || ''),
      triIni: P.trimestres[0], triFim: tri,
      rdesIni: String(a(nA - 6)),
      desdeOpcoes: [a(0), a(nA - 6), a(nA - 4), a(nA - 2)],
      nBal: D.perfil ? '4.' : '5.', nDiv: D.perfil ? '5.' : '6.', nIns: D.perfil ? '6.' : '7.',          // banco e seguradora nao tem a secao Caixa
    };
  };
})(window.Tela);
