// Resumo, parte A: cotacao semanal, "tao barata quanto hoje" e "Preco e lucro desde o fim de um ano".
(function (T) {
  const INK = '#17212F', MUT = '#5C6A7C', BOM = '#0E6B55', RUIM = '#A83428', AZUL = '#2670B8';
  T.cores = { INK, MUT, BOM, RUIM, AZUL, LINE: '#E6EAF0', VERDE: '#14806A', LARANJA: '#C8721F', ROXO: '#7A6BC0' };
  const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);

  // anos de partida oferecidos em "desde o fim de": o primeiro exercicio e os de 5, 3 e 1 ano antes do ultimo fechado
  T.anosDesde = (D) => {
    const a = D.periodos.anos, n = a.length;
    return [a[0], a[n - 6], a[n - 4], a[n - 2]];
  };

  T.resumoA = function (D) {
    const per = D.periodos, S = D.series, M = D.mercado, V = D.valuation, anos = per.anos, n = anos.length, col = T.colunas(D);
    const ttm = col['12m'], hojeIso = M.data, hoje = T.ord(hojeIso);
    const sem = M.semanas.map(([d, p, i]) => [T.ord(d), Number(p.toFixed(4)), V.balancos[i].lpa, V.balancos[i].lpa_rec, T.dmy(d), +d.slice(0, 4), +d.slice(5, 7)]);
    const barata = {};
    const visoes = D.disponibilidade.recorrente ? ['0', '1'] : ['0'];             // sem recorrente, a visao Recorrente nao e montada
    [['0', 'reportado'], ['1', 'recorrente']].filter(([k]) => visoes.includes(k)).forEach(([k, nome]) => {
      barata[k] = {};
      for (const j of ['1', '3', '5', '0']) {
        const b = M.barata[nome][j];
        barata[k][j] = { pct: b.pct == null ? null : Number(b.pct.toFixed(4)), n: b.pregoes, ate: b.ate };
      }
    });
    const menosAnos = (k) => T.ord((+hojeIso.slice(0, 4) - k) + hojeIso.slice(4));
    const menos = { 1: menosAnos(1), 3: menosAnos(3), 5: menosAnos(5) };
    const preco = M.preco;
    const dtUlt = per.data_balanco;

    const serie = (id, p) => { const v = S[id].v[p === 'TTM' ? ttm : col[p]]; return v == null ? null : v; };
    const desde = {};
    for (const rec of visoes) {
      const r = rec === '1', lpa = r ? 'lpa_recorrente' : 'lpa_calculado';
      const cotLpa = [
        ['Cotação (R$)', (p) => (p === 'TTM' ? preco : M.fim_de_ano[p] == null ? null : M.fim_de_ano[p]), 2, 1],
        ['Lucro por ação (R$)', (p) => serie(lpa, p), 2, 1]];
      // banco e seguradora: as linhas vem do perfil da empresa (exportador); as demais empresas usam a lista abaixo
      const metricas = D.perfil ? cotLpa.concat(D.perfil.desde.map((m) => [m.nome, (p) => serie(r && m.serie_rec ? m.serie_rec : m.serie, p), m.casas, 1])) : cotLpa.concat([
        ['Receita líquida', (p) => serie('dre_receita', p), 0, 1],
        ['Lucro bruto', (p) => serie('dre_bruto', p), 0, 1],
        ['EBIT (reportado)', (p) => serie('dre_ebit', p), 0, 1],
        ['Lucro líquido', (p) => (r ? serie('lucro_recorrente', p) : serie('dre_lucro_c', p)), 0, 1],
        ['Caixa operacional', (p) => serie('dfc_fco', p), 0, 1],
        ['Caixa livre (FCFF)', (p) => serie(r ? 'fcff_sem_nr' : 'fcff', p), 0, 1],
        ['Ações em circulação (mi)', (p) => serie('acoes_circulacao', p), 0, 1],
      ]);
      desde[rec] = {};
      for (const y of T.anosDesde(D)) {
        if (M.fim_de_ano[y] == null) {      // sem cotacao no fim do ano (antes da listagem): nao ha ponto de partida; o grafico fica vazio, com o motivo escrito
          desde[rec][y] = { titulo: 'Sem cotação no fim de ' + y + ': a ação ainda não era negociada', sub: 'Escolha um ano de partida posterior.', linhas: [], cp: 'M0 0', ce: '', zero: '0%', grade: [], anos: [], pontos: [], fp: '', fe: '' };
          continue;
        }
        const linhas = [];
        const varPreco = T.variacao(preco, M.fim_de_ano[y]);
        const varLpa = T.variacao(serie(lpa, 'TTM'), serie(lpa, y));
        const todas = metricas.map(([, f]) => T.variacao(f('TTM'), f(y)));
        const mods = todas.filter((v) => v != null).map(Math.abs).sort((a, b) => a - b);
        const lim = (mods.length > 1 && mods[mods.length - 1] > 2 * mods[mods.length - 2] ? mods[mods.length - 2] * 1.3 : mods[mods.length - 1]) || 1;
        metricas.forEach(([nome, f, casas, k], i) => {
          const v = todas[i], atual = f('TTM');
          linhas.push({
            n: nome, v: atual == null ? '—' : T.br(atual * k, casas), d: T.sinal(v, 0), c: v == null ? MUT : v >= 0 ? BOM : RUIM,
            l: f2(50 + Math.max(-48, Math.min(0, v || 0) / lim * 48)) + '%', w: f2(Math.min(48, Math.abs(v || 0) / lim * 48)) + '%',
            nota: v != null && Math.abs(v) > lim * 1.0001 ? ' · barra cortada' : '',
            p: f2(50 + (varPreco || 0) / lim * 48) + '%', f: nome.startsWith('Cota') || nome.startsWith('Lucro por') ? 700 : 400,
            bc: nome.startsWith('Cota') ? INK : nome.startsWith('Lucro por') ? AZUL : '#8E9AAC',
          });
        });
        const ini = y + '-12-31', iniOrd = T.ord(ini);
        const p0 = M.fim_de_ano[y], e0 = serie(lpa, y);
        const serieP = [[iniOrd, 0.0]].concat(sem.filter((s) => s[0] > iniOrd).map((s) => [s[0], (s[1] / p0 - 1) * 100]));
        const pontos = anos.filter((a) => +a >= +y).map((a) => [a + '-12-31', serie(lpa, a)]).concat([[dtUlt, serie(lpa, 'TTM')]]);
        const serieE = e0 && e0 > 0 ? pontos.filter(([, v]) => v != null).map(([d, v]) => [T.ord(d), (v / e0 - 1) * 100, v, d]) : [];
        const ys = serieP.map((x) => x[1]).concat(serieE.map((x) => x[1]));
        const amp = Math.max(...ys) - Math.min(...ys);
        const passo = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((p) => amp / p <= 5);
        const lo = passo * Math.floor(Math.min(...ys) / passo), hi = passo * (Math.floor(Math.max(...ys) / passo) + 1);
        const x0 = iniOrd, x1 = hoje;
        const X = (o) => (o - x0) / (x1 - x0) * 1000, Y = (v) => 300 - (v - lo) / (hi - lo) * 300;
        const camP = 'M' + serieP.map(([o, v]) => f1(X(o)) + ' ' + f1(Y(v))).join(' L');
        let camE = serieE.length ? 'M' + f1(X(serieE[0][0])) + ' ' + f1(Y(serieE[0][1])) : '';
        for (const [o, v] of serieE.slice(1)) camE += ' H' + f1(X(o)) + ' V' + f1(Y(v));
        if (serieE.length) camE += ' H1000';
        let titulo;
        if (varPreco == null || varLpa == null) titulo = 'Cotação e lucro por ação desde o fim de ' + y;
        else {
          const dif = (1 + varLpa / 100) / (1 + varPreco / 100);
          titulo = dif >= 0.9 && dif <= 1.1 ? 'A cotação e o lucro por ação andaram em ritmo parecido' : dif > 1.1 ? 'O lucro por ação andou à frente da cotação' : 'A cotação andou à frente do lucro por ação';
        }
        const plId = r ? 'pl_rec' : 'pl', agora = M.multiplos[plId].hoje, antes = M.multiplos[plId].anos[anos.indexOf(y)];
        const sub = agora && antes ? 'Hoje o mercado paga R$ ' + T.br(agora, 1) + ' por R$ 1 de lucro anual (P/L); no fim de ' + y + ' pagava R$ ' + T.br(antes, 1) + '.' : '';
        const anoHoje = +hojeIso.slice(0, 4);
        const anosX = [];
        for (let a = +y + 1; a <= anoHoje; a++) { const x = X(T.ord(a + '-01-01')); if (x > 20 && x < 960) anosX.push(a); }
        const pula = anosX.length > 6 ? 2 : 1;
        const grade = [];
        for (let g = lo; g <= hi; g += passo) grade.push({ t: f2(Y(g) / 3) + '%', r: T.sinal(g, 0) });
        desde[rec][y] = {
          titulo, sub, linhas, cp: camP, ce: camE, zero: f2(Y(0) / 3) + '%', grade,
          anos: anosX.filter((_, i) => i % pula === 0).map((a) => ({ l: f2(X(T.ord(a + '-01-01')) / 10) + '%', t: String(a) })),
          pontos: serieE.map(([o, v, x, d]) => ({ l: f2(X(o) / 10) + '%', t: f2(Y(v) / 3) + '%',
            titulo: (+d.slice(0, 4) === per.ano_corrente ? per.rotulo_12m : 'exercício ' + d.slice(0, 4)) + ': lucro por ação R$ ' + T.br(x, 2) + ' (' + T.sinal(v, 0) + ')' })),
          fp: 'cotação R$ ' + T.br(preco, 2) + ' · ' + T.sinal(varPreco, 0), fe: 'lucro/ação R$ ' + T.br(serie(lpa, 'TTM'), 2) + ' · ' + T.sinal(varLpa, 0),
        };
      }
    }
    return { preco, data: T.dmy(hojeIso), hoje, sem, barata, menos, desde };
  };
})(window.Tela);
