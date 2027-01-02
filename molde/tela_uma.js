// A empresa em uma tela: o placar do Resumo (cinco perguntas e a saude das contas) e os pares de graficos das abas
// Resultado, Balanco, Caixa e Dividendos. Tudo sai das series anuais do arquivo de dados; nada aqui e recomendacao.
(function (T) {
  const br = (v, d = 1) => T.br(v, d), esc = (s) => T.esc(s);
  const soma = (a) => a.reduce((x, y) => x + y, 0);
  const DIV = ['bp_x_emprestimos', 'bp_x_emprestimos_lp', 'bp_x_debentures', 'bp_x_debentures_lp', 'bp_x_arrend', 'bp_x_arrend_lp'];
  const CAIXA = ['bp_caixa', 'bp_aplic', 'bp_aplic_lp', 'bp_x_aplic_lp'];

  // leitura das series: anos fechados (10) e os 12 meses
  function ler(D) {
    const anos = D.periodos.anos, n = anos.length, col = T.colunas(D), S = D.series;
    const at = (id, p) => { const s = S[id]; if (!s) return null; const v = s.v[p === 'TTM' ? col['12m'] : col[p]]; return v == null ? null : v; };
    const serie = (id) => anos.map((a) => at(id, a));
    const banco = !!D.perfil && D.perfil.tipo === 'banco';
    return { D, anos, n, at, serie, ult: anos[n - 1], pen: anos[n - 2], rot: anos.map((a) => "'" + a.slice(2)).concat(['12m']),
      com12: (id) => serie(id).concat([at(id, 'TTM')]), tem: (id) => !!S[id] && serie(id).some((v) => v != null),
      banco, fin: !!D.perfil, seg: !!D.perfil && D.perfil.modelo === 'seguradora' };
  }

  // barras de ate duas series lado a lado, com a linha do zero; o titulo de cada barra da o numero
  function barras(L, series, fmt, cls) {
    const rot = L.rot, nums = series.flatMap((s) => s.v).filter((v) => v != null);
    if (!nums.length) return '';
    const mx = Math.max(0, ...nums), mi = Math.min(0, ...nums), amp = (mx - mi) || 1, zero = 100 * mx / amp;
    const col = rot.map((r, i) => '<div class="um-col' + (i === rot.length - 1 ? ' hoje' : '') + '"><div class="um-area">' + series.map((s) => {
      const v = s.v[i];
      if (v == null) return '<span></span>';
      const h = Math.max(1.5, 100 * Math.abs(v) / amp);
      return '<span title="' + esc(s.nome + ' ' + r + ': ' + fmt(v)) + '"><i class="' + s.c + (v < 0 ? ' neg' : '') + '" style="top:' + (v < 0 ? zero : zero - h).toFixed(1) + '%;height:' + h.toFixed(1) + '%"></i></span>';
    }).join('') + '<u style="top:' + zero.toFixed(1) + '%"></u></div><small>' + r + '</small></div>').join('');
    return '<div class="um-barras ' + (cls || '') + '">' + col + '</div>';
  }
  const mini = (L, series, fmt) => barras(L, series, fmt, 'mini');

  // ------------------------------------------------------------ o placar
  const TOM = { bom: '✓', meio: '!', ruim: '✕', sem: '–' };
  function cartao(c) {
    return '<div class="um-c ' + c.tom + '"><div class="um-topo"><h3>' + c.q + '</h3><span class="um-selo"><b aria-hidden="true">' + TOM[c.tom] + '</b>' + esc(c.selo) + '</span></div>'
      + '<p class="um-num"><b>' + c.num + '</b> ' + (c.un || '') + '</p><p class="um-frase">' + c.frase + '</p>' + (c.graf || '')
      + (c.leg ? '<p class="um-leg">' + c.leg + '</p>' : '')
      + '<button type="button" class="um-ir" data-ir="aba|' + c.aba + '">' + c.ir + '</button></div>';
  }

  // a linha desta empresa no ranking: publica nas abertas, do banco para o Pro; e a faixa de dividendo, que e de todos
  T.nota = function (t) {
    const N = window.NOTA;
    if (!N) return { x: null, fechada: false, faixa: null, bolsa: [] };
    const x = [N.linhas.find((l) => l.t === t), window.NOTA_PRO].find((l) => l && l.ok.length === N.criterios.length) || null;
    return { x, fechada: !x && (N.fechadas || []).includes(t), faixa: (N.faixas || {})[t] || null, bolsa: N.bolsa || [] };
  };

  function favor(L) {
    const { x, fechada, bolsa } = T.nota(L.D.empresa.ticker), p = x && x.p, C = window.Chances, pl = (L.D.mercado.multiplos.pl || {}).hoje;
    const base = { q: 'A chance de ganhar com a ação é boa?', aba: 'pre', ir: 'Ver a análise' };
    const fraPl = pl > 0 ? 'O preço equivale a ' + br(pl, 1) + ' anos de lucro.' : pl != null ? 'A empresa deu prejuízo nos 12 meses.' : '';
    if (!p) return Object.assign(base, { tom: 'sem', selo: fechada ? 'Plano Pro' : 'Sem estimativa', num: fechada ? '🔒' : '—', un: fechada ? 'chance de ganhar com a ação' : '', frase: fraPl || 'Falta histórico para estimar.', graf: '' });
    const dif = p[1] - bolsa[1], tom = dif >= 20 ? 'bom' : dif > 0 ? 'meio' : 'ruim';
    const linha = (nome, v) => '<div class="um-l ch"><span>' + nome + '</span><b>' + v + '%</b></div>';
    return Object.assign(base, { tom, selo: tom === 'bom' ? 'Sim' : tom === 'meio' ? 'Um pouco' : 'Não', num: p[1] + '%', un: 'das compras ganharam em 3 anos',
      frase: 'É o que aconteceu com ações de nota parecida. Na média da bolsa, ' + bolsa[1] + '%.', graf: '<div class="um-regua">' + linha('em 1 ano', p[0]) + linha('em 3 anos', p[1]) + '</div>' });
  }

  function lucra(L) {
    const v = L.serie('dre_lucro'), com = v.filter((x) => x != null), pos = com.filter((x) => x > 0).length;
    const v5 = v.slice(-5).filter((x) => x != null), pos5 = v5.filter((x) => x > 0).length, ult = L.at('dre_lucro', L.ult);
    const base = { q: 'Dá lucro todo ano?', aba: 'res', ir: 'Ver o resultado' };
    if (!com.length) return Object.assign(base, { tom: 'sem', selo: 'Sem dado', num: '—', frase: 'Sem lucro anual na base.' });
    const tom = !(ult > 0) || pos5 < v5.length - 1 ? 'ruim' : pos5 === v5.length && pos >= com.length - 1 ? 'bom' : 'meio';
    const roe = L.at('roe', 'TTM');
    return Object.assign(base, { tom, selo: tom === 'bom' ? 'Sim' : tom === 'meio' ? 'Quase sempre' : 'Não', num: pos + ' de ' + com.length, un: 'anos com lucro',
      frase: (ult == null ? '' : 'Em ' + L.ult + (ult >= 0 ? ' ganhou ' + T.grana(ult) : ' perdeu ' + T.grana(-ult)) + '. ') + (roe > 0 && !L.fin ? 'Rende ' + br(roe, 0) + '% ao ano sobre o dinheiro dos donos.' : ''),
      graf: mini(L, [{ nome: 'Lucro', v: L.com12('dre_lucro'), c: 'a' }], T.grana) });
  }

  function caixa(L) {
    const lu = L.serie('dre_lucro').slice(-5), fc = L.serie('dfc_fco').slice(-5);
    const pares = lu.map((v, i) => [v, fc[i]]).filter((p) => p[0] != null && p[1] != null), sl = soma(pares.map((p) => p[0])), sc = soma(pares.map((p) => p[1]));
    const base = { q: 'O lucro vira dinheiro?', aba: 'cx', ir: 'Ver o caixa' };
    if (!pares.length) return Object.assign(base, { tom: 'sem', selo: 'Sem dado', num: '—', frase: 'Sem fluxo de caixa na base.' });
    const r = sl > 0 && sc >= 0 ? sc / sl : null;
    const tom = r == null ? (sc > 0 ? 'meio' : 'ruim') : r >= 1 ? 'bom' : r >= 0.7 ? 'meio' : 'ruim';
    return Object.assign(base, { tom, selo: tom === 'bom' ? 'Sim' : tom === 'meio' ? 'Em parte' : 'Pouco', num: r == null ? T.grana(sc) : br(r, 1) + 'x', un: r == null ? 'de caixa em ' + pares.length + ' anos' : 'o lucro',
      frase: r == null ? 'Em ' + pares.length + ' anos, o ' + (sl > 0 ? 'lucro' : 'prejuízo') + ' somou ' + T.grana(Math.abs(sl)) + ' e o caixa das operações, ' + T.grana(sc) + '.' : 'Em ' + pares.length + ' anos, para cada R$ 1 de lucro entraram R$ ' + br(r, 2) + ' de caixa.',
      graf: mini(L, [{ nome: 'Lucro', v: L.com12('dre_lucro'), c: 'a' }, { nome: 'Caixa das operações', v: L.com12('dfc_fco'), c: 'b' }], T.grana), leg: '<i class="a"></i>lucro <i class="b"></i>caixa' });
  }

  // bancos e seguradoras: o caixa nao se le como nas outras empresas
  function rende(L) {
    const roe = L.at('roe', 'TTM'), base = { q: 'Rende bem para o dono?', aba: 'res', ir: 'Ver o resultado' };
    if (roe == null) return Object.assign(base, { tom: 'sem', selo: 'Sem dado', num: '—', frase: 'Sem a rentabilidade na base.' });
    const tom = roe >= 15 ? 'bom' : roe >= 10 ? 'meio' : 'ruim';
    return Object.assign(base, { tom, selo: tom === 'bom' ? 'Sim' : tom === 'meio' ? 'Razoável' : 'Pouco', num: br(roe, 1) + '%', un: 'ao ano',
      frase: 'De cada R$ 100 dos acionistas, a empresa ganha R$ ' + br(roe, 0) + ' por ano.', graf: mini(L, [{ nome: 'ROE', v: L.com12('roe'), c: 'a' }], (x) => br(x, 1) + '%') });
  }

  function deve(L) {
    const base = { q: 'Deve muito?', aba: 'bal', ir: 'Ver o balanço' };
    if (L.banco) {
      const v = L.at('basileia', 'TTM');
      if (v == null) return Object.assign(base, { q: 'Tem folga de capital?', tom: 'sem', selo: 'Sem dado', num: '—', frase: 'Sem o índice de Basileia na base.' });
      const tom = v >= 14 ? 'bom' : v >= 11.5 ? 'meio' : 'ruim';
      return Object.assign(base, { q: 'Tem folga de capital?', tom, selo: tom === 'bom' ? 'Folgado' : tom === 'meio' ? 'Adequado' : 'Apertado', num: br(v, 1) + '%', un: 'Basileia',
        frase: 'É o capital do banco sobre os riscos que assume. O mínimo fica perto de 10,5%.', graf: mini(L, [{ nome: 'Basileia', v: L.com12('basileia'), c: 'a' }], (x) => br(x, 1) + '%') });
    }
    const hoje = (ids) => soma(ids.map((id) => L.at(id, 'TTM') || 0)), existe = DIV.some((id) => L.at(id, 'TTM') != null);
    const divida = hoje(DIV), liquida = divida - hoje(CAIXA);
    if (L.fin) {
      if (!(divida > 0)) return Object.assign(base, { tom: 'bom', selo: 'Não', num: 'R$ 0', un: '', frase: 'Não há empréstimos nem debêntures no balanço.' });
      const c = hoje(['bp_caixa', 'bp_aplic']), tom = liquida <= 0 ? 'bom' : 'meio';
      return Object.assign(base, { tom, selo: tom === 'bom' ? 'Não' : 'Atenção', num: T.grana(divida), un: 'de dívida', frase: 'O caixa e as aplicações somam ' + T.grana(c) + '.' });
    }
    if (!existe) return Object.assign(base, { tom: 'sem', selo: 'Sem dado', num: '—', frase: 'O balanço não separa a dívida.' });
    const v = L.at('dl_arrend_ebitda', 'TTM');
    const graf = mini(L, [{ nome: 'Dívida líquida ÷ EBITDA', v: L.com12('dl_arrend_ebitda'), c: 'a' }], (x) => br(x, 1) + 'x');
    if (liquida <= 0) return Object.assign(base, { tom: 'bom', selo: 'Não', num: 'Sobra caixa', frase: 'O caixa é maior que toda a dívida.', graf });
    if (v == null || v < 0) return Object.assign(base, { tom: 'ruim', selo: 'Sim', num: T.grana(liquida), un: 'de dívida líquida', frase: 'Há dívida e o negócio não gerou caixa positivo nos 12 meses.', graf });
    const tom = v <= 2 ? 'bom' : v <= 3 ? 'meio' : 'ruim';
    return Object.assign(base, { tom, selo: tom === 'bom' ? 'Não' : tom === 'meio' ? 'Atenção' : 'Sim', num: br(v, 1), un: v >= 2 ? 'anos para quitar' : 'ano para quitar',
      frase: 'A dívida líquida de ' + T.grana(liquida) + ' equivale a ' + br(v, 1) + (v >= 2 ? ' anos' : ' ano') + ' do que o negócio gera.', graf });
  }

  function paga(L) {
    const M = L.D.mercado, dy = M.multiplos.dy, hoje = dy ? dy.hoje : null, base = { q: 'Paga dividendo?', aba: 'div', ir: 'Ver os dividendos' };
    if (hoje == null) return Object.assign(base, { tom: 'sem', selo: 'Sem dado', num: '—', frase: 'Sem proventos registrados.' });
    const anos5 = (dy.anos || []).slice(-5).filter((v) => v != null), pagou = anos5.filter((v) => v > 0).length;
    const tom = hoje >= 6 && pagou === anos5.length ? 'bom' : hoje >= 2 ? 'meio' : 'ruim';
    const po = L.at('payout', L.ult), fx = T.nota(L.D.empresa.ticker).faixa;
    return Object.assign(base, { tom, selo: tom === 'bom' ? 'Paga bem' : tom === 'meio' ? 'Um pouco' : 'Quase nada', num: br(hoje, 1) + '%', un: 'em 12 meses',
      frase: 'Quem tem R$ 100 em ações recebeu R$ ' + br(hoje, 2) + ' em um ano.' + (fx ? ' Nos próximos 12 meses, o provável é de ' + window.Chances.faixaTxt(fx) + '.' : po > 0 ? ' Em ' + L.ult + ' distribuiu ' + br(po, 0) + '% do lucro.' : ''),
      graf: mini(L, [{ nome: 'Dividend yield', v: (dy.anos || []).slice(-L.n).concat([hoje]), c: 'c' }], (x) => br(x, 1) + '%') });
  }

  // Saude das contas: os nove sinais de Piotroski (2000), do ultimo ano fechado contra o anterior. Nao se aplica a bancos e seguradoras.
  function saude(L) {
    if (L.fin) return '';
    const a = L.anos, n = L.n, A = a[n - 1], B = a[n - 2], C = a[n - 3];
    const g = (id, p) => L.at(id, p), div = (x, y) => (x == null || !y ? null : x / y);
    const roa = (p, ant) => div(g('dre_lucro', p), g('bp_ativo', ant));
    const medio = (p, ant) => { const x = g('bp_ativo', p), y = g('bp_ativo', ant); return x == null || y == null ? null : (x + y) / 2; };
    const alav = (p, ant) => div(g('divida_lp', p), medio(p, ant));
    const liq = (p) => div(g('bp_ac', p), g('bp_pc', p));
    const mb = (p) => div(g('dre_bruto', p), g('dre_receita', p));
    const giro = (p, ant) => div(g('dre_receita', p), g('bp_ativo', ant));
    // acoes na base de hoje: desdobramento e bonificacao nao sao acao nova
    const acoes = (p) => {
      const v = g('acoes_circulacao', p);
      if (v == null) return null;
      return (L.D.ajustes_acoes || []).reduce((q, [ate, f]) => (p + '-12-31' <= ate ? q * f : q), v);
    };
    const cmp = (x, y, f) => (x == null || y == null ? null : f(x, y));
    const L9 = [
      ['Deu lucro', cmp(g('dre_lucro', A), 0, (x) => x > 0)],
      ['Gerou caixa', cmp(g('dfc_fco', A), 0, (x) => x > 0)],
      ['Lucro sobre o ativo subiu', cmp(roa(A, B), roa(B, C), (x, y) => x > y)],
      ['Caixa maior que o lucro', cmp(g('dfc_fco', A), g('dre_lucro', A), (x, y) => x > y)],
      ['Dívida longa caiu', cmp(alav(A, B), alav(B, C), (x, y) => x < y || x === 0)],
      ['Mais folga no curto prazo', cmp(liq(A), liq(B), (x, y) => x > y)],
      ['Sem ações novas', L.D.ajustes_acoes ? cmp(acoes(A), acoes(B), (x, y) => x <= y * 1.01) : null],
      ['Margem bruta subiu', cmp(mb(A), mb(B), (x, y) => x > y)],
      ['Vende mais por real de ativo', cmp(giro(A, B), giro(B, C), (x, y) => x > y)],
    ];
    const com = L9.filter((x) => x[1] != null), sim = com.filter((x) => x[1]).length;
    if (com.length < 7) return '';
    const tom = sim / com.length >= 7 / 9 ? 'bom' : sim / com.length >= 4 / 9 ? 'meio' : 'ruim';
    return '<div class="um-saude ' + tom + '"><div class="um-topo"><h3>Saúde das contas em ' + A + '</h3><span class="um-selo"><b aria-hidden="true">' + TOM[tom] + '</b>' + sim + ' de ' + com.length + ' sinais</span></div>'
      + '<ul>' + L9.map(([nome, ok]) => '<li class="' + (ok == null ? 'sem' : ok ? 'sim' : 'nao') + '"><b aria-label="' + (ok == null ? 'sem dado' : ok ? 'sim' : 'não') + '">' + (ok == null ? '–' : ok ? '✓' : '✕') + '</b>' + nome + '</li>').join('') + '</ul>'
      + T.saiba('De onde vem este teste', 'São os nove sinais de Joseph Piotroski (2000), cada um comparando ' + A + ' com ' + B + '. Nos Estados Unidos, empresas baratas com mais sinais renderam mais que as com menos; no Brasil os estudos são favoráveis, mas não unânimes. Não vale para bancos e seguradoras.') + '</div>';
  }

  T.placar = function (D) {
    const L = ler(D);
    const cartoes = [favor(L), lucra(L), L.fin ? rende(L) : caixa(L), deve(L), paga(L)];
    return '<div class="um-grade">' + cartoes.map(cartao).join('') + saude(L) + '</div>';
  };

  // ------------------------------------------------------------ pares de graficos das abas
  const pct = (v) => br(v, 1) + '%';
  function quadro(L, titulo, series, fmt, veredito, tom) {
    const vivas = series.filter((s) => s.v.some((v) => v != null));
    if (vivas.length < series.length) return '';
    const u = L.rot.length - 1;
    return '<div class="pg-card um-par"><h3>' + titulo + '</h3><div class="um-leg">' + series.map((s) => '<span><i class="' + s.c + '"></i>' + s.nome + ' <b>' + (s.v[u] == null ? '—' : fmt(s.v[u])) + '</b></span>').join('') + '<small>12 meses</small></div>'
      + barras(L, series, fmt) + (veredito ? '<p class="um-ver ' + (tom || '') + '">' + veredito + '</p>' : '') + '</div>';
  }
  const S = (L, id, nome, c, f) => ({ nome, c, v: f ? L.com12(id).map((v) => (v == null ? null : f(v))) : L.com12(id) });
  // o antes e o depois de duas series em 5 anos, em uma frase; a cor diz se a segunda acompanhou a primeira
  function juntos(L, a, nomeA, b, nomeB) {
    const ini = L.anos[L.n - 6], a0 = L.at(a, ini), a1 = L.at(a, L.ult), b0 = L.at(b, ini), b1 = L.at(b, L.ult);
    if (a0 == null || a1 == null || b0 == null || b1 == null) return { t: 'O bom é as duas cores subirem juntas.', tom: '' };
    const tom = b1 <= 0 || b1 < b0 ? 'ruim' : a0 > 0 && b0 > 0 && b1 / b0 >= 0.97 * a1 / a0 ? 'bom' : b0 <= 0 ? 'bom' : 'meio';
    return { t: 'De ' + ini + ' a ' + L.ult + ', ' + nomeA + ' foi de ' + T.grana(a0) + ' para ' + T.grana(a1) + ', e ' + nomeB + ', de ' + T.grana(b0) + ' para ' + T.grana(b1) + '.', tom };
  }

  // tres pares que olham para a qualidade do crescimento
  function fiado(L) {
    const base = L.anos.findIndex((a) => L.at('dre_receita', a) > 0 && L.at('bp_receber', a) > 0 && L.at('bp_estoques', a) > 0);
    if (base < 0 || base > L.n - 6) return '';
    const ind = (id) => { const v = L.com12(id), z = v[base]; return v.map((x, i) => (x == null || i < base ? null : 100 * x / z)); };
    const rec = ind('dre_receita'), cr = ind('bp_receber'), est = ind('bp_estoques');
    // em 5 anos: quem subiu mais que a receita (com folga de 15%)
    const sobe = (v) => (v[L.n - 1] == null || !v[L.n - 6] ? null : v[L.n - 1] / v[L.n - 6]);
    const r = sobe(rec), frente = [['o que falta receber dos clientes', sobe(cr)], ['o estoque', sobe(est)]].filter((x) => r != null && x[1] != null && x[1] > r * 1.15).map((x) => x[0]);
    const n = (v) => br(v, 0);
    return quadro(L, 'Está vendendo fiado ou encalhando?', [{ nome: 'Receita', c: 'b', v: rec }, { nome: 'A receber', c: 'c', v: cr }, { nome: 'Estoques', c: 'a', v: est }], n,
      r == null ? '' : (frente.length ? 'Atenção: em 5 anos ' + frente.join(' e ') + ' cresceu mais que a receita.' : 'Em 5 anos, o que falta receber e o estoque acompanharam as vendas.') + ' (' + L.anos[base] + ' = 100)',
      r == null ? '' : frente.length ? 'meio' : 'bom');
  }
  function produz(L) {
    const br_ = L.com12('dre_bruto'), at = L.com12('bp_ativo'), v = br_.map((x, i) => (x == null || !(at[i] > 0) ? null : 100 * x / at[i]));
    const agora = v[L.n - 1], antes = v[L.n - 6];
    if (agora == null) return '';
    return quadro(L, 'Quanto os bens da empresa produzem?', [{ nome: 'Lucro bruto a cada R$ 100 de ativo', c: 'a', v }], (x) => 'R$ ' + br(x, 0),
      'Em ' + L.ult + ', cada R$ 100 em fábricas, lojas, caixa e outros bens deram R$ ' + br(agora, 0) + ' de lucro bruto' + (antes == null ? '.' : '; cinco anos antes, R$ ' + br(antes, 0) + '.'),
      antes == null ? '' : agora >= antes * 0.97 ? 'bom' : 'meio');
  }
  function fatia(L) {
    if (!L.D.ajustes_acoes) return '';
    const aj = (v, p) => (v == null ? null : p === 'TTM' ? v : (L.D.ajustes_acoes || []).reduce((q, [ate, f]) => (p + '-12-31' <= ate ? q * f : q), v));
    const v = L.anos.map((a) => aj(L.at('acoes_circulacao', a), a)).concat([aj(L.at('acoes_circulacao', 'TTM'), 'TTM')]);
    const agora = v[L.n - 1], antes = v[L.n - 6];
    if (agora == null || !antes) return '';
    // salto de um ano para o outro grande demais costuma ser desdobramento sem registro: sem veredito
    const salto = v.slice(L.n - 6, L.n).some((x, i, l) => i && x != null && l[i - 1] && (x / l[i - 1] > 1.8 || x / l[i - 1] < 0.55));
    const m = agora / antes - 1;
    const frase = salto ? 'A quantidade de ações mudou muito de um ano para outro; pode ser desdobramento. Vale olhar os avisos da empresa.'
      : m > 0.02 ? 'Sim: há ' + br(100 * m, 0) + '% mais ações que cinco anos antes, e cada uma vale um pedaço menor.'
      : m < -0.02 ? 'Não: há ' + br(-100 * m, 0) + '% menos ações que cinco anos antes, e a sua fatia aumentou.' : 'Não: a quantidade de ações quase não mudou em cinco anos.';
    const qtd = (x) => (x >= 1000 ? br(x / 1000, 2) + ' bi' : br(x, 0) + ' mi');   // o dado vem em milhoes
    return quadro(L, 'Sua fatia está encolhendo?', [{ nome: 'Ações em circulação', c: 'd', v }], qtd, frase, salto ? '' : m > 0.02 ? 'meio' : 'bom');
  }

  const PARES = {
    res: (L) => {
      const out = [];
      if (L.banco) {
        const j = juntos(L, 'dre_res_interm', 'o ganho com crédito e tesouraria', 'dre_lucro', 'o lucro');
        out.push(quadro(L, 'O que o banco ganha vira lucro?', [S(L, 'dre_res_interm', 'Resultado da intermediação', 'b'), S(L, 'dre_lucro', 'Lucro', 'a')], T.grana, j.t, j.tom));
      } else if (!L.fin) {
        const j = juntos(L, 'dre_receita', 'a receita', 'dre_lucro', 'o lucro');
        out.push(quadro(L, 'Vende mais e lucra mais?', [S(L, 'dre_receita', 'Receita', 'b'), S(L, 'dre_lucro', 'Lucro', 'a')], T.grana, j.t, j.tom));
        if (L.tem('dre_bruto') && L.tem('dre_vendas') && L.tem('dre_ga')) {
          const v = L.com12('dre_vendas'), ga = L.com12('dre_ga'), br_ = L.com12('dre_bruto');
          const s = br_.map((b, i) => (b > 0 && v[i] != null && ga[i] != null ? 100 * Math.abs(v[i] + ga[i]) / b : null));
          const agora = s[L.n - 1], antes = s[L.n - 6];
          const frase = agora == null ? '' : 'Em ' + L.ult + ', vender e administrar consumiu ' + pct(agora) + ' do lucro bruto' + (antes == null ? '.' : '; cinco anos antes, ' + pct(antes) + '.') + ' Quanto menor, mais enxuta.';
          out.push(quadro(L, 'Quanto as despesas comem do lucro bruto?', [{ nome: 'Despesas de vendas e administrativas', c: 'c', v: s }], pct, frase, antes == null || agora == null ? '' : agora <= antes ? 'bom' : 'meio'));
        }
      }
      return out;
    },
    bal: (L) => {
      const out = [];
      if (!L.fin) {
        const giro = (p) => { const r = L.at('dre_receita', p), a = L.at('bp_ativo', p); return r != null && a > 0 ? r / a : null; };
        const g = giro(L.ult), g0 = giro(L.anos[L.n - 6]);
        out.push(quadro(L, 'O que ela tem vende bem?', [S(L, 'bp_ativo', 'Ativo', 'b'), S(L, 'dre_receita', 'Receita', 'a')], T.grana,
          g == null ? '' : 'Cada R$ 1 de ativo gerou R$ ' + br(g, 2) + ' de vendas em ' + L.ult + (g0 == null ? '.' : '; cinco anos antes, R$ ' + br(g0, 2) + '.'), g0 == null || g == null ? '' : g >= g0 ? 'bom' : 'meio'));
        const ebitda = L.com12('ebitda'), dl = L.com12('divida_liquida_com_arrend');
        const v = L.at('dl_arrend_ebitda', 'TTM');
        out.push(quadro(L, 'A dívida cabe no que o negócio gera?', [{ nome: 'Dívida líquida', c: 'd', v: dl }, { nome: 'Geração do negócio (EBITDA)', c: 'a', v: ebitda }], T.grana,
          L.at('divida_liquida_com_arrend', 'TTM') <= 0 ? 'O caixa é maior que a dívida.' : v == null || v < 0 ? '' : 'A dívida líquida equivale a ' + br(v, 1) + (v >= 2 ? ' anos' : ' ano') + ' do que o negócio gera.',
          v == null || v < 0 ? '' : v <= 2 ? 'bom' : v <= 3 ? 'meio' : 'ruim'));
      } else {
        const j = juntos(L, 'bp_ativo', 'o ativo', 'bp_pl', 'o patrimônio');
        out.push(quadro(L, 'Cresce com dinheiro próprio?', [S(L, 'bp_ativo', 'Ativo', 'b'), S(L, 'bp_pl', 'Patrimônio', 'a')], T.grana, j.t, j.tom));
      }
      if (!L.fin) { out.push(fiado(L)); out.push(produz(L)); }
      out.push(fatia(L));
      const roe = L.at('roe', 'TTM');
      out.push(quadro(L, 'O dinheiro dos donos rende?', [S(L, 'bp_pl', 'Patrimônio', 'b'), S(L, 'dre_lucro', 'Lucro', 'a')], T.grana,
        roe == null ? '' : 'Hoje rende ' + pct(roe) + ' ao ano (ROE: lucro dividido pelo patrimônio).', roe == null ? '' : roe >= 15 ? 'bom' : roe >= 10 ? 'meio' : 'ruim'));
      return out;
    },
    cx: (L) => {
      if (L.fin) return [];
      const out = [];
      const c = caixa(L);
      out.push(quadro(L, 'O lucro vira dinheiro?', [S(L, 'dre_lucro', 'Lucro', 'a'), S(L, 'dfc_fco', 'Caixa das operações', 'b')], T.grana,
        c.frase + ' Caixa bem abaixo do lucro por vários anos pede atenção.', c.tom));
      if (L.tem('dfc_capex') && L.tem('dfc_div')) {
        const fco = L.com12('dfc_fco'), capex = L.com12('dfc_capex'), dv = L.com12('dfc_div');
        const livre = fco.map((v, i) => (v == null || capex[i] == null ? null : v - Math.abs(capex[i]))), pago = dv.map((v) => (v == null ? null : Math.abs(v)));
        const k = livre.slice(0, L.n).slice(-5).map((v, i) => [v, pago.slice(0, L.n).slice(-5)[i]]).filter((p) => p[0] != null && p[1] != null);
        const sl = soma(k.map((p) => p[0])), sp = soma(k.map((p) => p[1])), cabe = sp <= sl;
        out.push(quadro(L, 'O dividendo cabe no que sobra?', [{ nome: 'Caixa livre', c: 'b', v: livre }, { nome: 'Dividendos pagos', c: 'c', v: pago }], T.grana,
          !k.length ? '' : 'Em ' + k.length + ' anos sobraram ' + T.grana(sl) + ' depois dos investimentos e foram pagos ' + T.grana(sp) + ' em dividendos: ' + (cabe ? 'couberam no caixa.' : 'mais do que sobrou.'), cabe ? 'bom' : 'meio'));
      }
      return out;
    },
    div: (L) => {
      if (!L.tem('dfc_div')) return [];
      const pago = L.com12('dfc_div').map((v) => (v == null ? null : Math.abs(v)));
      const po = L.at('payout', L.ult);
      return [quadro(L, 'Quanto do lucro vai para os donos?', [S(L, 'dre_lucro', 'Lucro', 'a'), { nome: 'Dividendos pagos', c: 'c', v: pago }], T.grana,
        po == null ? '' : 'Os dividendos referentes a ' + L.ult + ' foram ' + br(po, 0) + '% do lucro.' + (po > 100 ? ' Pagar mais que o lucro não se sustenta por muito tempo.' : ''), po == null ? '' : po > 100 ? 'meio' : '')];
    },
  };

  T.pares = function (D, aba) {
    const L = ler(D), q = PARES[aba] ? PARES[aba](L).filter(Boolean) : [];
    return q.length ? '<div class="um-pares">' + q.join('') + '</div>' : '';
  };
})(window.Tela);
