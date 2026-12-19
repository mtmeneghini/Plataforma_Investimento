// Modelo de valor da plataforma (simples de ler): o lucro por acao vem do ROE sobre o patrimonio, o patrimonio cresce com o lucro
// que fica na empresa, o provento e uma parte fixa do lucro e, no fim de 5 anos, a acao vale "P/L de saida x lucro por acao".
// Valor de hoje = proventos + preco daqui a 5 anos, trazidos a valor presente pelo retorno que o investidor exige.
//   lucro do ano t   = ROE x patrimonio medio do ano (o ROE da plataforma e sobre o patrimonio medio):
//                      lucro = ROE x V / (1 - ROE x (1 - payout) / 2), com V = patrimonio no inicio do ano
//   patrimonio       = patrimonio anterior + (1 - payout) x lucro do ano
//   preco em N anos  = P/L de saida x lucro do ano N
// Os tres cenarios variam ROE e P/L de saida (base = ultimo exercicio; pessimista P25 e otimista P75 dos ultimos 5); payout e retorno exigido sao unicos.
// O ROE parte da taxa atual (12 meses) e anda em linha reta ate o ROE do cenario no ano N, para o lucro do ano 1 nao dar salto.
(function (T) {
  const pctil = (a, q) => {
    const b = a.slice().sort((x, y) => x - y);
    if (!b.length) return null;
    const pos = (b.length - 1) * q, i = Math.floor(pos);
    return b[i] + (b[Math.min(i + 1, b.length - 1)] - b[i]) * (pos - i);
  };
  const arred = (x, passo) => Math.round(x / passo) * passo;
  const limpo = (a) => a.filter((v) => v != null && isFinite(v));
  const ult5 = (a) => limpo(a.slice(-5));

  // Premissas padrao a partir da historia da propria empresa, iguais para ROE, P/L de saida e payout:
  //   base = valor do ultimo exercicio; pessimista = P25 e otimista = P75 dos ultimos 5 exercicios (ROE e P/L).
  // O payout e um so, o do ultimo exercicio, entre 0 e 100%, igual nos tres cenarios. Retorno e yield exigidos vem das premissas gerais.
  T.modeloPadrao = function (W, Dv, rec) {
    const S = W.series, col = T.colunas(W), anos = W.periodos.anos.map(String);
    const idRoe = rec && S.roe_recorrente ? 'roe_recorrente' : 'roe';
    const roeH = anos.map((a) => { const v = S[idRoe] ? S[idRoe].v[col[a]] : null; return v == null || !isFinite(v) ? null : v; });
    const porAno = (arr) => anos.map((a) => { const i = Dv.hist.anos.indexOf(a); return i < 0 || arr[i] == null || !isFinite(arr[i]) ? null : arr[i]; });
    const plH = porAno(rec ? Dv.hist.plr : Dv.hist.pl), poH = porAno(rec ? Dv.hist.por : Dv.hist.po);
    const aviso = [];
    const ultimo = (a) => { const b = limpo(a); return b.length ? b[b.length - 1] : null; };

    // [pessimista P25, base = ultimo exercicio, otimista P75]
    const tres = (hist, passo, folga, lim) => {
      const v = limpo(hist), u = ultimo(hist);
      if (!v.length || u == null) return null;
      const cinco = ult5(hist);
      const q = cinco.length >= 3 ? [pctil(cinco, 0.25), pctil(cinco, 0.75)] : [u * (1 - folga), u * (1 + folga)];
      return [Math.min(q[0], u), u, Math.max(q[1], u)].map(     // se o ultimo ano esta fora de P25-P75, o cenario vira o proprio ultimo ano: a ordem pessimista <= base <= otimista nunca se inverte
        (x) => Math.max(lim[0], Math.min(lim[1], arred(x, passo))));
    };
    const roe5 = ult5(roeH), pl5 = ult5(plH).filter((v) => v > 0);
    const roe = tres(roeH, 0.5, 0.15, [-100, 1000]), pl = tres(plH.map((v) => (v > 0 ? v : null)), 0.1, 0.2, [1, 1000]);
    const po = ultimo(poH.map((v) => (v == null ? null : Math.max(0, Math.min(100, Math.round(v))))));   // payout unico: o do ultimo exercicio (no maximo 100%)
    if (roe5.length && roe5.length < 3) aviso.push('Poucos exercícios com ROE (' + roe5.length + '): pessimista e otimista são só uma folga de 15% sobre o último valor.');
    if (pl5.length && pl5.length < 3) aviso.push('Poucos exercícios com P/L positivo (' + pl5.length + '): pessimista e otimista são só uma folga de 20% sobre o último valor.');
    if (roe && Math.max(...roe) > 40) aviso.push('ROE acima de 40%: em empresa que distribui quase tudo o patrimônio é pequeno e oscila (marcações a mercado, reservas), então o ROE é instável. Confira o lucro projetado no gráfico.');
    if (poH.some((v) => v != null && v > 100)) aviso.push('Em algum dos últimos exercícios o payout passou de 100% (pagou mais do que lucrou): nos padrões ele foi limitado a 100%.');

    const snap = Dv.snaps[Dv.snaps.length - 1];
    let V0 = snap.V;
    if (!(V0 > 0)) { const pv = W.mercado.multiplos && W.mercado.multiplos.pvpa ? W.mercado.multiplos.pvpa.hoje : null; V0 = pv > 0 ? Dv.preco / pv : null; }
    return {
      roe, pl, po, k: Dv.prem.k, y: Dv.prem.y, N: Dv.prem.n || 5,
      L0: rec ? snap.Lr : snap.L, V0, R0: (rec ? snap.Rr : snap.R) == null ? null : (rec ? snap.Rr : snap.R) * 100,
      anos, roeH, plH, poH, aviso,
    };
  };

  // Calcula os tres cenarios. p: { roe[3], pl[3], po (unico), k, N, V0, L0, R0 }
  T.modelo = function (p) {
    const k = p.k / 100, N = p.N;
    return [0, 1, 2].map((i) => {
      const po = p.po / 100;
      let V = p.V0, pvDiv = 0, divs = 0;
      const L = [p.L0], D = [null], PL = [V];
      for (let t = 1; t <= N; t++) {
        const r0 = p.R0 == null ? p.roe[i] : p.R0, r = (r0 + (p.roe[i] - r0) * t / N) / 100, lucro = r * V / (1 - r * (1 - po) / 2), div = po * lucro;
        V += lucro - div;
        pvDiv += div / Math.pow(1 + k, t); divs += div;
        L.push(lucro); D.push(div); PL.push(V);
      }
      const preco5 = p.pl[i] * L[N], pvPreco = preco5 / Math.pow(1 + k, N), valor = pvDiv + pvPreco;
      return { valor: valor > 0 && isFinite(valor) ? valor : null, L, D, PL, preco5, divs, pvDiv, pvPreco, prov1: D[1], g: L[1] > 0 && p.L0 > 0 ? (Math.pow(L[N] / p.L0, 1 / N) - 1) * 100 : null };
    });
  };
})(window.Tela);
