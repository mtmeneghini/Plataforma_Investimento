// Preco e lucro (aba Resumo): comparacao puramente visual entre o lucro por acao e a cotacao, exercicio a exercicio.
// Duas linhas suaves, cada uma na sua escala (lucro a esquerda, cotacao a direita). As escalas sao LIGADAS pelo P/L:
// a cotacao fica na mesma altura do lucro quando o P/L e igual ao "m" do eixo. Linha da cotacao acima da do lucro
// = o mercado paga mais que "m" vezes o lucro; abaixo = paga menos. Assim o afastamento das duas linhas quer dizer algo.
// Empresa sem P/L mediano utilizavel (prejuizo): cada linha usa a propria escala e o aviso diz isso.
(function (T) {
  const MULT = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100];
  const snap = (x) => MULT.reduce((a, b) => (Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a));
  const passo = (amp, alvo) => {
    const cru = amp / alvo, e = Math.pow(10, Math.floor(Math.log10(cru)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * e >= cru) return m * e;
    return 10 * e;
  };

  // curva suave que nao passa dos pontos (monotona): evita "barrigas" que o dado nao tem
  function suave(p) {
    const n = p.length;
    if (n < 2) return '';
    const dx = [], m = [], t = new Array(n);
    for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (let i = 0; i < n - 1; i++) {
      d += 'C' + (p[i][0] + dx[i] / 3).toFixed(1) + ' ' + (p[i][1] + t[i] * dx[i] / 3).toFixed(1) + ' '
        + (p[i + 1][0] - dx[i] / 3).toFixed(1) + ' ' + (p[i + 1][1] - t[i + 1] * dx[i] / 3).toFixed(1) + ' ' + p[i + 1][0].toFixed(1) + ' ' + p[i + 1][1].toFixed(1);
    }
    return d;
  }
  // um trecho por sequencia de pontos com valor (falta de dado interrompe a linha)
  function caminho(pts) {
    let d = '', run = [];
    for (const q of pts.concat([null])) {
      if (q) run.push(q); else { d += suave(run); run = []; }
    }
    return d;
  }

  T.suave = suave; T.caminhoSuave = caminho;
  // D: dados; est: { rec, hov }; acoes: { mover(i), sair() }
  T.lucroCotacao = function (D, est, acoes) {
    const per = D.periodos, S = D.series, M = D.mercado, col = T.colunas(D), ttm = col['12m'];
    const rec = !!(est.rec && D.disponibilidade.recorrente);
    const id = rec ? 'lpa_recorrente' : 'lpa_calculado';
    const lpa = (c) => { const x = S[id] ? S[id].v[c] : null; return x == null || !isFinite(x) ? null : x; };
    let cats = per.anos.map((a) => ({ r: String(a), tit: 'Exercício de ' + a, l: lpa(col[a]), p: M.fim_de_ano[a] == null ? null : M.fim_de_ano[a] }));
    cats.push({ r: '12M', tit: '12 meses até ' + T.dmy(per.data_balanco) + ' · cotação de ' + T.dmy(M.data), l: lpa(ttm), p: M.preco == null ? null : M.preco });
    while (cats.length && cats[0].l == null && cats[0].p == null) cats.shift();
    const N = cats.length, L = cats.map((c) => c.l).filter((x) => x != null), P = cats.map((c) => c.p).filter((x) => x != null);
    if (N < 2 || !L.length || !P.length) return { tem: false, sem: true };

    const lmax = Math.max(0, ...L), lmin = Math.min(0, ...L), pmax = Math.max(...P);
    let med = M.multiplos && M.multiplos[rec ? 'pl_rec' : 'pl'] ? M.multiplos[rec ? 'pl_rec' : 'pl'].mediana5 : null;
    let propria = false;
    if (!(med > 0)) {                                                      // a mediana da plataforma exige 5 exercicios com lucro: aqui vale a dos que tiveram
      const pls = cats.slice(0, -1).slice(-5).filter((c) => c.l > 0 && c.p > 0).map((c) => c.p / c.l);
      if (pls.length >= 2) { med = T.mediana(pls); propria = true; }
    }
    const ligado = med > 0, m = ligado ? snap(med) : null;

    // escala da esquerda (lucro); a da direita e a mesma vezes m quando ligado
    let hi = ligado ? Math.max(lmax, pmax / m) : lmax;
    if (!(hi > 0)) hi = pmax;
    hi *= 1.06;
    let lo = lmin < 0 ? lmin - (hi - lmin) * 0.06 : 0;
    const yL = (v) => (hi - v) / (hi - lo) * 100;
    const Rhi = pmax * 1.06;                                               // so quando as escalas sao separadas
    const yP = (p) => (ligado ? yL(p / m) : (Rhi - p) / Rhi * 100);
    const fmt = (v, st) => 'R$ ' + T.br(v, st < 1 ? 2 : st < 10 ? 1 : 0);

    const st = passo(hi - lo, 5), grade = [], gradeD = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) {
      const t = yL(v).toFixed(2) + '%';
      grade.push({ t, r: fmt(v, st) });
      if (ligado && v >= -1e-9) gradeD.push({ t, r: fmt(v * m, st * m) });
    }
    if (!ligado) {
      const sp = passo(Rhi, 5);
      for (let v = 0; v <= Rhi + 1e-9; v += sp) gradeD.push({ t: ((Rhi - v) / Rhi * 100).toFixed(2) + '%', r: fmt(v, sp) });
    }

    const X = (i) => (i + 0.5) / N;
    const ptsL = [], ptsP = [], dotsL = [], dotsP = [];
    cats.forEach((c, i) => {
      if (c.l != null) { ptsL.push([X(i) * 1000, yL(c.l) * 3]); dotsL.push({ l: (X(i) * 100).toFixed(2) + '%', t: yL(c.l).toFixed(2) + '%' }); }
      if (c.p != null) { ptsP.push([X(i) * 1000, yP(c.p) * 3]); dotsP.push({ l: (X(i) * 100).toFixed(2) + '%', t: yP(c.p).toFixed(2) + '%' }); }
    });

    const h = est.hov != null && est.hov >= 0 && est.hov < N ? est.hov : null;
    const out = {
      tem: true,
      nome_lucro: rec ? 'Lucro por ação recorrente (eixo da esquerda)' : 'Lucro por ação (eixo da esquerda)',
      nome_preco: 'Cotação no fim do exercício (eixo da direita)',
      grade, gradeD,
      zero: lo < 0 ? yL(0).toFixed(2) + '%' : null,
      linhaL: caminho(ptsL), linhaP: caminho(ptsP), dotsL, dotsP,
      x: cats.map((c, i) => ({ l: (X(i) * 100).toFixed(2) + '%', t: c.r })),
      nota: ligado
        ? 'As duas escalas andam juntas pelo P/L: a cotação fica na mesma altura do lucro quando o P/L é ' + T.br(m, m % 1 ? 1 : 0) + 'x (' + (propria ? 'a mediana dos últimos 5 exercícios com lucro' : 'o mediano dos últimos 5 anos') + ' é ' + T.br(med, 1) + 'x). Cotação acima da linha do lucro: o mercado paga mais caro que isso; abaixo: paga mais barato.'
        : 'Esta empresa não tem lucro suficiente nos últimos exercícios para um P/L de referência: cada linha usa a sua própria escala, então só o formato das curvas pode ser comparado.',
      mover: (ev) => {
        const pt = ev.touches && ev.touches.length ? ev.touches[0] : ev, r = ev.currentTarget.getBoundingClientRect();
        acoes.mover(Math.max(0, Math.min(N - 1, Math.floor((pt.clientX - r.left) / r.width * N))));
      },
      sair: () => acoes.sair(),
      tem_hov: h != null,
    };
    if (h != null) {
      const c = cats[h], x = X(h) * 100, ys = [c.l == null ? null : yL(c.l), c.p == null ? null : yP(c.p)].filter((v) => v != null);
      out.hx = x.toFixed(2) + '%';
      out.faixa = 'left:' + (h / N * 100).toFixed(2) + '%;width:' + (100 / N).toFixed(2) + '%';
      out.caixa = (x > 60 ? 'right:' + (100 - x).toFixed(2) + '%;margin-right:18px' : 'left:' + x.toFixed(2) + '%;margin-left:18px') + ';top:' + Math.min(Math.max(Math.min(...ys), 6), 62).toFixed(2) + '%';
      out.h_tit = c.tit;
      out.h_lucro = c.l == null ? '—' : 'R$ ' + T.br(c.l, 2);
      out.h_preco = c.p == null ? '—' : 'R$ ' + T.br(c.p, 2);
      out.h_pl = c.l != null && c.p != null && c.l > 0 ? T.br(c.p / c.l, 1) + 'x' : 'n.a.';
    }
    return out;
  };
})(window.Tela);
