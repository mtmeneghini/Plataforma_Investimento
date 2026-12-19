// Graficos das abas Dividendos e Nao recorrentes, no mesmo formato dos demais graficos de barras da pagina (lidos de renderVals):
// dividendos por exercicio e por data-com, dividend yield, payout e efeito dos nao recorrentes no lucro.
(function (T) {
  T.graficosAcionista = function (D) {
    const P = D.periodos, anos = P.anos, nA = anos.length, S = D.series, PV = D.proventos, N = D.empresa.notas || {};
    const VERDE = '#14806A', AZUL = '#2670B8', LARANJA = '#C8721F', ROXO = '#8A5CC2';
    const rot = anos.map((a) => String(a).slice(2));
    const porAno = anos.map((a) => PV.por_exercicio.find((x) => String(x.ano) === String(a)));
    const col = (campo) => porAno.map((x) => (x ? x[campo] : null)).concat([null]);
    const temMisto = porAno.some((x) => x && x.misto > 0);
    const dpa = [{ n: 'JCP', c: AZUL, a: col('jcp'), t: null }, { n: 'Dividendos', c: VERDE, a: col('dividendos'), t: null }];
    if (temMisto) dpa.push({ n: 'Dividendos e JCP', c: ROXO, a: col('misto'), t: null });
    const mult = D.mercado.multiplos.dy;
    const g = (id, t, s, extra) => Object.assign({ id, t, s, un: 'rs', dec: 2, cam: 'C', camr: null, modo: 'simples', nota: '', delta: null, med: false, anual: true, saldo: false, rot: null, est: '', neutro: true }, extra);
    const nr = S.nr_efeito_lucro, bi = (v) => (v == null ? v : v / 1000);
    const trim = nr ? nr.v.slice(nA + 1).map(bi) : null;
    const lista = [
      g('dpa', 'Dividendos por ação, por exercício', dpa, { modo: 'pilha', nota: 'Valor bruto. Agrupado pelo exercício a que o provento se refere.' + (PV.cobertura && PV.cobertura.nota ? ' ' + PV.cobertura.nota : ''), delta: 'pct', rot: rot.concat(['']) }),
      g('dpacom', 'Dividendos por ação, por data-com', [{ n: '', c: AZUL, a: anos.map((a) => (PV.por_data_com[a] == null ? null : PV.por_data_com[a])).concat([PV.doze_meses.bruto]), t: null }],
        { nota: 'Ano da data-com. Última barra: 12 meses até hoje.' + (N.dividendos_data_com || ''), rot: rot.concat(['hoje']) }),
      g('dy', 'Dividend yield', [{ n: '', c: AZUL, a: mult.anos.concat([mult.hoje]), t: null }], { un: 'pct', dec: 1, delta: 'pp', med: true, rot: rot.concat(['hoje']) }),
      g('payout', 'Payout', [{ n: 'Sobre o lucro do exercício', c: AZUL, a: S.payout.v.slice(0, nA).concat([null]), t: null, ar: S.payout_recorrente ? S.payout_recorrente.v.slice(0, nA).concat([null]) : undefined },
        { n: 'Pago no ano ÷ lucro', c: LARANJA, a: S.payout_caixa_lucro.v.slice(0, nA).concat([null]), t: null }], { un: 'pct', dec: 0, camr: 'A', modo: 'lado', rot: rot.concat(['']) }),
    ];
    if (nr) lista.push(g('nr', 'Efeito dos não recorrentes no lucro', [{ n: '', c: AZUL, a: nr.v.slice(0, nA + 1).map(bi), t: trim }],
      { un: 'bi', anual: false, nota: 'Lucro reportado menos lucro recorrente. Azul: ganho; vermelho: perda. É o que a visão Recorrente retira.' }));
    return lista;
  };

  // "Principais eventos" da aba Nao recorrentes: linhas da planilha principais_eventos.csv (efeito no lucro em R$ mi, + ganho, - perda)
  T.principaisEventos = function (D) {
    return (D.nao_recorrentes.principais || []).map((x) => {
      const v = Number(x.efeito_lucro_mi), a = Math.abs(v);
      return { periodo: x.periodo, descricao: x.descricao, efeito: (v > 0 ? '+' : v < 0 ? '−' : '') + T.br(a, 0), camada: x.camada, fonte: x.fonte };
    });
  };
})(window.Tela);
