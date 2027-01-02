// Graficos da aba Dividendos, no mesmo formato dos demais graficos de barras da pagina (lidos de renderVals):
// dividendos por data-com, dividend yield e payout.
(function (T) {
  T.graficosAcionista = function (D) {
    const P = D.periodos, anos = P.anos, nA = anos.length, S = D.series, PV = D.proventos, N = D.empresa.notas || {};
    const VERDE = '#14806A', AZUL = '#2670B8', LARANJA = '#C8721F', ROXO = '#8A5CC2';
    const rot = anos.map((a) => String(a).slice(2));
    const mult = D.mercado.multiplos.dy;
    // embaixo do payout: o que a empresa promete (o normal de 5 anos ja aparece na linha tracejada)
    const metaPayout = () => {
      const P_ = D.politica;
      return !P_ ? '' : P_.ref ? P_.ref.replace(/\.?$/, '.') : 'Promessa da empresa: pelo menos ' + T.br(P_.minimo, 0) + '% do lucro ajustado.';
    };
    const g = (id, t, s, extra) => Object.assign({ id, t, s, un: 'rs', dec: 2, cam: 'C', modo: 'simples', nota: '', delta: null, med: false, anual: true, saldo: false, rot: null, est: '', neutro: true }, extra);
    const lista = [
      g('dpacom', 'Dividendos por ação, por data-com', [{ n: '', c: AZUL, a: anos.map((a) => (PV.por_data_com[a] == null ? null : PV.por_data_com[a])).concat([PV.doze_meses.bruto]), t: null }],
        { nota: 'Ano da data-com. Última barra: 12 meses até hoje.' + (N.dividendos_data_com || ''), rot: rot.concat(['hoje']) }),
      g('dy', 'Dividend yield', [{ n: '', c: AZUL, a: mult.anos.concat([mult.hoje]), t: null }], { un: 'pct', dec: 1, delta: 'pp', med: true, rot: rot.concat(['hoje']) }),
      g('payout', 'Payout: parte do lucro distribuída', [{ n: '', c: AZUL, a: S.payout.v.slice(0, nA), t: null }], { un: 'pct', dec: 0, delta: 'pp', med: true, rot: rot, nota: metaPayout() }),
    ];
    return lista;
  };
})(window.Tela);
