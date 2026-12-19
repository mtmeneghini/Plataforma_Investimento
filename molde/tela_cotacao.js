// Grafico de cotacao do topo do Resumo: fechamento diario (mercado.pregoes, ja ajustado por desdobramentos e grupamentos),
// com botoes de periodo e leitura ao passar o mouse. Linha e area vem de um SVG de 1000 x 300 esticado (a letra nao amplia:
// eixos e legenda sao HTML posicionado em %).
(function (T) {
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const PERIODOS = [['1m', '1M'], ['6m', '6M'], ['ytd', 'YTD'], ['1a', '1A'], ['5a', '5A'], ['max', 'Máx']];
  const DIA = 86400000;
  const utc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

  // primeiro pregao do periodo (o ponto de partida da variacao e o ultimo pregao ANTES do inicio, quando existe)
  function inicio(P, per) {
    const n = P.length, fim = P[n - 1][0];
    let corte = null;
    if (per === 'max') return 0;
    if (per === 'ytd') corte = (+fim.slice(0, 4) - 1) + '-12-31';
    else {
      const d = new Date(utc(fim));
      if (per === '1m' || per === '6m') d.setUTCMonth(d.getUTCMonth() - (per === '1m' ? 1 : 6));
      else d.setUTCFullYear(d.getUTCFullYear() - (per === '1a' ? 1 : 5));
      corte = iso(+d);
    }
    if (P[0][0] > corte) return null;                          // historia menor que o periodo
    let i = 0;
    while (i < n - 1 && P[i + 1][0] <= corte) i++;               // ultimo pregao ate o corte
    return i;
  }

  // passo "redondo" para a grade
  function passo(amp, alvo) {
    const cru = amp / alvo, e = Math.pow(10, Math.floor(Math.log10(cru)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * e >= cru) return m * e;
    return 10 * e;
  }

  function rotuloData(d, dias) {
    if (dias <= 70) return d.slice(8, 10) + '/' + d.slice(5, 7);
    if (dias <= 800) return MESES[+d.slice(5, 7) - 1] + '/' + d.slice(2, 4);
    return d.slice(0, 4);
  }

  // D: dados da empresa. est: { per, hov }. acoes: { escolher(per), mover(i), sair() }
  T.cotacao = function (D, est, acoes) {
    const P = (D.mercado && D.mercado.pregoes) || [];
    if (P.length < 2) return { tem: false };
    const dispo = {};
    for (const [k] of PERIODOS) dispo[k] = k === 'max' || inicio(P, k) !== null;
    let per = est.per && dispo[est.per] ? est.per : (dispo['1a'] ? '1a' : 'max');
    const i0 = inicio(P, per), n = P.length - i0;
    const serie = P.slice(i0);
    const base = serie[0][1];
    // grafico e variacao partem do 1o ponto da serie (fechamento do pregao de partida)
    const chave = per + '|' + P.length;
    if (!T._cotCache || T._cotCache.chave !== chave) {
      let lo = Infinity, hi = -Infinity;
      for (const [, p] of serie) { if (p < lo) lo = p; if (p > hi) hi = p; }
      const pad = (hi - lo || hi * 0.1 || 1) * 0.08;
      const ymin = Math.max(0, lo - pad), ymax = hi + pad;
      const Y = (v) => (ymax - v) / (ymax - ymin) * 300;
      const X = (i) => i / (n - 1) * 1000;
      let linha = '';
      for (let i = 0; i < n; i++) linha += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(serie[i][1]).toFixed(1);
      const area = linha + 'L1000 300L0 300Z';
      const st = passo(ymax - ymin, 4), grade = [];
      for (let v = Math.ceil(ymin / st) * st; v < ymax; v += st) grade.push({ t: ((ymax - v) / (ymax - ymin) * 100).toFixed(2) + '%', r: 'R$ ' + T.br(v, st < 1 ? 2 : st < 10 ? 1 : 0) });
      const dias = (utc(serie[n - 1][0]) - utc(serie[0][0])) / DIA, m = dias <= 70 ? 4 : 5;
      const eixo = [];
      for (let k = 0; k <= m; k++) {
        const i = Math.round(k / m * (n - 1));
        eixo.push({ l: (i / (n - 1) * 100).toFixed(2) + '%', tr: k === 0 ? '0' : k === m ? '-100%' : '-50%', t: rotuloData(serie[i][0], dias) });
      }
      let imin = 0, imax = 0;
      for (let i = 1; i < n; i++) { if (serie[i][1] < serie[imin][1]) imin = i; if (serie[i][1] > serie[imax][1]) imax = i; }
      T._cotCache = { chave, linha, area, grade, eixo, ymin, ymax, lo: serie[imin], hi: serie[imax], hoje: ((ymax - serie[n - 1][1]) / (ymax - ymin) * 100).toFixed(2) + '%' };
    }
    const C = T._cotCache;
    const h = est.hov != null && est.hov >= 0 && est.hov < n ? est.hov : null;
    const q = serie[h == null ? n - 1 : h];
    const v = T.variacao(q[1], base);
    const cor = v == null ? T.cores.MUT : v >= 0 ? T.cores.BOM : T.cores.RUIM;
    const out = {
      tem: true,
      preco: 'R$ ' + T.br(q[1], 2),
      data: (h == null ? 'fechamento de ' : '') + T.dmy(q[0]),
      variacao: T.sinal(v, 1),
      cor,
      desde: 'desde ' + T.dmy(serie[0][0]) + (per === 'max' ? ' (início do histórico)' : ''),
      botoes: PERIODOS.map(([k, t]) => {
        const on = k === per, dis = !dispo[k];
        return { t, on, dis: dis ? 'disabled' : null, tit: dis ? 'Esta ação tem menos histórico que esse período.' : '',
          go: () => acoes.escolher(k), bg: on ? '#17212F' : 'transparent', fg: on ? '#FFFFFF' : dis ? '#B7C1CF' : '#5C6A7C' };
      }),
      hoje_y: C.hoje, hoje_tit: 'Cotação de hoje: R$ ' + T.br(serie[n - 1][1], 2), linha: C.linha, area: C.area, grade: C.grade, eixo: C.eixo,
      min: 'R$ ' + T.br(C.lo[1], 2) + ' em ' + T.dmy(C.lo[0]),
      max: 'R$ ' + T.br(C.hi[1], 2) + ' em ' + T.dmy(C.hi[0]),
      mover: (ev) => {
        const pt = ev.touches && ev.touches.length ? ev.touches[0] : ev, r = ev.currentTarget.getBoundingClientRect();
        acoes.mover(Math.max(0, Math.min(n - 1, Math.round((pt.clientX - r.left) / r.width * (n - 1)))));
      },
      sair: () => acoes.sair(),
      tem_hov: h != null,
    };
    if (h != null) {
      const x = h / (n - 1) * 100, y = (C.ymax - q[1]) / (C.ymax - C.ymin) * 100;
      out.hx = x.toFixed(2) + '%'; out.hy = y.toFixed(2) + '%';
      out.caixa = (x > 62 ? 'right:' + (100 - x).toFixed(2) + '%;margin-right:12px' : 'left:' + x.toFixed(2) + '%;margin-left:12px') + ';top:' + Math.min(Math.max(y, 12), 70).toFixed(2) + '%';
    }
    return out;
  };
})(window.Tela);
