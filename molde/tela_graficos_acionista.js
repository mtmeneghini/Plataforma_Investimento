// Graficos da aba Dividendos, no mesmo formato dos demais graficos de barras da pagina (lidos de renderVals):
// dividendos por data-com, dividend yield e payout.
(function (T) {
  T.graficosAcionista = function (D) {
    const P = D.periodos, anos = P.anos, nA = anos.length, S = D.series, PV = D.proventos, N = D.empresa.notas || {};
    const VERDE = '#14806A', AZUL = '#2670B8', LARANJA = '#C8721F', ROXO = '#8A5CC2';
    const rot = anos.map((a) => String(a).slice(2));
    const mult = D.mercado.multiplos.dy;
    const g = (id, t, s, extra) => Object.assign({ id, t, s, un: 'rs', dec: 2, cam: 'C', modo: 'simples', nota: '', delta: null, med: false, anual: true, saldo: false, rot: null, est: '', neutro: true }, extra);
    const lista = [
      g('dpacom', 'Dividendos por ação, por data-com', [{ n: '', c: AZUL, a: anos.map((a) => (PV.por_data_com[a] == null ? null : PV.por_data_com[a])).concat([PV.doze_meses.bruto]), t: null }],
        { nota: 'Ano da data-com. Última barra: 12 meses até hoje.' + (N.dividendos_data_com || ''), rot: rot.concat(['hoje']) }),
      g('dy', 'Dividend yield', [{ n: '', c: AZUL, a: mult.anos.concat([mult.hoje]), t: null }], { un: 'pct', dec: 1, delta: 'pp', med: true, rot: rot.concat(['hoje']) }),
      g('payout', 'Payout', [{ n: 'Sobre o lucro do exercício', c: AZUL, a: S.payout.v.slice(0, nA).concat([null]), t: null },
        { n: 'Pago no ano ÷ lucro', c: LARANJA, a: S.payout_caixa_lucro.v.slice(0, nA).concat([null]), t: null }], { un: 'pct', dec: 0, modo: 'lado', rot: rot.concat(['']) }),
    ];
    return lista;
  };
})(window.Tela);
