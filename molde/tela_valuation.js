// Entrada da aba Valuation (e do bloco "Quanto vale" do Resumo): historico por exercicio, lucro ja publicado em cada balanco,
// preco no fim de cada mes e as premissas padrao. Os numeros saem prontos do arquivo de dados; aqui so se renomeia e se arredonda.
(function (T) {
  const r = (x, d) => (x == null ? null : Number(x.toFixed(d)));
  const janela = (j) => ({ n: j.n, k: j.k, ini: r(j.ini, 4), fim: r(j.fim, 4), g: r(j.g, 2), mi: r(j.mi, 2), p25: r(j.p25, 2), med: r(j.med, 2), p75: r(j.p75, 2), ma: r(j.ma, 2) });

  T.valuation = function (D) {
    const V = D.valuation, H = V.historico, M = D.mercado, P = V.premissas, pad = P.padrao || {}, pl = P.planilha;   // pad vazio: empresa sem premissas de crescimento (o modelo ROE x patrimonio nao precisa delas)
    const val = (x) => (x && x.valor != null ? x.valor : null);
    const guid = (V.guidance.find((x) => x.item === 'remuneracao_acionistas') || {}).texto || null;
    const hist = {
      anos: H.anos, dpaCom: H.dpa_data_com, dpaCom26: H.dpa_data_com_ano_corrente, dpaEx: H.dpa_exercicio, dy: H.dy,
      L: H.lpa, po: H.payout, pl: H.pl, Lr: H.lpa_rec, por: H.payout_rec, plr: H.pl_rec, F: H.fcl_acao,
      cres: { L: H.crescimento.lpa.map(janela), Lr: (H.crescimento.lpa_rec || []).map(janela), dpa: H.crescimento.dpa.map(janela), fcl: H.crescimento.fcl.map(janela) },
      plf: H.pl_ano_seguinte.map((x) => r(x, 2)), plfr: (H.pl_ano_seguinte_rec || []).map((x) => r(x, 2)),
    };
    const snaps = V.balancos.map((b) => ({ de: b.entrega, rot: b.rotulo, L: b.lpa, Lr: b.lpa_rec, V: b.vpa, R: b.roe, Rr: b.roe_rec, F: b.fcl_acao }));
    const meses = M.fim_de_mes.filter((m) => m.balanco != null && m.dpa12 != null).map((m) => ({ a: m.ano, m: m.mes, d: T.dmy(m.data), p: m.preco, D: m.dpa12, s: m.balanco }));
    return {
      guid, hist, snaps, meses, preco: M.preco, data: T.dmy(M.data), D: M.dpa12,
      medPL: r(H.mediana.pl, 2), medPLr: r(H.mediana.pl_rec, 2), medFCL: r(H.mediana.pfcl, 2), medPLF: r(H.mediana.pl_ano_seguinte, 2), medPLFr: r(H.mediana.pl_ano_seguinte_rec, 2),
      entrega: H.crescimento_lucro_5a.reportado, entregaR: H.crescimento_lucro_5a.recorrente,
      prem: { gP: pad.gP, gB: pad.gB, gO: pad.gO, k: pad.k != null ? pad.k : val(pl.retorno_desejado), y: pad.yBase != null ? pad.yBase : val(pl.yield_base), n: pad.n != null ? pad.n : val(pl.prazo), gl: val(pl.crescimento_perpetuo), ipca: val(pl.inflacao_longo_prazo) },
      gModelo: [pl.crescimento_modelo_pessimista, pl.crescimento_modelo_base, pl.crescimento_modelo_otimista].map((x) => r(val(x), 1)),
      ke: r(val(pl.custo_capital_proprio_estimado), 2),
      origemPadrao: P.origem_padrao || 'planilha', avisosPadrao: P.avisos || [], notaBase: P.nota_base || '',
      po: r(V.payout_hoje.reportado, 1), poR: r(V.payout_hoje.recorrente, 1),
    };
  };
})(window.Tela);
