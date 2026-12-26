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
    const chave = per + '|' + P.length + '|' + T.estreita();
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
      const dias = (utc(serie[n - 1][0]) - utc(serie[0][0])) / DIA, m = T.estreita() ? 3 : dias <= 70 ? 4 : 5;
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

  // ---------------------------------------------------------------------------------------------------------------
  // Cotacao com a faixa DfMA (aba Resumo): fechamento diario colorido pela zona (verde abaixo da faixa, preto dentro, vermelho acima)
  // e a faixa em preco (percentis da distancia a media movel, calculados no exportador: mercado.faixa). A zona de cada pregao
  // sai de comparar a cotacao com a faixa do proprio dia; antes de haver historico para a faixa, a cotacao fica preta.
  const VERDE = '#0E6B55', VERM = '#B23A30', TINTA = '#17212F';
  const JANELAS = [[1, '1 ano'], [3, '3 anos'], [5, '5 anos'], [0, null]];

  // indice do ultimo pregao ate (data de hoje - anos); null se a historia e menor que o periodo
  function indiceJanela(P, anos) {
    if (anos === 0) return 0;
    const d = new Date(utc(P[P.length - 1][0]));
    d.setUTCFullYear(d.getUTCFullYear() - anos);
    const corte = iso(+d);
    if (P[0][0] > corte) return null;
    let i = 0;
    while (i < P.length - 1 && P[i + 1][0] <= corte) i++;
    return i;
  }

  // est: { jan: 1|3|5|0, hov: indice dentro da janela ou null }. acoes: { escolher(jan), mover(i), sair() }
  T.faixaDfma = function (D, est, acoes) {
    const M = D.mercado, P = M.pregoes || [], F = M.faixa;
    if (!F || P.length < 2) return { tem: false };
    const n0 = P.length, hoje = P[n0 - 1], mm = F.mm;
    const dispo = {};
    for (const [a] of JANELAS) dispo[a] = indiceJanela(P, a) !== null;
    const jan = dispo[est.jan] ? est.jan : 0;
    const i0 = indiceJanela(P, jan), n = n0 - i0;
    const chave = jan + '|' + n0 + '|' + T.estreita();
    if (!T._fxCache || T._fxCache.chave !== chave) {
      const preco = (i) => P[i0 + i][1], sup = (i) => F.sup[i0 + i], inf = (i) => F.inf[i0 + i];
      const zona = (i) => (sup(i) == null ? 0 : preco(i) > sup(i) ? 1 : preco(i) < inf(i) ? -1 : 0);   // 1 acima, -1 abaixo, 0 dentro ou sem faixa
      let lo = Infinity, hi = -Infinity, bmax = -Infinity, bmin = Infinity;
      for (let i = 0; i < n; i++) {
        lo = Math.min(lo, preco(i)); hi = Math.max(hi, preco(i));
        if (sup(i) != null) { bmax = Math.max(bmax, sup(i)); bmin = Math.min(bmin, inf(i)); }
      }
      const amp = hi - lo || hi * 0.1 || 1;
      if (bmax > -Infinity) {                       // a faixa entra na escala ate meia amplitude alem da cotacao; mais que isso e cortado na borda
        hi = Math.max(hi, Math.min(bmax, hi + amp * 0.5));
        lo = Math.min(lo, Math.max(bmin, lo - amp * 0.5));
      }
      const pad = (hi - lo) * 0.06, ymin = Math.max(0, lo - pad), ymax = hi + pad;
      const Y = (v) => (ymax - Math.min(ymax, Math.max(ymin, v))) / (ymax - ymin) * 300;
      const X = (i) => i / (n - 1) * 1000;
      const f1 = (x) => x.toFixed(1);

      // cotacao: um trecho por cor (cor da zona do pregao em que o segmento termina)
      const cam = { '-1': '', 0: '', 1: '' };
      let corAnt = null;
      for (let i = 1; i < n; i++) {
        const z = zona(i);
        cam[z] += (z === corAnt ? 'L' : 'M' + f1(X(i - 1)) + ' ' + f1(Y(preco(i - 1))) + 'L') + f1(X(i)) + ' ' + f1(Y(preco(i)));
        corAnt = z;
      }
      // faixa: um poligono e duas bordas por trecho continuo com valor (a serie recomeca depois de um salto de preco sem evento)
      let corredor = '', bordaSup = '', bordaInf = '';
      for (let a = 0; a < n;) {
        if (sup(a) == null) { a++; continue; }
        let b = a;
        while (b + 1 < n && sup(b + 1) != null) b++;
        const ps = [], pi = [];
        for (let i = a; i <= b; i++) { ps.push(f1(X(i)) + ' ' + f1(Y(sup(i)))); pi.push(f1(X(i)) + ' ' + f1(Y(inf(i)))); }
        corredor += 'M' + ps.join('L') + 'L' + pi.slice().reverse().join('L') + 'Z';
        bordaSup += 'M' + ps.join('L'); bordaInf += 'M' + pi.join('L');
        a = b + 1;
      }
      // faixa fina sob o grafico: onde a cotacao esteve fora da faixa
      let tiraAbaixo = '', tiraAcima = '';
      for (let a = 0; a < n;) {
        const z = zona(a);
        let b = a;
        while (b + 1 < n && zona(b + 1) === z) b++;
        if (z !== 0) {
          const r = 'M' + f1(X(a)) + ' 0H' + f1(Math.min(1000, X(b + 1 <= n - 1 ? b + 1 : b) + 0.3)) + 'V8H' + f1(X(a)) + 'Z';
          if (z > 0) tiraAcima += r; else tiraAbaixo += r;
        }
        a = b + 1;
      }
      const st = passo(ymax - ymin, 4), grade = [];
      for (let v = Math.ceil(ymin / st) * st; v < ymax; v += st) grade.push({ t: ((ymax - v) / (ymax - ymin) * 100).toFixed(2) + '%', r: 'R$ ' + T.br(v, st < 1 ? 2 : st < 10 ? 1 : 0) });
      const dias = (utc(P[n0 - 1][0]) - utc(P[i0][0])) / DIA, m = T.estreita() ? 3 : dias <= 400 ? 4 : 5;
      const eixo = [];
      for (let k = 0; k <= m; k++) {
        const i = Math.round(k / m * (n - 1));
        eixo.push({ l: (i / (n - 1) * 100).toFixed(2) + '%', tr: k === 0 ? '0' : k === m ? '-100%' : '-50%', t: rotuloData(P[i0 + i][0], dias <= 1600 ? 800 : dias) });     // ate ~4 anos: mes/ano, para o ano nao se repetir no eixo
      }
      T._fxCache = { chave, ymin, ymax, zona, cam, corredor, bordaSup, bordaInf, tiraAbaixo, tiraAcima, grade, eixo };
    }
    const C = T._fxCache, Yp = (v) => (C.ymax - Math.min(C.ymax, Math.max(C.ymin, v))) / (C.ymax - C.ymin) * 100;
    const preco = (i) => P[i0 + i][1], sup = (i) => F.sup[i0 + i], inf = (i) => F.inf[i0 + i];
    const NOME = { '-1': 'abaixo da faixa', 0: 'dentro da faixa', 1: 'acima da faixa' };
    const COR = { '-1': VERDE, 0: TINTA, 1: VERM };

    // leitura de hoje
    const zh = C.zona(n - 1), c = hoje[1];
    const tem = sup(n - 1) != null && n0 >= mm;                // a faixa de hoje so existe com a media de mm pregoes calculavel
    let soma = 0;
    for (let k = Math.max(0, n0 - mm); k < n0; k++) soma += P[k][1];
    const media = soma / Math.min(mm, n0), dist = (c / media - 1) * 100;
    let titulo, sub, conta = '';
    if (tem) {
      const dsup = (sup(n - 1) / media - 1) * 100, dinf = (inf(n - 1) / media - 1) * 100;
      titulo = 'Hoje o preço está ' + NOME[zh] + ' de costume';
      sub = 'A faixa de hoje vai de R$ ' + T.br(inf(n - 1), 2) + ' a R$ ' + T.br(sup(n - 1), 2) + '. A cotação é R$ ' + T.br(c, 2) + ', ' + T.br(Math.abs(dist), 1) + '% '
        + (dist >= 0 ? 'acima' : 'abaixo') + ' da média dos últimos ' + mm + ' pregões (R$ ' + T.br(media, 2) + ').';
      conta = 'Em ' + T.br(100 - 2 * (100 - F.pct), 0) + '% dos últimos ' + T.br(F.janela, 0) + ' pregões, a distância entre a cotação e a média de ' + mm + ' pregões ficou entre ' + T.sinal(dinf, 1) + ' e ' + T.sinal(dsup, 1) + ': é daí que sai a faixa. ';
    } else {
      titulo = 'Ainda não há histórico para a faixa de distância à média';
      sub = 'A faixa precisa de ' + T.br(mm + F.minimo, 0) + ' pregões seguidos sem salto de preço sem evento registrado; depois disso ela aparece aqui.';
    }

    const h = est.hov != null && est.hov >= 0 && est.hov < n ? est.hov : null;
    const out = {
      tem: true,
      titulo, sub,
      aria: titulo + '. ' + sub,
      janelas: JANELAS.map(([a, t]) => {
        const on = a === jan, dis = !dispo[a];
        return { t: t || 'Desde ' + P[0][0].slice(0, 4), on, dis: dis ? 'disabled' : null, tit: dis ? 'Esta ação tem menos histórico que esse período.' : '',
          go: () => acoes.escolher(a), bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#17212F' : dis ? '#B7C1CF' : '#5C6A7C', sombra: on ? '0 1px 3px rgba(23,33,47,.15)' : 'none' };
      }),
      comFaixa: tem,
      legendaFaixa: 'faixa de costume (distância à média)',
      abaixo: C.cam['-1'] || 'M0 0', dentro: C.cam[0] || 'M0 0', acima: C.cam[1] || 'M0 0',
      corredor: C.corredor || 'M0 0', bordaSup: C.bordaSup || 'M0 0', bordaInf: C.bordaInf || 'M0 0',
      tiraAbaixo: C.tiraAbaixo || 'M0 0', tiraAcima: C.tiraAcima || 'M0 0',
      grade: C.grade, eixo: C.eixo,
      hoje_y: Yp(c).toFixed(2) + '%', hoje_cor: COR[zh], hoje_tit: 'Cotação de ' + T.dmy(hoje[0]) + ': R$ ' + T.br(c, 2) + ' (' + NOME[zh] + ')',
      nota: conta + 'Fechamento diário, ajustado por desdobramentos e grupamentos, sem dividendos. A faixa mostra onde a cotação estaria se a distância à média de ' + mm
        + ' pregões chegasse aos percentis ' + T.br(100 - F.pct, 0) + ' e ' + T.br(F.pct, 0) + ' da própria história do papel, medidos sem olhar o futuro e só com ao menos ' + T.br(F.minimo, 0) + ' pregões de histórico'
        + (F.cortes.length ? '; a conta recomeça depois de ' + F.cortes.map(T.dmy).join(', ') + ' (salto de preço sem evento registrado)' : '') + '.',
      mover: (ev) => {
        const pt = ev.touches && ev.touches.length ? ev.touches[0] : ev, r = ev.currentTarget.getBoundingClientRect();
        acoes.mover(Math.max(0, Math.min(n - 1, Math.round((pt.clientX - r.left) / r.width * (n - 1)))));
      },
      sair: () => acoes.sair(),
      tem_hov: h != null,
    };
    if (h != null) {
      const x = h / (n - 1) * 100, y = Yp(preco(h)), z = C.zona(h);
      out.hx = x.toFixed(2) + '%'; out.hy = y.toFixed(2) + '%'; out.hcor = COR[z];
      out.caixa = (x > 62 ? 'right:' + (100 - x).toFixed(2) + '%;margin-right:12px' : 'left:' + x.toFixed(2) + '%;margin-left:12px') + ';top:' + Math.min(Math.max(y, 14), 62).toFixed(2) + '%';
      out.h_preco = 'R$ ' + T.br(preco(h), 2);
      out.h_data = T.dmy(P[i0 + h][0]);
      out.h_zona = sup(h) == null ? 'sem faixa nesta data' : NOME[z];
      out.h_faixa = sup(h) == null ? '' : 'faixa R$ ' + T.br(inf(h), 2) + ' a R$ ' + T.br(sup(h), 2);
    }
    return out;
  };
})(window.Tela);
