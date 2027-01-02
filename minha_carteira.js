// Minha carteira, no modelo do gestor de carteira: Resumo, Carteira, Rentabilidade, Proventos, Aporte, Metas, Câmbio e IR.
// De onde vêm os dados (loja): 'aparelho' = sem login, só neste navegador; 'conta' = tabelas carteira_itens (digitados sem data) e carteira_dados (extrato da B3, metas e, em extras.ops, compras e vendas digitadas com data),
// que o banco só mostra à própria pessoa (RLS). As contas (carteira_contas.js) rodam aqui no aparelho; os preços são iguais para todos.
(async function () {
  const alvo = document.getElementById('minha-carteira'), Conta = window.Conta, K = window.Contas, I = window.ContasIR, X2 = window.ContasOps, esc = Conta.esc;
  const P = window.PRECOS, N = window.NOTA, INDICE = window.INDICE || [];
  const APARELHO = 'pi.carteira', ANTIGA = 'carteira', ESCONDER = 'pi.esconder_valores';
  window.addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });      // voltar depois de sair não mostra a tela antiga

  const le = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const grava = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const PAPEL = {}, CLASSES = {}; P.linhas.forEach((l) => { PAPEL[l[0]] = { codigo: l[0], classe: l[1], nome: l[2], preco: l[3], dia: l[5] || P.data }; CLASSES[l[0]] = l[1]; });
  const DO_SITE = {}, RAIZ = {}; INDICE.forEach((e) => { DO_SITE[e.ticker] = e; RAIZ[e.ticker.slice(0, 4)] = e; });
  const NA_BOLSA = ['acao', 'fii', 'etf', 'bdr'];
  const COR = { exterior: '#3b7dd8', acao: '#e8772e', renda_fixa: '#0f9f8c', etf: '#c98a00', fii: '#2f8a3a', bdr: '#7258d6', outro: '#d94a4a', caixa: '#8a93a3' };
  // a empresa pode estar no site por outro papel dela (BBDC3 abre BBDC4)
  const empresa = (codigo, classe) => (classe === 'acao' && codigo ? DO_SITE[codigo] || RAIZ[codigo.slice(0, 4)] : null) || null;
  const nomeDe = (codigo, classe) => { const e = empresa(codigo, classe); return e ? e.nome : (PAPEL[codigo] || {}).nome || codigo; };

  /* ---------- onde fica guardado ---------- */
  const novoId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const aparelho = () => { const g = le(APARELHO); return g && g.v === 1 && Array.isArray(g.itens) ? g : { v: 1, itens: [] }; };
  const noAparelho = {
    tipo: 'aparelho', listar: async () => aparelho().itens, dados: async () => ({ b3: null, metas: aparelho().metas || {}, extras: aparelho().extras || {} }),
    salvar: async (i) => {
      const g = aparelho(), item = Object.assign({}, i, { id: i.id || novoId(), atualizado_em: new Date().toISOString() });
      if (!grava(APARELHO, Object.assign(g, { itens: g.itens.filter((x) => x.id !== item.id).concat(item) }))) throw new Error('Este navegador não deixa guardar dados. Entre na sua conta para salvar.');
    },
    remover: async (id) => { const g = aparelho(); grava(APARELHO, Object.assign(g, { itens: g.itens.filter((x) => x.id !== id) })); },
    salvarDados: async (m) => { const g = Object.assign(aparelho(), m); if (!grava(APARELHO, g)) throw new Error('Este navegador não deixa guardar dados. Entre na sua conta para salvar.'); return { b3: null, metas: g.metas || {}, extras: g.extras || {} }; },
  };
  const naConta = Object.assign({ tipo: 'conta' }, Conta.carteira);

  /* ---------- carrega ---------- */
  const est = await Conta.pronto, loja = est.logado ? naConta : noAparelho;
  let itens = [], D = { b3: null, metas: {}, extras: {} }, M = null, V = null, exemplo = null, esconde = le(ESCONDER) === 1;
  const falha = (e) => {
    alvo.innerHTML = '<h1>Minha carteira</h1><p class="muted">' + esc(e instanceof TypeError ? 'Não consegui buscar a sua carteira agora. Confira a internet.' : e.message) + '</p><p><button type="button">Tentar de novo</button></p>';
    alvo.querySelector('button').onclick = () => location.reload();
  };
  const pedidos = {};                                  // dados grandes, buscados só quando a tela precisa deles
  const arquivo = (nome, pronto) => (pedidos[nome] = pedidos[nome] || new Promise((ok, ruim) => {
    const s = document.createElement('script'); s.src = 'dados/' + nome + (alvo.dataset.v ? '?v=' + alvo.dataset.v : '');
    s.onload = () => { pronto(); ok(); }; s.onerror = () => { delete pedidos[nome]; s.remove(); ruim(new TypeError('rede')); };
    document.head.appendChild(s);
  }));
  const mercado = () => arquivo('_mercado.js', () => K.usarTrocas(window.MERCADO.trocas));
  const eventos = () => arquivo('_eventos.js', () => {}), opsDe = (d) => ((d.extras || {}).ops || []).filter(X2.boa);      // compras e vendas com data
  let taxas = null;                                    // PTAX de cada dia: [{date, buy, sell}]
  const dolar = () => arquivo('_dolar.js', () => { const X = window.DOLAR; let t = Date.parse(X.ini); taxas = X.v.map((v, i) => { if (i) t += X.d[i - 1] * 864e5; return { date: new Date(t).toISOString().slice(0, 10), buy: X.c[i], sell: v }; }); });
  async function busca() {
    const [L, d] = await Promise.all([loja.listar(), loja.dados()]);
    if (d && (d.b3 || opsDe(d).length)) await Promise.all([mercado(), opsDe(d).length && eventos()]);
    itens = L; D = Object.assign({ b3: null, metas: {}, extras: {} }, d);
  }
  if (est.semRede) { falha(new TypeError('rede')); return; }
  try { await busca(); if (est.pro) M = await Conta.indiceValuation().catch(() => null); } catch (e) { falha(e); return; }
  const NOTAS = {}; (N.linhas || []).forEach((l) => { NOTAS[l.t] = l; });
  if (M) Object.keys(M).forEach((t) => { if (M[t].nota) NOTAS[t] = M[t].nota; });
  const completo = !!M || !(N.fechadas || []).length;
  const MES = M && M._carteira && M._carteira.carteira.revisoes[0], doMes = new Map(MES ? MES.empresas.map((e) => [e.t, e]) : []);

  /* ---------- números ---------- */
  const br = (n, d) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rs = (v, d) => (v == null ? '—' : esconde ? 'R$\u00a0•••' : (v < 0 && +Math.abs(v).toFixed(d == null ? 2 : d) ? '−' : '') + 'R$\u00a0' + br(Math.abs(v), d == null ? 2 : d));
  const us = (v) => (esconde ? 'US$\u00a0•••' : (v < 0 ? '−' : '') + 'US$\u00a0' + br(Math.abs(v), 2)), cambio = (v) => (v == null ? '—' : 'R$\u00a0' + br(v, 4));
  const grana = (v) => rs(v, 0);
  const curto = (v) => { if (esconde) return '•••'; const a = Math.abs(v), f = (x, u) => 'R$\u00a0' + x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + u; return (v < 0 ? '−' : '') + (a >= 1e6 ? f(a / 1e6, '\u00a0mi') : a >= 1e3 ? f(a / 1e3, '\u00a0mil') : f(a, '')); };
  const pct = (v, d) => (v == null || !isFinite(v) ? '—' : (v < 0 ? '−' : '') + br(Math.abs(v) * 100, d == null ? 1 : d) + '%');
  const delta = (v) => (v == null || !isFinite(v) ? '—' : '<span class="delta ' + (v < 0 ? 'loss' : 'gain') + '">' + (v < 0 ? '▼' : '▲') + ' ' + pct(Math.abs(v)) + '</span>');
  const dmy = (s) => s.slice(0, 10).split('-').reverse().join('/');
  const soma = (L, f) => L.reduce((s, x) => s + (f(x) || 0), 0);
  const plural = (n, um, mais) => n + ' ' + (n === 1 ? um : mais);
  const numero = K.parseAmount;                       // "1.500" é mil e quinhentos; "12,50" e "12.5" são doze e meio
  const escreve = (v) => (v == null ? '' : v.toLocaleString('pt-BR', { maximumFractionDigits: 8, useGrouping: false }));
  const qtd = (v) => (esconde ? '•••' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }));

  /* ---------- monta a carteira: extrato da B3 + digitados ---------- */
  const serie = (s, meses) => { const [i, v] = s.split('|'); return v.split(',').map((x, k) => [meses[+i + k], x]).filter((x) => x[1]); };
  function doExtrato(b3) {
    const X = K.abrir(b3), MC = window.MERCADO, tem = b3.tem || {}, hoje = [P.data, X.snapshotDate || ''].sort().at(-1), porAtivo = new Map();
    X.transactions.forEach((t) => { if (!porAtivo.has(t.asset_id)) porAtivo.set(t.asset_id, []); porAtivo.get(t.asset_id).push(t); });
    const precoDe = (t, da) => (PAPEL[t] ? PAPEL[t].preco : MC.tesouro_hoje[t] ? MC.tesouro_hoje[t][1] : da);
    // sem a Posição, a quantidade sai das compras e vendas
    const foto = X.snapshotDate ? X.snapshot : X.assets.map((a) => ({ asset_id: a.id, quantity: K.replay(porAtivo.get(a.id) || [], hoje).quantity, price: null })).filter((s) => s.quantity > 0.011);
    const c = K.buildPortfolio(X.assets, X.transactions, foto.map((s) => Object.assign({}, s, { price: precoDe(s.asset_id, s.price) })), X.snapshotDate || hoje);
    const r = { hoje, data: X.snapshotDate, transactions: X.transactions, assets: X.assets, total: c.total, statuses: c.statuses, positions: c.positions, tem, ir: X.ir, historico: null };
    r.falta = [!X.snapshotDate && 'Posição', !tem.neg && 'Negociação', !tem.mov && 'Movimentação'].filter(Boolean);
    if (!X.transactions.length) return r;
    const ini = X.transactions.reduce((m, t) => (t.settleDate < m ? t.settleDate : m), hoje), ends = K.monthEnds(ini, hoje), fim = new Map(ends.map((e) => [e.slice(0, 7), e])), agora = ends.at(-1), precos = [];
    X.assets.forEach((a) => { const s = MC.papeis[a.ticker] || MC.tesouro[a.ticker]; if (s) serie(s, MC.meses).forEach(([m, v]) => { if (fim.has(m) && fim.get(m) !== agora) precos.push({ asset_id: a.id, date: fim.get(m), close: +v }); }); });
    c.positions.forEach((p) => { if (p.price != null) precos.push({ asset_id: p.ticker, date: agora, close: p.price }); });
    const h = K.brazilHistory(X.assets, X.transactions, precos, ends), diverge = new Set(c.statuses.filter((s) => s.status === 'diverge').map((s) => s.ticker));
    r.custos = h.costs; r.diverge = diverge;
    // só há evolução e rentabilidade quando os arquivos explicam quase toda a carteira
    // renda fixa sem nenhuma compra nos arquivos fica fora da evolução e do ganho: o valor inteiro pareceria lucro
    const semHistoria = soma(c.positions, (p) => (porAtivo.has(p.ticker) ? 0 : p.value)), base = c.total - soma(c.positions, (p) => (p.class === 'renda_fixa' && !porAtivo.has(p.ticker) ? p.value : 0));
    const explicado = base > 0 ? soma(c.positions, (p) => (diverge.has(p.ticker) ? 0 : p.value)) / base : 1;
    r.curto = !r.falta.length && explicado < 0.95;
    if (r.falta.length || r.curto) return r;
    r.historico = h.points; r.ends = ends; r.opening = h.opening;
    r.ganho = K.totalResult({ transactions: X.transactions, value: c.total - semHistoria, applied: h.points.at(-1).applied, opening: h.opening, exterior: null });
    r.rent = K.timeWeighted(ends.map((end, i) => ({ end, value: h.points[i].value })), X.transactions.map((t) => ({ date: t.settleDate, amount: -t.cashAmount })), hoje);
    r.valor = c.total - semHistoria;
    return r;
  }
  // compras e vendas digitadas: um resultado por papel. O que a B3 já traz vale mais que o digitado
  function doDigitado(ops, soltos, b3) {
    const hoje = hojeReal(), E = window.EVENTOS, R = new Map(), na = new Set(b3 ? b3.positions.map((p) => p.ticker) : []), teve = new Set(b3 ? b3.transactions.map((t) => t.asset_id) : []), ate = b3 && (b3.data || b3.hoje);
    const raiz = (t, classe) => E.ajustes[t] || (classe === 'acao' && RAIZ[t.slice(0, 4)] && E.ajustes[RAIZ[t.slice(0, 4)].ticker]) || null;
    [...new Set(ops.map((o) => o[1]))].forEach((t) => {
      const meus = ops.filter((o) => o[1] === t && !(teve.has(t) && o[4] <= ate)); if (na.has(t) || !meus.length) return;
      const i = soltos.find((x) => x.codigo === t), classe = meus[0][2], site = raiz(t, classe);
      const r = X2.papel(t, meus, i ? { q: i.quantidade, pm: i.preco_medio, em: (i.atualizado_em || hoje).slice(0, 10) } : null, site, E.proventos[t], hoje), p = PAPEL[t], pulo = X2.pulo(meus, E.saltos[t]);
      R.set(t, Object.assign(r, { classe, ops: meus, base: i || null, pulo, preco: p ? p.preco : null, semRenda: !E.proventos[t] && classe !== 'etf' && r.tx.some((x) => x.type === 'compra') }));
    });
    return R;
  }
  // junta o histórico da B3 (quando completo) ao do que foi digitado com data
  function historia(b3, feitos) {
    const M = [...feitos.values()].filter((r) => r.tx.length); if (!M.length) return b3 && b3.historico ? b3 : null;
    if (b3 && !b3.historico) return null;
    const MC = window.MERCADO, hoje = [P.data, b3 ? b3.hoje : ''].sort().at(-1), tx = (b3 ? b3.transactions : []).concat(...M.map((r) => r.tx)), ja = new Set((b3 ? b3.assets : []).map((a) => a.id)), assets = (b3 ? b3.assets : []).concat(M.filter((r) => !ja.has(r.t)).map((r) => ({ id: r.t, ticker: r.t, name: nomeDe(r.t, r.classe), class: { acao: 'acao_br', fii: 'fii', etf: 'etf_br', bdr: 'bdr' }[r.classe] })));
    const fimDia = [hoje, tx.reduce((m, t) => (t.settleDate > m ? t.settleDate : m), '')].sort().at(-1), ends = K.monthEnds(tx.reduce((m, t) => (t.settleDate < m ? t.settleDate : m), hoje), fimDia), fim = new Map(ends.map((e) => [e.slice(0, 7), e])), agora = ends.at(-1), precos = [];
    assets.forEach((a) => { const s = MC.papeis[a.ticker] || MC.tesouro[a.ticker]; if (s) serie(s, MC.meses).forEach(([m, v]) => { if (fim.has(m) && fim.get(m) !== agora) precos.push({ asset_id: a.id, date: fim.get(m), close: +v }); }); });
    (b3 ? b3.positions : []).forEach((p) => { if (p.price != null) precos.push({ asset_id: p.ticker, date: agora, close: p.price }); });
    M.forEach((r) => { if (r.preco != null) precos.push({ asset_id: r.t, date: agora, close: r.preco }); });
    const h = K.brazilHistory(assets, tx, precos, ends), valor = (b3 ? b3.valor : 0) + soma(M, (r) => r.lote * (r.preco || 0));
    return { historico: h.points, ends, hoje: fimDia, transactions: tx, assets, ganho: K.totalResult({ transactions: tx, value: valor, applied: h.points.at(-1).applied, opening: h.opening, exterior: null }), rent: K.timeWeighted(ends.map((end, i) => ({ end, value: h.points[i].value })), tx.map((t) => ({ date: t.settleDate, amount: -t.cashAmount })), fimDia, !b3) };
  }
  function monta() {
    const fonte = exemplo || { itens, b3: D.b3, metas: D.metas, extras: D.extras }, b3 = fonte.b3 ? doExtrato(fonte.b3) : null, L = [], digitado = new Map(fonte.itens.filter((i) => i.codigo).map((i) => [i.codigo, i]));
    (b3 ? b3.positions : []).forEach((p) => {
      const classe = K.CLASSE[p.class] || 'outro', d = digitado.get(p.ticker); digitado.delete(p.ticker);
      L.push({ id: d && d.id, b3: true, codigo: NA_BOLSA.includes(classe) ? p.ticker : null, titulo: p.ticker, nome: NA_BOLSA.includes(classe) ? nomeDe(p.ticker, classe) : p.name || p.ticker, classe, quantidade: p.quantity, preco: p.price, valor: p.value, pm: (d && d.preco_medio) || (b3.diverge && b3.diverge.has(p.ticker) ? null : (b3.custos || {})[p.ticker]) || null, desde: b3.data || b3.hoje });
    });
    const ops = exemplo ? [] : opsDe(fonte), feitos = ops.length ? doDigitado(ops, fonte.itens, b3) : new Map();
    feitos.forEach((r, t) => {
      digitado.delete(t); if (r.quantidade < 1e-6) return;
      const p = PAPEL[t], i = r.base;
      L.push({ id: i && i.id, codigo: t, titulo: t, nome: nomeDe(t, r.classe), classe: r.classe, quantidade: r.quantidade, preco: p ? p.preco : null, valor: p ? p.preco * r.quantidade : null, pm: r.pm, desde: i && r.semData ? (i.atualizado_em || '').slice(0, 10) : '', feito: r });
    });
    fonte.itens.forEach((i) => {
      if (i.codigo && !digitado.has(i.codigo)) return;
      const p = PAPEL[i.codigo], bolsa = NA_BOLSA.includes(i.classe);
      L.push({ id: i.id, codigo: i.codigo, titulo: i.codigo || i.nome, nome: i.codigo ? (nomeDe(i.codigo, i.classe) === i.codigo ? i.nome : nomeDe(i.codigo, i.classe)) : '', classe: i.classe, quantidade: i.quantidade, preco: p ? p.preco : null, valor: bolsa ? (p ? p.preco * i.quantidade : null) : i.valor_informado, pm: i.preco_medio, desde: (i.atualizado_em || '').slice(0, 10), digitado: !bolsa });
    });
    L.forEach((l) => {
      l.e = empresa(l.codigo, l.classe); l.nota = l.e ? NOTAS[l.e.ticker] : null;
      l.custo = l.pm && l.valor != null ? l.pm * l.quantidade : null; l.fx = l.classe === 'acao' ? (N.faixas || {})[l.codigo] : null;      // só do próprio código: outro papel da empresa pode pagar diferente
      l.confere = l.codigo && P.mexeu[l.codigo] && (l.feito ? !!l.desde && l.desde <= P.mexeu[l.codigo] : l.desde <= P.mexeu[l.codigo]);
      if (l.custo) l.res = l.valor / l.custo - 1;
    });
    const metas = (fonte.metas && fonte.metas.metas) || {}, caixa = (fonte.metas && fonte.metas.caixa) || 0, valores = { caixa };
    L.forEach((l) => { valores[l.classe] = (valores[l.classe] || 0) + (l.valor || 0); });
    const A = K.allocate(valores, metas);
    const grupos = A.rows.filter((r) => r.value > 0.005 || r.target > 0 || L.some((l) => l.classe === r.bucket)).map((r) => {
      const X = L.filter((l) => l.classe === r.bucket).sort((a, b) => (b.valor || 0) - (a.valor || 0)), C = X.filter((l) => l.custo);
      return Object.assign({ L: X, res: C.length && C.length === X.length ? soma(C, (l) => l.valor) / soma(C, (l) => l.custo) - 1 : null }, r);
    }).sort((a, b) => b.value - a.value);
    const x = fonte.extras || {}, h = historia(b3, feitos), mov = h && h !== b3 ? h : b3;
    // sem data não há rentabilidade: fica de fora, e a tela diz quais
    const semData = h ? L.filter((l) => !l.b3 && l.codigo && (!l.feito || l.feito.semData > 1e-6)) : [], ganhoSolto = soma(semData.filter((l) => (l.feito ? l.feito.pmBase : l.pm) && l.preco != null), (l) => { const f = l.feito; return f ? f.semData * (l.preco - f.pmBase) : l.valor - l.pm * l.quantidade; });
    V = { h, mov, temMov: !!(b3 && b3.tem.mov) || (!b3 && !!h), semData, ganhoSolto, semRenda: h ? [...feitos.values()].filter((r) => r.semRenda).map((r) => r.t) : [], ops, feitos, L, b3, envios: [...(x.envios || [])].sort((a, b) => b[1].localeCompare(a[1])), fora: [...(x.ext || [])].sort((a, b) => b[2].localeCompare(a[2])), informado: x.ir || {}, total: A.total, linhas: A.rows, somaMetas: A.targetSum, metasOk: A.complete, caixa, metas, grupos, acoes: L.filter((l) => l.classe === 'acao') };
  }

  /* ---------- peças da tela ---------- */
  const IC = {
    resumo: 'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0Zm9-9v9l6 6', carteira: 'M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h11M16 13h.01',
    proventos: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3Zm-8 3v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', metas: 'M12 21a9 9 0 1 1 9-9M12 17a5 5 0 1 1 5-5M12 12l8 8m0 0v-4m0 4h-4',
    aporte: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v8m-4-4h8', importar: 'M12 15V4m0 0L8 8m4-4 4 4M5 14v5h14v-5', patrimonio: 'M4 20h16M6 20v-7m6 7V5m6 15v-10', ganho: 'M4 17l5-6 4 3 7-8m0 0h-5m5 0v5',
    seta: 'm6 9 6 6 6-6', rentabilidade: 'M4 4v16h16M7 15l4-4 3 3 6-7', estrela: 'm12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z', lapis: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    cambio: 'M4 8h13l-3-3m6 11H7l3 3', dolar: 'M12 3v18m5-14.5C16 5 14.2 4.5 12 4.5c-3 0-5 1.5-5 3.7 0 5 10 2.6 10 7.6 0 2.2-2 3.7-5 3.7-2.2 0-4.2-.6-5.2-2', ir: 'M6 3h8l5 5v13H6zM13 3v6h6M9 13h7M9 17h7', mais: 'M4 7h16M4 12h16M4 17h16',
    olho: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', fechado: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.9-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2',
  };
  const ico = (n, t) => '<svg width="' + (t || 18) + '" height="' + (t || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[n] + '"/></svg>';
  const det = (r, v) => '<div><dt>' + r + '</dt><dd>' + v + '</dd></div>';
  const stat = (i, r, v, dets, o) => '<section class="card stat ' + ((o && o.cls) || '') + '"><h3><span class="stat-icon">' + ico(i, 16) + '</span>' + r + '</h3><p class="stat-value"><span>' + v + '</span>' + ((o && o.selo) || '') + '</p>' + (dets && dets.length ? '<dl>' + dets.join('') + '</dl>' : '') + '</section>';
  const painel = (titulo, corpo, extra, cls) => '<section class="card panel ' + (cls || '') + '"><header><h2>' + titulo + '</h2>' + (extra || '') + '</header>' + corpo + '</section>';
  const tabela = (titulo, cab, linhas, extra, cls) => '<section class="card table-card ' + (cls || 'pinned') + '"><header><h2>' + titulo + '</h2>' + (extra || '') + '</header><div class="scroll"><table><thead><tr>' + cab.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + linhas.map((l) => '<tr>' + l.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></section>';
  const segmento = (nome, rot, ops, atual) => '<div class="segmented" role="group" aria-label="' + rot + '">' + ops.map((o) => '<button type="button" data-filtro="' + nome + '" data-val="' + o[0] + '" aria-pressed="' + (o[0] === atual) + '">' + o[1] + '</button>').join('') + '</div>';
  const seletor = (nome, ops, atual) => '<select data-filtro="' + nome + '" aria-label="Período">' + ops.map((o) => '<option value="' + o[0] + '"' + (o[0] === atual ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
  const vazio = (texto, botao) => '<div class="vazio"><p>' + texto + '</p>' + (botao || '') + '</div>';
  const btEnviar = '<button type="button" class="primary" data-enviar>' + ico('importar', 16) + 'Enviar arquivos da B3</button>';
  const F = { evo: '12', rent: '12', prov: 'mes', aporte: '' };

  /* ---------- gráficos ---------- */
  let graficos = [];
  const passo = (bruto) => { const u = 10 ** Math.floor(Math.log10(bruto)); return u * [1, 2, 2.5, 5, 10].find((m) => m * u >= bruto); };
  function colunas(titulo, series, cols) {
    const tot = cols.map((c) => soma(c.v, (x) => Math.max(0, x))), max = Math.max(0, ...tot), st = max > 0 ? passo(max / 4) : 1, n = max > 0 ? Math.ceil(max / st) : 1, topo = st * n, ticks = Array.from({ length: n + 1 }, (_, i) => i * st), cada = Math.ceil(cols.length / 12), k = graficos.length;
    graficos.push({ n: cols.length, x: (i) => ((i + 0.5) / cols.length) * 100, colunas: true, dica: (i) => '<b>' + cols[i].r + '</b>' + (cols[i].d || series.map((s, j) => [s[0], cols[i].v[j]])).map((d) => '<span><i style="background:' + ((series.find((s) => s[0] === d[0]) || [])[1] || 'transparent') + '"></i><strong>' + rs(d[1]) + '</strong> ' + d[0] + '</span>').join('') });
    return '<div class="chart" data-g="' + k + '">' + (series.length > 1 ? '<ul class="legend">' + series.map((s) => '<li><i style="background:' + s[1] + '"></i>' + s[0] + '</li>').join('') + '</ul>' : '')
      + '<div class="plot"><div class="ticks" aria-hidden="true">' + ticks.map((t) => '<span style="bottom:' + (t / topo) * 100 + '%">' + curto(t) + '</span>').join('') + '</div><div class="area">' + ticks.map((t) => '<span class="gridline" style="bottom:' + (t / topo) * 100 + '%"></span>').join('')
      + '<div class="columns" tabindex="0" role="img" aria-label="' + titulo + '. Use as setas para ler cada coluna.">' + cols.map((c, i) => '<div class="column"><div class="stack" style="height:' + (tot[i] / topo) * 100 + '%">' + c.v.map((v, j) => (v > 0 ? '<span style="flex-grow:' + v + ';background:' + series[j][1] + '"></span>' : '')).join('') + '</div>'
        + ((cols.length - 1 - i) % cada === 0 ? '<small' + (cols.length > 6 && (cols.length - 1 - i) % (cada * 2) ? ' class="minor"' : '') + '>' + c.r + '</small>' : '') + '</div>').join('') + '</div></div></div></div>';
  }
  function linhas(titulo, rot, L) {
    const todos = L.flatMap((l) => l.v), min = Math.min(0, ...todos), max = Math.max(0, ...todos), st = passo((max - min || 0.01) / 4), b = Math.floor(min / st) * st, t = Math.ceil(max / st) * st || st, ticks = Array.from({ length: Math.round((t - b) / st) + 1 }, (_, i) => b + i * st);
    const n = rot.length, x = (i) => (n > 1 ? (i / (n - 1)) * 100 : 50), y = (v) => ((v - b) / (t - b)) * 100, cada = Math.max(1, Math.ceil((n - 1) / 4)), k = graficos.length;
    graficos.push({ n, x, pontos: (i) => L.map((l) => '<span class="dot" style="left:' + x(i) + '%;bottom:' + y(l.v[i]) + '%;background:' + l.cor + '"></span>').join(''), dica: (i) => '<b>' + rot[i] + '</b>' + L.map((l) => '<span><i style="background:' + l.cor + '"></i><strong>' + pct(l.v[i]) + '</strong> ' + l.r + '</span>').join('') });
    return '<div class="chart" data-g="' + k + '"><ul class="legend">' + L.map((l) => '<li><i style="background:' + l.cor + '"></i>' + l.r + ' <strong>' + pct(l.v.at(-1)) + '</strong></li>').join('') + '</ul><div class="plot"><div class="ticks" aria-hidden="true">' + ticks.map((v) => '<span style="bottom:' + y(v) + '%">' + (Math.round(v * 1000) / 10).toLocaleString('pt-BR') + '%</span>').join('') + '</div><div class="area">'
      + ticks.map((v) => '<span class="gridline' + (Math.abs(v) < 1e-9 ? ' zero' : '') + '" style="bottom:' + y(v) + '%"></span>').join('') + '<svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + L.map((l) => '<polyline points="' + l.v.map((v, i) => x(i) + ',' + (100 - y(v))).join(' ') + '" style="stroke:' + l.cor + '"/>').join('') + '</svg>'
      + rot.map((r, i) => ((n - 1 - i) % cada === 0 ? '<small class="x-label" style="left:' + x(i) + '%;translate:-' + x(i) + '%">' + r + '</small>' : '')).join('') + '<div class="columns" tabindex="0" role="img" aria-label="' + titulo + '. Use as setas para ler mês a mês."></div></div></div></div>';
  }
  function marca(el, i) {                              // detalhe da coluna ou do mês sob o dedo; i null apaga
    const g = graficos[+el.dataset.g], area = el.querySelector('.area'); el.dataset.i = i == null ? '' : i;
    area.querySelectorAll('.crosshair,.dot,.tooltip').forEach((x) => x.remove()); area.querySelectorAll('.column.active').forEach((x) => x.classList.remove('active'));
    if (i == null) return;
    const x = g.x(i); if (g.colunas) area.querySelectorAll('.column')[i].classList.add('active');
    area.insertAdjacentHTML('beforeend', (g.colunas ? '' : '<span class="crosshair" style="left:' + x + '%"></span>' + g.pontos(i)) + '<div class="tooltip" role="status" style="left:' + x + '%;--shift:-' + x + '%">' + g.dica(i) + '</div>');
  }
  const aponta = (ev) => { const c = ev.target.closest && ev.target.closest('.columns'); if (!c) return; const el = c.closest('.chart'), g = graficos[+el.dataset.g], r = c.getBoundingClientRect(), f = (ev.clientX - r.left) / r.width, i = Math.min(g.n - 1, Math.max(0, g.colunas ? Math.floor(f * g.n) : Math.round(f * (g.n - 1)))); if (el.dataset.i !== String(i)) marca(el, i); };
  alvo.addEventListener('pointermove', aponta); alvo.addEventListener('pointerdown', aponta);
  document.addEventListener('pointerdown', (ev) => alvo.querySelectorAll('.chart[data-i]').forEach((c) => { if (c.dataset.i && !c.contains(ev.target)) marca(c, null); }));
  alvo.addEventListener('pointerout', (ev) => { const c = ev.target.closest && ev.target.closest('.columns'); if (c && ev.pointerType === 'mouse' && !c.contains(ev.relatedTarget)) marca(c.closest('.chart'), null); });
  alvo.addEventListener('keydown', (ev) => { const c = ev.target.closest('.columns'), m = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!c || !m) return; ev.preventDefault(); const el = c.closest('.chart'), g = graficos[+el.dataset.g]; marca(el, Math.min(g.n - 1, Math.max(0, (el.dataset.i ? +el.dataset.i : g.n - 1) + (el.dataset.i ? m : 0)))); });
  function rosca(titulo, fatias) {
    const X = fatias.filter((f) => f.v > 0), tot = soma(X, (f) => f.v), c = 2 * Math.PI * 48, vao = X.length > 1 ? 1.2 : 0; let ini = 0;
    return '<div class="donut"><div class="ring"><svg viewBox="0 0 120 120" role="img" aria-label="' + titulo + '">' + X.map((f) => { const t = (f.v / tot) * c, o = ini; ini += t; return '<circle cx="60" cy="60" r="48" fill="none" stroke="' + f.cor + '" stroke-width="18" stroke-dasharray="' + Math.max(t - vao, 0.4) + ' ' + c + '" stroke-dashoffset="' + -o + '" transform="rotate(-90 60 60)"/>'; }).join('') + '</svg><div class="center"><span>Total</span><b>' + curto(tot) + '</b></div></div><ul>'
      + X.map((f) => '<li><i style="background:' + f.cor + '"></i><span>' + esc(f.r) + '</span><b>' + pct(f.v / tot) + '</b><small>' + grana(f.v) + '</small></li>').join('') + '</ul></div>';
  }

  /* ---------- ativos por classe ---------- */
  function ativo(l) {
    const t = l.e && l.e.ticker, bolsa = NA_BOLSA.includes(l.classe);
    const selos = (l.confere ? '<em class="so">Confira a quantidade</em>' : '') + (l.valor == null ? '<em class="so">Sem preço na B3</em>' : '') + (l.codigo && PAPEL[l.codigo] && PAPEL[l.codigo].dia !== P.data ? '<em>Preço de ' + dmy(PAPEL[l.codigo].dia) + '</em>' : '') + (t && t !== l.codigo ? '<em>Análise por ' + esc(t) + '</em>' : '') + (t && doMes.has(t) ? '<em class="nova">Na Carteira do mês</em>' : '') + (l.digitado && l.desde ? '<em>Valor de ' + dmy(l.desde) + '</em>' : '');
    const dentro = '<span class="nota"' + (l.e ? ' aria-label="' + (l.nota ? 'nota ' + l.nota.n : 'nota no plano Pro') + '"' : '') + '>' + (l.e ? window.Nota.anel(l.nota ? l.nota.n : null) : '') + '</span><span class="asset"><b>' + esc(l.titulo) + '</b>' + (l.nome && l.nome !== l.titulo ? '<small>' + esc(l.nome) + '</small>' : '') + '</span>'
      + '<span class="wide-only">' + (l.quantidade ? qtd(l.quantidade) : '—') + '</span><span class="wide-only">' + (l.preco ? 'R$\u00a0' + br(l.preco, 2) : '—') + '</span><span class="balance">' + grana(l.valor) + '</span><span class="gain">' + (l.res == null ? '—' : delta(l.res)) + '</span><span class="share">' + (V.total ? pct((l.valor || 0) / V.total) : '—') + '</span>' + (selos ? '<span class="selos">' + selos + '</span>' : '');
    return '<div class="ativo">' + (t ? '<a href="empresa/' + encodeURIComponent(t) + '.html">' + dentro + '</a>' : '<div>' + dentro + '</div>') + (exemplo || (l.b3 && !bolsa) ? '<span class="sem"></span>' : '<button type="button" data-editar="' + esc(l.titulo) + '" aria-label="Editar ' + esc(l.titulo) + '" title="Editar">' + ico('lapis') + '</button>') + '</div>';
  }
  function classes(aberto) {
    return '<div class="groups">' + V.grupos.map((g) => {
      const cab = '<span class="group-name"><i style="background:' + COR[g.bucket] + '"></i>' + K.BUCKETS[g.bucket] + '</span><span class="figure count"><small>Ativos</small>' + (g.L.length || '—') + '</span><span class="figure"><small>Valor total</small>' + grana(g.value) + '</span><span class="figure result"><small>Resultado</small>' + (g.res == null ? '—' : delta(g.res)) + '</span><span class="figure"><small>Na carteira / meta</small><span>' + pct(g.current) + ' <em>/ ' + (g.target ? pct(g.target) : '—') + '</em></span></span>';
      if (!g.L.length) return '<div class="group card summary">' + cab + '<span class="chevron"></span></div>';
      return '<details class="group card"' + (aberto ? ' open' : '') + '><summary class="summary">' + cab + '<span class="chevron">' + ico('seta') + '</span></summary><div class="ativo cab" aria-hidden="true"><div><span></span><span class="asset">Ativo</span><span class="wide-only">Quantidade</span><span class="wide-only">Preço</span><span>Saldo</span><span>Resultado</span><span>Na carteira</span></div><span class="sem"></span></div>' + g.L.map(ativo).join('') + '</details>';
    }).join('') + '</div>';
  }

  /* ---------- abas ---------- */
  const ehProv = (t) => K.INCOME_TYPES.includes(t.type);
  const provaveis = () => { const X = V.acoes.filter((l) => l.fx && l.valor); return { n: X.length, v: soma(X, (l) => l.valor * l.fx[1] / 100) }; };
  const semExtrato = (que) => {
    const b = V.b3;
    if (b && b.falta && b.falta.length) return vazio('Para ver ' + que + ', envie também: ' + b.falta.join(' e ') + '.', btEnviar);
    if (b && b.curto) return vazio('Os arquivos enviados não explicam toda a sua carteira. Envie a Negociação e a Movimentação desde novembro de 2019, ou desde a sua primeira compra.', btEnviar);
    return vazio('Informe a data das suas compras ou envie os arquivos da B3 para ver ' + que + '.', '<div class="acoes centro"><button type="button" data-novo="">Adicionar compra</button>' + btEnviar + '</div>');
  };
  const faltaNaConta = () => {
    const a = [], L = V.semData.map((l) => esc(l.codigo));
    if (L.length) a.push('Fora desta conta, por falta da data da compra: ' + L.join(', ') + '. Toque no lápis do ativo para informar.');
    if (V.semRenda.length) a.push('Sem os rendimentos de ' + V.semRenda.map(esc).join(', ') + ', que vêm só com a Movimentação da B3.');
    return a.length ? '<p class="muted small">' + a.join('<br>') + '</p>' : '';
  };
  function evolucao() {
    const h = V.h.historico, i0 = h.findIndex((p) => p.value > 0), X = h.slice(Math.max(i0, 0)).slice(F.evo === '0' ? 0 : -F.evo);
    return colunas('Evolução do patrimônio', [['Valor aplicado', '#2f9a5a'], ['Ganho de capital', '#93d8ae'], ['Abaixo do aplicado', '#eea3ad']], X.map((p) => ({ r: K.monthLabel(p.month), v: [Math.min(p.applied, p.value), Math.max(0, p.value - p.applied), Math.max(0, p.applied - p.value)], d: [['Patrimônio', p.value], ['Valor aplicado', p.applied], p.value < p.applied ? ['Abaixo do aplicado', p.applied - p.value] : ['Ganho de capital', p.value - p.applied]] })));
  }
  // já anunciados pelas empresas e ainda não pagos, pela quantidade que a pessoa tinha (ou tem) na data-com. Com a Negociação da B3, compras e vendas depois dela não contam
  function aReceber() {
    const h = hojeReal(), b = V.b3, tem = new Map(V.L.filter((l) => l.codigo && !l.feito).map((l) => [l.codigo, l])), lanc = new Map();
    if (b) b.transactions.forEach((t) => { if (!lanc.has(t.asset_id)) lanc.set(t.asset_id, []); lanc.get(t.asset_id).push(Object.assign({}, t, { settleDate: t.tradeDate })); });
    return (window.PROVENTOS || []).filter((p) => p[4] >= h && (tem.has(p[0]) || lanc.has(p[0]) || V.feitos.has(p[0]))).map(([t, tipo, v, com, pag]) => {
      if (V.feitos.has(t)) { const q = V.feitos.get(t).noDia(com < h ? com : h); return { t, tipo, com, pag, q, v: q * v }; }      // com data: só o que já tinha na data-com
      const l = tem.get(t), ev = l && !l.b3 ? null : lanc.get(t), fim = b ? b.data || b.hoje : h; let q = l ? l.quantidade : 0;
      if (ev && com < fim) q = Math.max(0, q - K.replay(ev, fim).quantity + K.replay(ev, com).quantity);
      return { t, tipo, com, pag, q, v: q * v };
    }).filter((x) => x.q > 1e-6);
  }
  const painelReceber = (R) => (R.length ? tabela('A receber', ['Ação', 'Tipo', 'Pagamento', 'Data-com', 'Quantidade', 'Valor'], R.map((r) => ['<b>' + esc(r.t) + '</b>', '<span class="tag">' + r.tipo + '</span>', dmy(r.pag), dmy(r.com), qtd(r.q), '<b>' + rs(r.v) + '</b>']), '<span class="muted small">' + rs(soma(R, (r) => r.v)) + ' já anunciados, sem o imposto</span>', 'tall') : '');
  const ABAS = {
    resumo() {
      const b = V.h, g = b && b.ganho, ext = soma(V.L.filter((l) => l.classe === 'exterior'), (l) => l.valor), C = V.L.filter((l) => l.custo), custo = soma(C, (l) => l.custo), ganho = soma(C, (l) => l.valor) - custo, pv = provaveis(), rec = aReceber(), detRec = rec.length ? [det('A receber, já anunciados', grana(soma(rec, (r) => r.v)))] : [];
      const meses = K.lastMonths(12, V.mov ? V.mov.hoje : P.data), porMes = V.temMov ? K.incomeByMonth(V.mov.transactions, meses) : null, doze = porMes && soma(porMes, (x) => x);
      const E = [...new Map(V.acoes.filter((l) => l.e).map((l) => [l.e.ticker, l])).values()], comNota = E.filter((l) => l.nota);
      const q = [stat('patrimonio', 'Patrimônio total', grana(V.total), [det('Brasil', grana(V.total - ext)), det('Exterior', grana(ext))])];
      q.push(g ? stat('ganho', 'Ganho total', grana(g.ganho + V.ganhoSolto), [det('Rentabilidade total', b.rent ? pct(b.rent.total) : '—'), det('Rentabilidade ao ano', b.rent ? pct(b.rent.perYear) : '—'), det('Aportado líquido', grana(g.aportado)), det('Proventos', grana(g.proventos)), det('Vendas e resgates', grana(g.vendas)), det('Valorização', grana(g.valorizacao))].concat(V.ganhoSolto ? [det('Compras sem data', grana(V.ganhoSolto))] : []), { cls: 'wide' })
        : stat('ganho', 'Ganho', C.length ? grana(ganho) : '—', [C.length ? det('Valor aplicado', grana(custo)) + det('Ativos com preço médio', C.length + ' de ' + V.L.filter((l) => NA_BOLSA.includes(l.classe)).length) : det('Falta o preço médio', 'Toque no lápis do ativo')], { selo: C.length ? delta(ganho / custo) : '' }));
      q.push(stat('proventos', porMes ? 'Proventos em 12 meses' : 'Dividendo provável', porMes ? grana(doze) : pv.n ? grana(pv.v) : '—', porMes ? [det('Média por mês', grana(doze / 12)), det('Prováveis nos próximos 12', pv.n ? grana(pv.v) : '—')].concat(detRec) : [det('Nos próximos 12 meses', pv.n ? 'de ' + plural(pv.n, 'ação', 'ações') : 'só das ações analisadas')].concat(detRec)));
      if (E.length) q.push(completo ? stat('estrela', 'Nota média das ações', comNota.length ? Math.round(soma(comNota, (l) => l.nota.n) / comNota.length) : '—', [det('No topo do ranking', comNota.filter((l) => l.nota.lista).length + ' de ' + E.length)].concat(MES ? det('Na Carteira do mês', E.filter((l) => doMes.has(l.e.ticker)).length + ' de ' + MES.n) : [])) : '<a class="card stat tranca" href="planos.html"><h3><span class="stat-icon">' + ico('estrela', 16) + '</span>Nota média das ações</h3><p class="stat-value">🔒</p><dl>' + det('No plano Pro', 'Ver planos') + '</dl></a>');
      return '<div class="stats">' + q.join('') + '</div>' + painel('Evolução do patrimônio', b ? evolucao() + faltaNaConta() : semExtrato('a evolução'), b ? seletor('evo', [['12', '12 meses'], ['24', '24 meses'], ['0', 'Desde o início']], F.evo) : '')
        + '<div class="split later">' + painel('Ativos na carteira', rosca('Divisão da carteira por classe', V.grupos.map((x) => ({ r: K.BUCKETS[x.bucket], v: x.value, cor: COR[x.bucket] })))) + painel('Proventos recebidos', porMes ? colunas('Proventos por mês', [['Proventos', '#3b7dd8']], meses.map((m, i) => ({ r: K.monthLabel(m), v: [porMes[i]] }))) : semExtrato('os proventos'), porMes ? '<a class="button small" href="#proventos">Ver proventos</a>' : '') + '</div>'
        + '<h2 class="section-title">Meus ativos <span class="muted small">(' + V.L.length + ')</span></h2>' + classes(V.L.length <= 12) + (E.length > comNota.length && !completo ? '<div class="card panel pro"><strong>Veja a nota de todas as suas ações</strong><p>No Pro você vê a nota de cada uma, a chance de ganhar dinheiro com ela e quais estão na Carteira do mês.</p><div><button type="button" class="primary ct-cta" data-avisar>Avise-me com preço de fundador</button></div></div>' : '');
    },
    carteira() {
      const b = V.b3, ext = V.L.filter((l) => l.classe === 'exterior'), st = (b && b.transactions.length && b.data ? b.statuses : []), inc = st.filter((s) => s.status === 'historico_incompleto' && V.L.some((l) => l.titulo === s.ticker)).map((s) => s.ticker).sort(), div = st.filter((s) => s.status === 'diverge' && V.L.some((l) => l.titulo === s.ticker)).map((s) => s.ticker).sort();
      return '<div class="stats">' + stat('patrimonio', 'Brasil', grana(V.total - soma(ext, (l) => l.valor)), [det('Caixa informado', grana(V.caixa))]) + stat('carteira', 'Exterior', grana(soma(ext, (l) => l.valor)), [det('Ativos', ext.length)]) + '</div>' + classes(true) + listaOps()
        + (inc.length + div.length ? '<details class="card panel conf"><summary>Conferência do histórico: ' + plural(inc.length + div.length, 'ativo', 'ativos') + '</summary>' + (inc.length ? '<p><b>Comprados antes de novembro de 2019</b>, que é até onde a B3 informa. Para ver o resultado, toque no lápis e digite o preço médio: ' + inc.map(esc).join(', ') + '.</p>' : '') + (div.length ? '<p><b>As compras e vendas enviadas não somam a quantidade de hoje:</b> ' + div.map(esc).join(', ') + '.</p>' : '') + '</details>' : '');
    },
    rentabilidade() {
      const b = V.h; if (!b) return painel('Rentabilidade', semExtrato('a rentabilidade contra o CDI e o Ibovespa'));
      if (!b.rent) return painel('Rentabilidade', vazio('Ainda não há meses suficientes para calcular.'));
      const MC = window.MERCADO, ate = (v, p) => (v == null || !p ? v : (1 + v) ** p - 1), R = b.rent.months.map((m) => ({ m: m.month, c: m.rate, cdi: ate(MC.cdi[m.month], m.part), ibov: ate(MC.ibov[m.month], m.part) })), anos = [...new Set(R.map((r) => r.m.slice(0, 4)))].reverse();
      const X = F.rent === '0' ? R : F.rent === 'ano' ? R.filter((r) => r.m.startsWith(anos[0])) : F.rent[0] === 'y' ? R.filter((r) => r.m.startsWith(F.rent.slice(1))) : R.slice(-F.rent);
      const tot = (L, k) => (L.length && L.every((r) => r[k] != null) ? K.chain(L.map((r) => r[k])) : null), antes = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);
      const S = [['Carteira', '#3b7dd8', 'c'], ['CDI', '#e8772e', 'cdi'], ['Ibovespa', '#0f9f8c', 'ibov']].filter((s) => tot(X, s[2]) != null).map((s) => ({ r: s[0], cor: s[1], v: [0].concat(X.map((_, i) => K.chain(X.slice(0, i + 1).map((r) => r[s[2]])))) }));
      const meu = tot(X, 'c'), cdi = tot(X, 'cdi'), ano = K.perYear(meu, X.length), pp = (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + br(Math.abs(v) * 100, 1) + ' p.p.');
      const contra = (L, r, aa) => { const v = (k) => { const s = tot(L, k); return s == null ? null : aa ? K.perYear(s, L.length) : s; }, c = v('c'), d = v('cdi'); return [r, '<b>' + pct(c) + '</b>', pct(d), pct(v('ibov')), pp(c == null || d == null ? null : c - d)]; };
      const cab = (r) => [r, 'Carteira', 'CDI', 'Ibovespa', 'Contra o CDI'], n = R.length, rec = [n >= 12 && contra(R.slice(-12), 'Últimos 12 meses', true), n > 36 && contra(R.slice(-36), 'Últimos 3 anos', true), n >= 48 && contra(R.slice(0, -36), 'Antes disso', true), n >= 12 && contra(R, 'Desde o início', true)].filter(Boolean);
      return '<section class="card panel"><header><h2>Rentabilidade</h2>' + seletor('rent', [['6', '6 meses'], ['12', '12 meses'], ['24', '24 meses'], ['36', '3 anos'], ['ano', 'Este ano'], ['0', 'Desde o início']].concat(anos.slice(1).map((a) => ['y' + a, 'Ano de ' + a])), F.rent) + '</header>' + linhas('Rentabilidade acumulada', [antes(X[0].m)].concat(X.map((r) => r.m)).map(K.monthLabel), S) + '<p>' + (meu > 0 && cdi > 0 ? 'No período, a carteira rendeu <b>' + pct(meu / cdi, 0) + ' do CDI</b>. ' : '') + (ano != null ? 'Ao ano: ' + pct(ano) + '.' : '') + '</p>' + faltaNaConta() + '</section>'
        + (rec.length ? tabela('Recente e passado', cab('Período'), rec, '<span class="muted small">Ao ano</span>') : '') + tabela('Ano a ano', cab('Ano'), anos.map((a) => { const L = R.filter((r) => r.m.startsWith(a)); return contra(L, L.length < 12 ? a + ' (' + plural(L.length, 'mês', 'meses') + ')' : a, false); }));
    },
    proventos() {
      const b = V.mov, pv = provaveis(), anos = V.temMov ? K.incomeByYear(b.transactions) : [];
      const prov = pv.n ? '<div class="stats">' + stat('proventos', 'Dividendo provável', grana(pv.v), [det('Nos próximos 12 meses', 'de ' + plural(pv.n, 'ação', 'ações'))]) + '</div>' : '';
      const receber = aReceber(); if (!anos.length) return prov + painelReceber(receber) + painel('Proventos', V.temMov ? vazio(V.b3 ? 'Nenhum provento nos arquivos enviados.' : 'Nenhum provento pago desde a sua primeira compra.') + faltaNaConta() : semExtratoMov());
      const meses = K.lastMonths(12, b.hoje), porMes = K.incomeByMonth(b.transactions, meses), doze = soma(porMes, (x) => x), nomes = new Map(b.assets.map((a) => [a.id, a.ticker])), MES12 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'], TIPO = { dividendo: 'Dividendo', jcp: 'JCP', rendimento: 'Rendimento', juros: 'Juros' };
      const cores = ['#3b7dd8', '#e8772e', '#0f9f8c', '#c98a00', '#d8609a', '#8a93a3'], rec = b.transactions.filter((t) => ehProv(t) && meses.includes(t.settleDate.slice(0, 7))).sort((x, y) => y.settleDate.localeCompare(x.settleDate)), num = (v) => (v ? (esconde ? '•••' : br(v, 2)) : '<span class="muted">—</span>');
      return '<div class="split side">' + painel('Últimos 12 meses', '<dl class="figures">' + det('Média por mês', rs(doze / 12)) + det('Total em 12 meses', rs(doze)) + det('Prováveis nos próximos 12 meses', pv.n ? rs(pv.v) : '—') + det('Total desde ' + anos.at(-1)[0], rs(soma(anos, (a) => a[1].total))) + '</dl>' + (doze > 0 ? rosca('Proventos de 12 meses por ativo', K.incomeByAsset(b.transactions, meses, nomes).map((a, i) => ({ r: a.name, v: a.value, cor: cores[i] }))) : ''))
        + painel('Evolução dos proventos', F.prov === 'mes' ? colunas('Proventos por mês', [['Proventos', '#3b7dd8']], meses.map((m, i) => ({ r: K.monthLabel(m), v: [porMes[i]] }))) : colunas('Proventos por ano', [['Proventos', '#3b7dd8']], [...anos].reverse().map((a) => ({ r: a[0], v: [a[1].total] }))), segmento('prov', 'Período', [['mes', 'Mensal'], ['ano', 'Anual']], F.prov)) + '</div>' + painelReceber(receber)
        + tabela('Histórico mensal', ['Ano'].concat(MES12, 'Total'), anos.map((a) => [a[0]].concat(K.incomeByMonth(b.transactions, K.lastMonths(12, a[0] + '-12-31')).map(num), '<b>' + rs(a[1].total) + '</b>')))
        + tabela('Por tipo, ano a ano', ['Ano', 'Dividendos', 'JCP', 'Rendimentos (FII)', 'Juros (Tesouro)'], anos.map((a) => [a[0], rs(a[1].dividendo), rs(a[1].jcp), rs(a[1].rendimento), rs(a[1].juros)]))
        + tabela('Recebidos em 12 meses', ['Ativo', 'Tipo', 'Pagamento', 'Valor'], rec.map((t) => ['<b>' + esc(nomes.get(t.asset_id) || '—') + '</b>', '<span class="tag">' + TIPO[t.type] + '</span>', dmy(t.settleDate), rs(t.cashAmount)]), '<span class="muted small">' + plural(rec.length, 'lançamento', 'lançamentos') + '</span>', 'tall') + (faltaNaConta() && '<section class="card panel">' + faltaNaConta() + '</section>');
    },
    metas() {
      const fal = (g) => (Math.abs(g) < 1 ? 'na meta' : g > 0 ? 'faltam ' + grana(g) : 'sobram ' + grana(-g)), texto = (v) => (v ? v.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false }) : '');
      return '<form class="card table-card targets" novalidate><div class="scroll"><table><thead><tr><th>Classe</th><th>Valor</th><th>Atual</th><th class="left">Atual e meta</th><th>Meta (%)</th><th>Para chegar à meta</th></tr></thead><tbody>'
        + V.linhas.map((r) => '<tr><td class="name"><i style="background:' + COR[r.bucket] + '"></i>' + K.BUCKETS[r.bucket] + '</td><td class="value">' + (r.bucket === 'caixa' && !esconde ? '<input name="caixa" inputmode="decimal" placeholder="0,00" autocomplete="off" aria-label="Caixa em reais" size="10" value="' + (V.caixa ? br(V.caixa, 2) : '') + '">' : grana(r.value)) + '</td><td class="current">' + pct(r.current) + '</td><td class="meter-cell"><div class="meter" aria-hidden="true"><i style="width:' + r.current * 100 + '%;background:' + COR[r.bucket] + '"></i>' + (r.target ? '<b style="left:' + Math.min(r.target * 100, 100) + '%"></b>' : '') + '</div></td><td class="goal"><input name="m_' + r.bucket + '" inputmode="decimal" autocomplete="off" aria-label="Meta de ' + K.BUCKETS[r.bucket] + ' em %" size="5" value="' + texto(r.target * 100) + '"></td><td class="gap">' + (V.somaMetas && (r.target || r.value > 0.005) ? fal(r.gap) : '—') + '</td></tr>').join('')
        + '<tr class="total-line"><td class="name"><b>Total</b></td><td class="value"><b>' + grana(V.total) + '</b></td><td class="current">' + pct(V.total ? 1 : 0) + '</td><td class="meter-cell"></td><td class="goal"><b data-soma>' + pct(V.somaMetas) + '</b></td><td class="gap"></td></tr></tbody></table></div><div class="form-actions"><button type="submit" class="primary"' + (exemplo ? ' disabled' : '') + '>Salvar metas e caixa</button><span class="muted small">O traço na barra marca a meta.</span><span class="error" role="alert"></span><span class="muted" role="status"></span></div></form>';
    },
    aporte() {
      const v = F.aporte.trim() ? numero(F.aporte) : 0, partes = new Map((V.metasOk ? K.splitContribution(v || 0, V.linhas) : []).map((p) => [p.bucket, p.amount])), tot = V.total + (v || 0);
      const X = V.linhas.filter((r) => r.target > 0 || r.value > 0.005).sort((a, b) => (partes.get(b.bucket) || 0) - (partes.get(a.bucket) || 0) || b.target - a.target), totAcoes = soma(V.acoes, (l) => l.valor);
      let h = '<section class="card panel"><header><h2>Próximo aporte</h2></header>';
      if (!V.metasOk) h += vazio(V.somaMetas ? 'As metas precisam somar 100%.' : 'Defina quanto quer ter em cada classe. Com isso, a conta mostra onde está faltando mais.', '<a class="button primary" href="#metas">Definir as metas</a>') + '</section>';
      else h += '<label class="amount">Valor do aporte (R$)<input data-aporte inputmode="decimal" autocomplete="off" placeholder="3.000,00" value="' + esc(F.aporte) + '"></label><p class="error small"' + (v === null ? '' : ' hidden') + '>Digite um valor em reais, como 3.000,00.</p><div class="sides">'
        + X.map((r) => { const add = partes.get(r.bucket) || 0, s = tot ? (r.value + add) / tot : 0; return '<div><span>' + K.BUCKETS[r.bucket] + '</span><b>' + (v ? (add > 0.005 ? '+ ' + grana(add) : '—') : grana(r.value)) + '</b><div class="meter" aria-hidden="true"><i style="width:' + s * 100 + '%;background:' + COR[r.bucket] + '"></i>' + (r.target ? '<b style="left:' + Math.min(100, r.target * 100) + '%"></b>' : '') + '</div><small>' + (v ? 'Hoje ' + grana(r.value) : r.target ? 'Meta ' + pct(r.target) : 'Sem meta') + '</small><small>' + pct(s) + (v ? ' depois' + (r.target ? ', meta ' + pct(r.target) : '') : ' hoje') + '</small></div>'; }).join('') + '</div></section>';
      if (MES) {
        const meu = (t) => soma(V.acoes.filter((l) => l.e && l.e.ticker === t), (l) => l.valor), L = MES.empresas.map((e) => ({ e, v: meu(e.t) })).sort((a, b) => a.v - b.v || a.e.t.localeCompare(b.e.t)), fora = V.acoes.filter((l) => !l.e || !doMes.has(l.e.ticker));
        h += '<section class="card table-card comp"><header><h2>Carteira do mês</h2><span class="muted small">' + L.filter((x) => x.v > 0).length + ' de ' + MES.n + ' na sua</span></header>' + L.map((x) => '<a class="cm-l" href="empresa/' + encodeURIComponent(x.e.t) + '.html"><span class="asset"><b>' + esc(x.e.t) + '</b><small>' + esc(x.e.nome) + '</small></span><span><small>Você tem</small>' + (x.v ? grana(x.v) : '—') + '</span><span><small>Nas suas ações</small>' + (totAcoes ? pct(x.v / totAcoes) : '—') + '</span><span><small>Na Carteira do mês</small>' + pct(MES.peso / 100) + '</span></a>').join('') + '</section>';
        if (fora.length) h += '<section class="card table-card comp"><header><h2>Suas ações fora da Carteira do mês</h2></header>' + fora.map((l) => '<div class="cm-l dois"><span class="asset"><b>' + esc(l.titulo) + '</b><small>' + esc(l.nome) + '</small></span><span>' + grana(l.valor) + '</span></div>').join('') + '</section>';
      } else if (!completo) h += '<a class="card panel pro" href="planos.html"><strong>🔒 Compare com a Carteira do mês</strong><p>No Pro você vê quais empresas da Carteira do mês já tem e quanto cada uma pesa nas suas ações.</p></a>';
      return h;
    },
  };

  /* ---------- câmbio e imposto de renda ---------- */
  const hojeReal = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  // as abas que usam o dólar esperam por ele; sem internet, mostram o resto e avisam
  let semDolar = false;
  const comDolar = (precisa) => { if (taxas || !precisa || semDolar) return true; dolar().catch(() => { semDolar = true; }).then(pinta); return false; };
  const esperando = '<p class="muted">Carregando…</p>', lapis = (qual, id, nome) => (exemplo ? '<span class="sem"></span>' : '<button type="button" data-' + qual + '="' + esc(id) + '" aria-label="Editar ' + esc(nome) + '" title="Editar">' + ico('lapis') + '</button>');
  ABAS.cambio = () => {
    const botao = exemplo ? '' : '<button type="button" class="primary" data-envio="">Registrar envio</button>';
    if (!V.envios.length) return painel('Câmbio', vazio('Registre cada envio de dinheiro para fora: a data, quanto saiu em reais e quanto chegou em dólares. A tela mostra a taxa que você pagou de verdade.', botao));
    if (!comDolar(true)) return esperando;
    const T = V.envios.map((e) => ({ id: e[0], sent_at: e[1], amount_brl: e[2], currency: 'USD', amount_foreign: e[3] })), R = taxas || [], t = I.totals(T, R), fluxo = I.sentByMonth(T, [hojeReal(), T[0].sent_at].sort()[1]), ptax = (d) => { const x = I.rateOn(R, d); return x ? x.sell : null; };
    return '<div class="stats">' + stat('cambio', 'Enviado ao exterior', rs(t.brl, 0), [det('Recebido lá', us(t.usd))]) + stat('dolar', 'Taxa média efetiva', cambio(t.averageRate), [det('Envios', T.length)]) + stat('ganho', 'Custo acima da PTAX', rs(t.cost, 0), [det('Sobre o enviado', t.cost == null ? '—' : pct(t.cost / t.brl, 2))]) + '</div>'
      + painel('Envios para o exterior, acumulado', colunas('Reais enviados, acumulado', [['Enviado antes', '#2f9a5a'], ['Enviado no mês', '#93d8ae']], fluxo.map((f) => ({ r: K.monthLabel(f.month), v: [f.before, f.added] }))))
      + '<section class="card table-card envios"><header><h2>Envios</h2>' + botao + '</header><div class="ativo cab" aria-hidden="true"><div><span class="asset">Data</span><span>Reais</span><span>Recebido</span><span class="wide-only">Efetivo</span><span class="wide-only">PTAX venda</span><span>Custo</span></div><span class="sem"></span></div>'
      + T.map((e) => '<div class="ativo"><div><span class="asset">' + dmy(e.sent_at) + '</span><span class="reais">' + rs(e.amount_brl) + '</span><span class="dolares">' + us(e.amount_foreign) + '</span><span class="wide-only">' + cambio(I.effectiveRate(e)) + '</span><span class="wide-only">' + cambio(ptax(e.sent_at)) + '</span><span class="custo"><small class="phone-only">Custo </small>' + rs(I.exchangeCost(e, R)) + '</span></div>' + lapis('envio', e.id, 'envio de ' + dmy(e.sent_at)) + '</div>').join('') + '</section>'
      + (semDolar ? '<p class="error">Sem internet para buscar o dólar do dia: o custo não foi calculado.</p>' : '');
  };
  let textos = [];
  const copia = (t) => '<button type="button" class="small" data-copia="' + (textos.push(t) - 1) + '">Copiar texto</button>';
  const TIPOX = { compra: 'Compra', venda: 'Venda', dividendo: 'Dividendo', juros: 'Juros', imposto: 'Imposto pago lá' };
  // até maio, a declaração do ano anterior ainda está em aberto
  const anoIR = () => { const h = hojeReal(); return +h.slice(5, 7) <= 5 ? h.slice(0, 4) - 1 : +h.slice(0, 4); };
  const txFora = () => V.fora.map((o) => ({ asset_id: o[3] || null, type: o[1], tradeDate: o[2], settleDate: o[2], quantity: o[1] === 'venda' ? -o[4] : o[1] === 'compra' ? o[4] : 0, cashAmount: o[1] === 'compra' || o[1] === 'imposto' ? -o[5] : o[5] }));
  ABAS.ir = () => {
    const b = V.b3, ano = anoIR(), hoje = hojeReal(), inf = Object.assign({ custo: {}, prejuizo: {}, darf: {} }, V.informado[ano]), br3 = b && b.tem.neg && b.tem.mov && b.ir.transactions.length; textos = [];
    if (!comDolar(V.fora.length)) return esperando;
    const ultimo = br3 ? b.ir.transactions.reduce((m, t) => (t.tradeDate > m ? t.tradeDate : m), '') : '', fim = '31/12/' + ano + (hoje < ano + '-12-31' ? ' (até agora)' : '');
    let h = '<p class="muted">Ano de ' + ano + ', declaração em ' + (ano + 1) + '. Prévia' + (ultimo ? ' com os dados até ' + dmy(ultimo) : '') + '.</p>', faltam = [], incompletos = [], devidos = [];
    if (!br3) h += painel('Bolsa no Brasil', V.b3 ? semExtrato('o imposto das suas vendas') : vazio('Envie os arquivos da B3 para ver o imposto das suas vendas. Compras e vendas digitadas não entram neste cálculo.', btEnviar));
    else {
      const declarado = {}; Object.keys(inf.custo).forEach((t) => { declarado[t] = { quantity: inf.custo[t][0], cost: inf.custo[t][1] }; });
      const B = I.brazilTax(b.ir.assets, b.ir.transactions, ano, hoje, declarado), meses = I.monthlyTax(B.sales, ano, hoje, { lossCommon: inf.prejuizo.comum, lossFii: inf.prejuizo.fii, paid: inf.darf }), R = I.incomeSheets(b.ir.assets, b.ir.transactions, ano);
      const venc = meses.filter((m) => m.status === 'vencido'), ab = meses.filter((m) => m.status === 'aberto'), sem = meses.filter((m) => m.unknown > 0), SIT = { sem: '—', pago: '<span class="delta gain">Pago</span>', aberto: 'A pagar', vencido: '<span class="delta loss">Vencido</span>' };
      incompletos = B.positions.filter((p) => p.start.quantity > 0 && (p.start.unknownQuantity > 1e-6 || p.declared)); faltam = incompletos.filter((p) => !p.declared); devidos = meses.filter((m) => m.darf > 0);
      const AV = ab.map((m) => '<li><b>DARF de ' + K.monthLabel(m.month) + ': ' + rs(m.darf - m.paid) + ', vence em ' + dmy(m.due) + '.</b> Código 6015.</li>');
      if (venc.length) AV.push('<li><b>' + (venc.length === 1 ? 'Um mês tem' : venc.length + ' meses têm') + ' imposto vencido sem pagamento informado: ' + rs(soma(venc, (m) => m.darf - m.paid)) + '.</b> Se você já pagou, informe abaixo. Se não, gere o DARF no Sicalc, da Receita, que calcula multa e juros.</li>');
      if (faltam.length) AV.push('<li>Falta o custo de ' + faltam.map((p) => esc(p.asset.ticker)).join(', ') + '.' + (sem.length ? ' Há ' + rs(soma(sem, (m) => m.unknown)) + ' em vendas fora do cálculo, então o imposto pode ser maior.' : '') + ' Informe abaixo o que está na declaração passada.</li>');
      const semCompra = b.positions.filter((p) => !b.ir.transactions.some((t) => t.asset_id === p.ticker && t.type === 'compra') && !B.positions.some((x) => x.asset.id === p.ticker));
      if (semCompra.length) AV.push('<li>Os arquivos não trazem a compra de ' + semCompra.map((p) => esc(p.ticker)).join(', ') + ', que por isso não está em Bens e direitos. Use o informe da corretora.</li>');
      if (V.feitos.size) AV.push('<li>As compras e vendas digitadas não entram no imposto: ' + [...V.feitos.keys()].map(esc).join(', ') + '. Envie os arquivos da B3 de novo.</li>');
      if (B.dayTrades.length) AV.push('<li>Há compra e venda no mesmo dia (' + B.dayTrades.map((t) => esc(t.replace(/(\d{4})-(\d\d)-(\d\d)$/, '$3/$2/$1'))).join(', ') + '). Day trade paga 20% e não está no cálculo.</li>');
      if (AV.length) h += '<section class="card panel alerts"><h2>Antes de usar os números</h2><ul>' + AV.join('') + '</ul></section>';
      const X = meses.filter((m) => m.stockSales || m.otherResult || m.fiiResult || m.tax), ult = meses.at(-1) || { lossCommon: 0, lossFii: 0 }, peq = (t) => '<small>' + t + '</small>';
      h += X.length ? tabela('Bolsa no Brasil, mês a mês', ['Mês', 'Vendas de ações', 'Resultado em ações', 'ETF, BDR e opções', 'FII', 'Imposto', 'Vencimento', 'Situação'], X.map((m) => [K.monthLabel(m.month) + (m.unknown > 0 ? peq('incompleto') : ''), rs(m.stockSales), rs(m.stockResult) + (m.exempt > 0 ? peq('isento') : ''), rs(m.otherResult), rs(m.fiiResult), '<b>' + rs(m.darf) + '</b>', m.darf ? dmy(m.due) : '—', SIT[m.status]]), '<span class="muted small">DARF 6015</span>')
        + '<dl class="card panel linha">' + det('Prejuízo a compensar em operações comuns', rs(ult.lossCommon)) + det('Prejuízo a compensar em FII', rs(ult.lossFii)) + '</dl>' : painel('Bolsa no Brasil, mês a mês', vazio('Nenhuma venda em ' + ano + '.'));
      h += formularioIR(ano, inf, devidos, incompletos, faltam.length);
      const cod = (p) => ({ acao_br: '03 · 01', fii: '07 · 03', bdr: '04 · 04', etf_br: p.category === 'renda_fixa' ? '07 · 08' : '07 · ETF' }[p.asset.class] || '04 · 02'), que = { acao_br: 'ações', fii: 'cotas do FII', bdr: 'BDRs', etf_br: 'cotas do ETF' };
      const texto = (p) => qtdX(p.end.quantity) + ' ' + (que[p.asset.class] || 'títulos') + ' ' + (p.asset.name && p.asset.name !== p.asset.ticker ? p.asset.name + ' (' + p.asset.ticker + ')' : p.asset.ticker) + (p.asset.cnpj ? ', CNPJ ' + p.asset.cnpj : '') + ', custodiados em (nome da sua corretora). Custo de aquisição: R$ ' + br(p.end.cost, 2) + '.';
      const bens = B.positions.filter((p) => p.asset.class !== 'outro' && [p.start, p.end].some((x) => x.cost > 0.005 || x.unknownQuantity > 1e-6)), inc = '<small>incompleto</small>';
      if (bens.length) h += tabela('Bens e direitos no Brasil', ['Ativo', 'Grupo e código', '31/12/' + (ano - 1), fim, 'Discriminação'], bens.map((p) => ['<b>' + esc(p.asset.ticker) + '</b>' + (p.asset.cnpj ? peq(esc(p.asset.cnpj)) : ''), cod(p), rs(p.start.cost) + (!p.declared && p.start.unknownQuantity > 1e-6 ? inc : ''), rs(p.end.cost) + (p.end.unknownQuantity > 1e-6 ? inc : ''), p.end.quantity > 0 ? copia(texto(p)) : '<span class="muted small">Zerado</span>']), '<span class="muted small">Pelo custo, não pelo valor de mercado</span>');
      const folha = (t, s, L) => '<details class="sheet"><summary><span>' + t + '<small>' + s + '</small></span><b>' + rs(soma(L, (r) => r.value)) + '</b></summary>' + L.map((r) => '<div class="cm-l dois"><span class="asset"><b>' + esc(r.asset.ticker) + '</b><small>' + esc(r.asset.cnpj || r.asset.name || '') + '</small></span><span>' + rs(r.value) + '</span></div>').join('') + '</details>', rf = B.sales.filter((s) => s.category === 'renda_fixa').length;
      h += '<section class="card table-card"><header><h2>Rendimentos</h2><span class="muted small">Confira com os informes de rendimentos</span></header>' + folha('Lucros e dividendos', 'Isentos, código 09', R.dividendos) + folha('Rendimentos de FII', 'Isentos, na linha Outros', R.fii) + folha('Juros sobre capital próprio (líquido)', 'Tributação exclusiva, código 10', R.jcp)
        + '<div class="sheet-row"><span>Lucro isento com ações<small>Isentos, código 20 (meses com vendas até R$ 20 mil)</small></span><b>' + rs(soma(meses, (m) => m.exempt)) + '</b></div><div class="sheet-row"><span>Tesouro, CDB e ETF de renda fixa<small>Tributação exclusiva, código 06. O imposto já foi retido: use o informe da corretora.</small></span><b>' + (rf ? plural(rf, 'resgate', 'resgates') : '—') + '</b></div></section>';
    }
    return h + (br3 ? '' : formularioIR(ano, inf, [], [], 0)) + exteriorIR(ano, inf, fim);
  };
  const qtdX = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 4 }), emReais = (v) => (v ? br(v, 2) : '');
  function formularioIR(ano, inf, devidos, incompletos, aberto) {
    if (esconde) return '';
    const campo = (n, r, v) => '<label>' + r + '<input name="' + esc(n) + '" inputmode="decimal" autocomplete="off" placeholder="0,00" value="' + emReais(v) + '"></label>';
    return '<details class="card group ir-dados"' + (aberto ? ' open' : '') + '><summary class="panel-summary"><h2>O que você informa</h2><span class="muted small">DARFs pagos e dados da declaração de ' + ano + '</span><span class="chevron">' + ico('seta') + '</span></summary><form class="panel ir-form" novalidate data-ano="' + ano + '">'
      + (devidos.length ? '<fieldset><legend>DARF pago, por mês da venda (R$, sem multa e juros)</legend><div class="fields">' + devidos.map((m) => campo('darf:' + m.month, K.monthLabel(m.month) + ' (devido ' + rs(m.darf) + ')', m.paid)).join('') + '</div></fieldset>' : '')
      + '<fieldset><legend>Prejuízo a compensar em 31/12/' + (ano - 1) + ' (R$)</legend><div class="fields">' + campo('prejuizo:comum', 'Ações, ETF, BDR e opções', inf.prejuizo.comum) + campo('prejuizo:fii', 'FII', inf.prejuizo.fii) + campo('prejuizo:exterior', 'Exterior', inf.prejuizo.exterior) + '</div></fieldset>'
      + (incompletos.length ? '<fieldset><legend>Posição em 31/12/' + (ano - 1) + ', como está em Bens e Direitos da declaração passada</legend><p class="muted small">São os ativos comprados antes de novembro de 2019, que os arquivos da B3 não alcançam.</p><div class="fields">' + incompletos.map((p) => '<div class="cost-field"><b>' + esc(p.asset.ticker) + '</b><label>Quantidade<input name="qtd:' + esc(p.asset.id) + '" inputmode="decimal" autocomplete="off" value="' + escreve(Math.round(p.start.quantity * 100) / 100) + '"></label>' + campo('custo:' + p.asset.id, 'Custo total (R$)', (inf.custo[p.asset.id] || [])[1]) + '</div>').join('') + '</div></fieldset>' : '')
      + '<div class="acoes"><button type="submit" class="primary"' + (exemplo ? ' disabled' : '') + '>Salvar e recalcular</button><span class="error" role="alert"></span><span class="muted" role="status"></span></div></form></details>';
  }
  function exteriorIR(ano, inf, fim) {
    const botao = exemplo ? '' : '<button type="button" data-fora="">Registrar operação</button>';
    if (!V.fora.length) return painel('Exterior', vazio('Comprou, vendeu ou recebeu dividendos lá fora? Registre em dólares. A conta usa o dólar de cada dia e estima os 15% que se paga uma vez por ano, na declaração.', botao));
    if (!taxas) return painel('Exterior', vazio('Sem internet para buscar o dólar de cada dia.'));
    const A = [...new Set(V.fora.map((o) => o[3]).filter(Boolean))].map((t) => ({ id: t, ticker: t, name: t, isin: null })), X = I.foreignTax(A, txFora(), taxas, ano, inf.prejuizo.exterior || 0), bloco = (t, c, L) => '<h3 class="sub-t">' + t + '</h3><div class="scroll"><table><thead><tr>' + c.map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + L.map((l) => '<tr>' + l.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    return '<section class="card table-card pinned fora"><header><h2>Exterior</h2>' + (botao || '<span class="muted small">15% uma vez por ano, na declaração</span>') + '</header><div class="exterior"><dl>' + det('Ganho em vendas', rs(soma(X.sales, (s) => s.gain))) + det('Juros e dividendos', rs(X.income.juros + X.income.dividendos)) + det('Base de cálculo', rs(X.base)) + det('Imposto estimado', rs(X.due)) + '</dl>'
      + (X.missingRates.length ? '<p class="error small">Sem o dólar de ' + X.missingRates.map(dmy).join(', ') + ': o cálculo está incompleto.</p>' : '') + '</div>'
      + (X.sales.length ? bloco('Vendas em ' + ano, ['Venda', 'Recebido', 'Recebido em R$', 'Custo em R$', 'Ganho'], X.sales.map((s) => ['<b>' + esc(s.assetId) + '</b><small>' + dmy(s.date) + '</small>', us(s.proceedsUsd), rs(s.proceeds), rs(s.cost), rs(s.gain)])) : '')
      + (X.positions.length ? bloco('Bens no exterior', ['Ativo', 'Quantidade', 'Custo em US$', fim, 'Discriminação'], X.positions.map((p) => ['<b>' + esc(p.asset.ticker) + '</b>', esconde ? '•••' : qtdX(p.quantity), us(p.usd), rs(p.brl), copia(qtdX(p.quantity) + ' ' + p.asset.ticker + ', custodiados em (nome da sua corretora). Custo: US$ ' + br(p.usd, 2) + ', convertido pela PTAX de venda das datas de compra: R$ ' + br(p.brl, 2) + '.')])) : '')
      + '<details class="sheet"><summary><span>Operações registradas</span><b>' + V.fora.length + '</b></summary><div class="envios">' + V.fora.map((o) => '<div class="ativo op"><div><span class="asset"><b>' + TIPOX[o[1]] + (o[3] ? ' ' + esc(o[3]) : '') + '</b><small>' + dmy(o[2]) + (o[4] ? ' · ' + (esconde ? '•••' : qtdX(o[4])) : '') + '</small></span><span>' + us(o[5]) + '</span></div>' + lapis('fora', o[0], TIPOX[o[1]] + ' de ' + dmy(o[2])) + '</div>').join('') + '</div></details></section>';
  }
  ABAS.mais = () => '<ul class="card menu">' + [['aporte', 'Próximo aporte', 'Divisão pelas suas metas e Carteira do mês', 'aporte'], ['ir', 'Imposto de renda', 'Declaração e DARF', 'ir'], ['proventos', 'Proventos', 'Dividendos, JCP, rendimentos e juros', 'proventos'], ['cambio', 'Câmbio', 'Envios para o exterior', 'cambio']].map((m) => '<li><a href="#' + m[0] + '">' + ico(m[3], 20) + '<span>' + m[1] + '<small>' + m[2] + '</small></span></a></li>').join('') + '</ul>';
  const semExtratoMov = () => vazio(V.b3 ? 'Envie a Movimentação da B3 para ver o que você recebeu, mês a mês.' : 'Informe a data das suas compras ou envie a Movimentação da B3 para ver o que você recebeu, mês a mês.', btEnviar);
  // no celular cabem cinco: as marcadas com 1 ficam dentro de "Mais"
  const TABS = [['resumo', 'Resumo'], ['carteira', 'Carteira'], ['rentabilidade', 'Rentabilidade', 'Rentab.'], ['proventos', 'Proventos', '', 1], ['aporte', 'Aporte', '', 1], ['metas', 'Metas'], ['cambio', 'Câmbio', '', 1], ['ir', 'IR', '', 1]];
  const aba = () => { const h = location.hash.slice(1); return Object.prototype.hasOwnProperty.call(ABAS, h) ? h : 'resumo'; };

  /* ---------- tela ---------- */
  function avisos() {
    const a = [], azul = (t) => a.push('<p class="aviso azul">' + t + '</p>'), am = (t) => a.push('<p class="aviso">' + t + '</p>'), L = V.L;
    if (exemplo) azul('Este é um exemplo. <button type="button" data-comecar>Começar a minha</button>');
    else if (loja.tipo === 'aparelho' && (L.length || V.ops.length || V.envios.length || V.fora.length)) azul('Sua carteira está só neste aparelho. Entre de graça para guardar e ver em qualquer lugar. <button type="button" data-entrar>Entrar grátis</button>');
    const so = noAparelhoSo(); if (!exemplo && loja.tipo === 'conta' && so) azul((so === 1 ? 'Há 1 ativo guardado' : 'Há ' + so + ' ativos guardados') + ' só neste aparelho. <button type="button" data-levar>Levar para a minha conta</button> <button type="button" data-descartar>Apagar do aparelho</button>');
    const velhos = exemplo ? [] : (le(ANTIGA) || []).filter((t) => typeof t === 'string' && PAPEL[t] && !L.some((l) => l.codigo === t));
    if (velhos.length) am('Falta a quantidade de: ' + velhos.map((t) => '<button type="button" data-novo="' + esc(t) + '">' + esc(t) + '</button>').join(' '));
    V.feitos.forEach((r) => {
      const p = r.pulo; if (!p) return; const n = Math.abs(p[1]), dados = (q, de) => 'data-pulo="' + esc([r.t, r.classe, p[0], q, de].join('|')) + '"';
      am('O preço de ' + esc(r.t) + ' ' + (p[1] > 0 ? 'caiu para perto de 1/' + n : 'ficou perto de ' + n + ' vezes maior') + ' em ' + dmy(p[0]) + '. ' + (p[1] > 0 ? 'Cada ação virou ' + n + '?' : 'Cada ' + n + ' viraram 1?') + ' <button type="button" ' + (p[1] > 0 ? dados(n, 1) : dados(1, n)) + '>Sim</button> <button type="button" ' + dados(1, 1) + '>Não</button> <button type="button" data-ajuste="' + esc(r.t) + '">Foi outra quantidade</button>');
    });
    const C = L.filter((l) => l.confere);
    if (C.length) am('O preço de ' + C.map((l) => esc(l.codigo)).join(', ') + ' mudou muito de um dia para o outro, o que costuma ser desdobramento ou grupamento. ' + (C.every((l) => l.b3) ? 'Envie a Posição de hoje da B3.' : 'Confira quantas você tem hoje e salve de novo.'));
    if (V.b3 && !V.b3.data && !exemplo) am('Falta a Posição da B3: sem ela, as quantidades saem só das compras e vendas enviadas. <button type="button" data-enviar>Enviar</button>');
    return a.join('');
  }
  function pinta() {
    monta(); graficos = [];
    const t = aba(), b = V.b3, tem = V.L.length || V.ops.length || V.caixa || V.envios.length || V.fora.length;
    const topo = '<div class="page-title"><h1>Minha carteira</h1><div class="acoes">' + (tem ? '<button type="button" data-esconder aria-pressed="' + esconde + '" aria-label="' + (esconde ? 'Mostrar valores' : 'Esconder valores') + '" title="' + (esconde ? 'Mostrar valores' : 'Esconder valores') + '">' + ico(esconde ? 'fechado' : 'olho') + '</button>' : '') + (exemplo ? '' : '<button type="button" data-enviar>' + ico('importar', 16) + '<span>Enviar<span class="wide-only"> arquivos da B3</span></span></button>' + (tem ? '<button type="button" class="primary" data-novo="">Adicionar</button>' : '')) + '</div></div>';
    if (!tem) { alvo.className = 'gc'; alvo.innerHTML = topo + avisos() + '<section class="card panel inicio"><h2>Tudo o que você investe em um lugar só</h2><p>Envie os arquivos da B3 ou digite o que você tem. Toque em uma ação para abrir a análise.</p><div class="acoes"><button type="button" class="primary" data-enviar>' + ico('importar', 16) + 'Enviar arquivos da B3</button><button type="button" data-novo="">Digitar um ativo</button><button type="button" data-exemplo>Ver um exemplo</button></div></section>'; return; }
    alvo.className = 'gc com-abas';
    alvo.innerHTML = topo + '<p class="muted small datas">' + [b && b.data && 'B3 em ' + dmy(b.data), 'Preços de ' + dmy(P.data)].filter(Boolean).join(' · ') + '</p><div class="tabbar"><nav aria-label="Partes da carteira">' + TABS.map((x) => '<a href="#' + x[0] + '"' + (x[3] ? ' class="wide-only"' : '') + (x[0] === t ? ' aria-current="page"' : '') + '>' + ico(x[0], 16) + (x[2] ? '<span class="wide-only">' + x[1] + '</span><span class="phone-only">' + x[2] + '</span>' : '<span>' + x[1] + '</span>') + '</a>').join('') + '<a href="#mais" class="phone-tab"' + (t === 'mais' || TABS.some((x) => x[0] === t && x[3]) ? ' aria-current="page"' : '') + '>' + ico('mais', 16) + '<span>Mais</span></a></nav></div>' + avisos() + ABAS[t]();
    if (Conta.pintarAviso) Conta.pintarAviso();
  }
  async function recarrega() { await busca(); pinta(); }
  const noAparelhoSo = () => { const g = aparelho(), x = g.extras || {}; return g.itens.length + new Set((x.ops || []).map((o) => o[1]).filter((t) => !g.itens.some((i) => i.codigo === t))).size || (x.envios || []).length + (x.ext || []).length; };
  window.addEventListener('hashchange', () => { pinta(); window.scrollTo(0, 0); });

  /* ---------- janelas ---------- */
  function janela(html, pronto) {
    const d = document.createElement('dialog'); d.className = 'gc mc-jan'; d.innerHTML = html; document.body.appendChild(d);
    const J = { d, ocupado: false, erro: (t) => { d.querySelector('.mc-erro').textContent = t || ''; }, fecha: () => { if (!J.ocupado) d.close(); } };
    J.faz = async (acao) => {
      const B = () => d.querySelectorAll('.mc-acao button');
      if (J.ocupado) return; J.ocupado = true; B().forEach((b) => { b.disabled = true; }); J.erro('');
      try { await acao(); J.ocupado = false; d.close(); await recarrega(); } catch (e) { J.ocupado = false; B().forEach((b) => { b.disabled = false; }); if (d.isConnected && d.open) J.erro(e instanceof TypeError ? 'Sem internet: nada foi salvo. Tente de novo.' : e.message); else falha(e); }
    };
    d.addEventListener('close', () => d.remove()); d.addEventListener('cancel', (ev) => { if (J.ocupado) ev.preventDefault(); });
    d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.closest('[data-fechar]')) J.fecha(); });
    pronto(J); d.showModal(); return J;
  }
  const cabJ = (t) => '<div class="mc-jt"><h2>' + t + '</h2><button type="button" data-fechar aria-label="Fechar">×</button></div>';
  /* ---------- compras e vendas digitadas ---------- */
  const gravaOps = async (f) => { const X = Object.assign({}, D.extras); X.ops = f(X.ops || []); if (!X.ops.length) delete X.ops; await Promise.all([mercado(), eventos()]); D = Object.assign(D, await loja.salvarDados({ extras: X }, D.versao)); };
  const baseDe = (t) => itens.find((i) => i.codigo === t) || null, acaoDe = (classe) => (classe === 'acao' ? 'ação' : classe === 'bdr' ? 'BDR' : 'cota');
  // primeira venda que passa do que a pessoa tinha, com a lista de operações e a base como ficariam
  const passaDe = (t, ops, base) => {
    const E = window.EVENTOS, e = RAIZ[t.slice(0, 4)], site = E.ajustes[t] || (CLASSES[t] === 'acao' && e && E.ajustes[e.ticker]) || null;
    return X2.papel(t, ops.filter((o) => o[1] === t), base ? { q: base.quantidade, pm: base.preco_medio, em: (base.atualizado_em || hojeReal()).slice(0, 10) } : null, site, null, hojeReal()).falta;
  };
  const precoPerto = (t, d) => { const s = window.MERCADO.papeis[t]; if (!s) return null; const S = serie(s, window.MERCADO.meses).filter(([m]) => m <= d.slice(0, 7)).slice(-2).filter(([m]) => Date.parse(d) - Date.parse(m + '-01') < 75 * 864e5).map((x) => +x[1]); return S.length ? S : null; };
  const linhaOp = (o) => '<div class="ativo op"><div><span class="asset"><b>' + (o[3] === 'ajuste' ? 'Desdobramento' : o[3] === 'compra' ? 'Compra' : 'Venda') + ' ' + esc(o[1]) + '</b><small>' + dmy(o[4]) + ' · ' + (o[3] === 'ajuste' ? (o[5] === o[6] ? 'não houve' : qtdX(o[6]) + ' → ' + qtdX(o[5])) : (esconde ? '•••' : qtdX(o[5])) + ' × ' + rs(o[6])) + '</small></span><span>' + (o[3] === 'ajuste' ? '' : rs(o[5] * o[6])) + '</span></div>' + lapis('op', o[0], 'operação de ' + dmy(o[4])) + '</div>';
  const emOrdem = (L) => [...L].sort((a, b) => b[4].localeCompare(a[4]));
  const listaOps = () => (V.ops.length ? '<section class="card table-card"><details class="sheet"><summary><span>Compras e vendas digitadas</span><b>' + V.ops.length + '</b></summary><div class="envios">' + emOrdem(V.ops).map(linhaOp).join('') + '</div></details></section>' : '');
  function doAtivo(t) {                                // o ativo que tem compras com data: tudo o que foi digitado dele
    const r = V.feitos.get(t), b = r.base, site = r.mudou.filter((m) => !r.ops.some((o) => o[3] === 'ajuste' && Math.abs(Date.parse(o[4]) - Date.parse(m[0])) < 2 * 864e5));
    janela('<div>' + cabJ(esc(t)) + '<dl class="figures">' + det('Hoje', esconde ? '•••' : qtdX(r.quantidade)) + det('Preço médio', r.pm ? rs(r.pm) : '—') + '</dl><div class="envios lista-op">'
      + emOrdem(r.ops.concat(site.map((m) => ['', t, '', 'site', m[0], m[1]]))).map((o) => (o[3] === 'site' ? '<div class="ativo op"><div><span class="asset"><b>' + (o[5] < 1 ? 'Grupamento' : o[5] < 1.5 ? 'Bonificação' : 'Desdobramento') + '</b><small>' + dmy(o[4]) + ' · ' + (o[5] < 1 ? qtdX(Math.round(1e4 / o[5]) / 1e4) + ' → 1' : '1 → ' + qtdX(o[5])) + '</small></span><span class="muted">Automático</span></div><span class="sem"></span></div>' : linhaOp(o))).join('')
      + (b && r.semData > 1e-6 ? '<div class="ativo op"><div><span class="asset"><b>Sem data</b><small>' + (esconde ? '•••' : qtdX(b.quantidade)) + (b.preco_medio ? ' × ' + rs(b.preco_medio) : '') + '</small></span><span>' + (b.preco_medio ? rs(b.quantidade * b.preco_medio) : '') + '</span></div>' + lapis('base', t, t + ' sem data') + '</div>' : '')
      + '</div><p class="mc-erro" role="alert"></p><div class="mc-acao"><button type="button" class="primary" data-mais>Nova compra ou venda</button><button type="button" class="perigo" data-remover>Remover</button></div>' + (window.EVENTOS.ajustes[t] ? '' : '<p class="centro"><button type="button" class="link" data-desdobra>Houve desdobramento ou grupamento?</button></p>') + '</div>', (J) => {
      J.d.addEventListener('click', (ev) => {
        const q = ev.target.closest('button'); if (!q || J.ocupado) return; const s = q.dataset;
        if ('op' in s) { J.fecha(); abreOp(s.op); } else if ('base' in s) { J.fecha(); ficha(b); } else if ('mais' in s) { J.fecha(); ficha(null, t); } else if ('desdobra' in s) { J.fecha(); desdobra(t); } else if ('remover' in s && confirm('Remover ' + t + ' da sua carteira, com todas as compras e vendas?')) J.faz(async () => { await gravaOps((L) => L.filter((o) => o[1] !== t)); if (b) await loja.remover(b.id); });
      });
    });
  }
  function abreOp(id) { const o = opsDe(D).find((x) => x[0] === id); if (o) { if (o[3] === 'ajuste') desdobra(o[1], o); else ficha(null, o[1], null, o); } }
  const datas = ' min="' + X2.MIN + '" max="' + hojeReal() + '"', dataOp = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) && v >= X2.MIN && v <= hojeReal() ? v : null);
  function desdobra(t, o) {
    const classe = (V.feitos.get(t) || {}).classe || CLASSES[t] || 'acao';
    janela('<form novalidate>' + cabJ('Desdobramento de ' + esc(t)) + '<label>Primeiro dia com a nova quantidade<input name="data" type="date"' + datas + ' value="' + esc(o ? o[4] : '') + '"></label><div class="mc-dois"><label>Cada<input name="de" inputmode="decimal" autocomplete="off" placeholder="1" value="' + (o ? escreve(o[6]) : '1') + '"></label><label>Virou<input name="para" inputmode="decimal" autocomplete="off" placeholder="10" value="' + (o ? escreve(o[5]) : '') + '"></label></div><p class="mc-erro" role="alert"></p><div class="mc-acao"><button type="submit" class="primary">Salvar</button>' + (o ? '<button type="button" class="perigo" data-remover>Remover</button>' : '') + '</div></form>', (J) => {
      const f = J.d.querySelector('form'), guarda = (nova) => { const L = opsDe(D).filter((x) => !o || x[0] !== o[0]).concat(nova ? [nova] : []), ruim = passaDe(t, L, baseDe(t)); if (ruim) { J.erro('Assim, a venda de ' + dmy(ruim) + ' passa do que você tinha.'); return; } J.faz(() => gravaOps((A) => A.filter((x) => !o || x[0] !== o[0]).concat(nova ? [nova] : []))); };
      f.addEventListener('input', () => J.erro(''));
      f.addEventListener('submit', (ev) => { ev.preventDefault(); const d = dataOp(f.elements.data.value), de = numero(f.elements.de.value), para = numero(f.elements.para.value); if (!d) J.erro('Confira a data.'); else if (!de || !para || de > 1e5 || para > 1e5) J.erro('Digite quantas viraram quantas.'); else guarda([o ? o[0] : novoId(), t, classe, 'ajuste', d, para, de]); });
      J.d.addEventListener('click', (ev) => { if (ev.target.closest('[data-remover]') && confirm('Remover este desdobramento?')) guarda(null); });
    });
  }
  const TIPOS = [['b3', 'Na bolsa'], ['renda_fixa', 'Renda fixa'], ['exterior', 'Exterior'], ['outro', 'Outro']];
  // item: o que está guardado sem data; doB3: linha do extrato, só o preço médio é digitado; op: compra ou venda com data
  function ficha(item, codigo, doB3, op) {
    let conferido = '', tipo = item && !NA_BOLSA.includes(item.classe) ? item.classe : 'b3', papel = item && item.codigo ? item.codigo : codigo || '';
    const dica = { renda_fixa: 'Ex.: Tesouro IPCA+ 2035', exterior: 'Ex.: VWRA', outro: 'Ex.: Reserva' };
    janela('<form novalidate>' + cabJ(item || doB3 || op ? 'Editar' : 'Adicionar') + (item || doB3 || op ? '' : '<div class="mc-tipos" role="radiogroup" aria-label="Tipo de ativo">' + TIPOS.map((t) => '<label><input type="radio" name="tipo" value="' + t[0] + '"' + (t[0] === tipo ? ' checked' : '') + '><span>' + t[1] + '</span></label>').join('') + '</div>')
      + '<div data-b3><label>Código ou nome<input name="papel" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Ex.: PETR4"' + (item || doB3 || op ? ' readonly' : '') + '></label><div class="mc-sug" hidden></div>' + (item || doB3 ? '' : '<div class="mc-tipos dois" role="radiogroup" aria-label="Compra ou venda">' + [['compra', 'Compra'], ['venda', 'Venda']].map((x) => '<label><input type="radio" name="mov" value="' + x[0] + '"' + (x[0] === (op ? op[3] : 'compra') ? ' checked' : '') + '><span>' + x[1] + '</span></label>').join('') + '</div>') + '<div class="mc-dois"><label>Quantidade' + (doB3 ? ' <small>da B3</small>' : '') + '<input name="quantidade" inputmode="decimal" autocomplete="off" placeholder="100"' + (doB3 ? ' readonly' : '') + '></label><label>' + (item || doB3 ? 'Preço médio' : 'Preço de cada') + ' <small data-opc>' + (doB3 && doB3.pm && !(item && item.preco_medio) ? 'calculado' : 'opcional') + '</small><input name="preco_medio" inputmode="decimal" autocomplete="off" placeholder="32,50"></label></div>' + (doB3 ? '' : '<label>Data da compra <small data-opd>opcional</small><input name="data" type="date"' + datas + ' value="' + esc(op ? op[4] : '') + '"></label>') + '</div>'
      + '<div data-valor><label>Nome<input name="nome" maxlength="80" autocomplete="off"></label><label>Valor hoje, em reais<input name="valor_informado" inputmode="decimal" autocomplete="off" placeholder="5.000,00"></label></div>'
      + '<p class="mc-conta" role="status"></p><p class="mc-erro" role="alert"></p><div class="mc-acao"><button type="submit" class="primary">Salvar</button>' + ((item && !doB3) || op ? '<button type="button" class="perigo" data-remover>Remover</button>' : '') + '</div>' + (item && !doB3 && item.codigo ? '<p class="centro"><button type="button" class="link" data-mais>Registrar outra compra ou venda</button></p>' : '') + '</form>', (J) => {
      const d = J.d, f = d.querySelector('form'), el = f.elements, sug = d.querySelector('.mc-sug'), erro = J.erro;
      const preenche = (i) => { el.quantidade.value = escreve(i.quantidade); el.preco_medio.value = escreve(i.preco_medio && Math.round(i.preco_medio * 1e4) / 1e4); el.nome.value = i.codigo ? '' : i.nome; el.valor_informado.value = escreve(i.valor_informado); };
      const mostra = () => { const b = tipo === 'b3'; d.querySelector('[data-b3]').hidden = !b; d.querySelector('[data-valor]').hidden = b; if (!b) el.nome.placeholder = dica[tipo]; previa(); };
      const mov = () => (item || doB3 ? 'compra' : el.mov.value), rotulos = () => {
        if (!el.data) return; const v = mov() === 'venda', c = el.data.value, r = el.data.closest('label');
        r.firstChild.data = v ? 'Data da venda ' : 'Data da compra '; r.querySelector('small').textContent = op ? '' : c ? 'entra na rentabilidade' : 'opcional'; if (!item) d.querySelector('[data-opc]').textContent = c || v ? '' : 'opcional';
      };
      const previa = () => { rotulos(); const p = PAPEL[papel], q = numero(el.quantidade.value), v = numero(el.valor_informado.value); d.querySelector('.mc-conta').textContent = tipo !== 'b3' ? (v != null ? 'Valor: R$ ' + br(v, 2) : '') : !p ? '' : nomeDe(papel, p.classe) + ': ' + (q ? br(q, q % 1 ? 2 : 0) + ' × R$ ' + br(p.preco, 2) + ' = R$ ' + br(q * p.preco, 2) : 'R$ ' + br(p.preco, 2) + ' cada'); };
      const limpo = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
      const escolhe = (t) => {
        papel = t; el.papel.value = t; sug.hidden = true; erro('');
        const ja = !item && V.L.find((l) => l.codigo === t);
        if (ja && ja.b3) { J.fecha(); edita(ja); return; }
        previa(); el.quantidade.focus();
      };
      function sugere() {
        const q = limpo(el.papel.value).replace(/^([A-Z0-9]{4}\d{1,2})F$/, '$1'); papel = PAPEL[q] ? q : '';
        const acha = q.length < 2 ? [] : P.linhas.map((l) => l[0]).filter((t) => t.startsWith(q) || limpo(nomeDe(t, PAPEL[t].classe)).includes(q)).sort((a, b) => b.startsWith(q) - a.startsWith(q) || !!empresa(b, CLASSES[b]) - !!empresa(a, CLASSES[a]) || a.localeCompare(b)).slice(0, 6);
        sug.hidden = !acha.length || (acha[0] === q && acha.length === 1);
        sug.innerHTML = acha.map((t) => '<button type="button" data-t="' + esc(t) + '"><b>' + esc(t) + '</b><span>' + esc(nomeDe(t, PAPEL[t].classe)) + '</span></button>').join(''); previa();
      }
      if (doB3) { papel = doB3.codigo; preenche({ codigo: papel, quantidade: doB3.quantidade, preco_medio: doB3.pm }); el.papel.value = papel; } else if (item) { preenche(item); el.papel.value = papel; } else if (op) { el.papel.value = papel; el.quantidade.value = escreve(op[5]); el.preco_medio.value = escreve(op[6]); } else if (papel) el.papel.value = papel;
      mostra();
      f.addEventListener('input', (ev) => { erro(''); if (ev.target.name === 'tipo') { tipo = ev.target.value; mostra(); } else if (ev.target.name === 'papel') sugere(); else previa(); });
      sug.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) escolhe(b.dataset.t); });
      el.papel.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !sug.hidden) { ev.preventDefault(); const b = papel || (sug.querySelector('button') || { dataset: {} }).dataset.t; if (b) escolhe(b); } });
      d.addEventListener('click', (ev) => { if (ev.target.closest('[data-mais]')) { const t = item.codigo; J.fecha(); ficha(null, t); return; } if (!ev.target.closest('[data-remover]')) return;
        if (op) { const ruim = passaDe(papel, opsDe(D).filter((o) => o[0] !== op[0]), baseDe(papel)); if (ruim) erro('A venda de ' + dmy(ruim) + ' depende desta compra. Remova a venda antes.'); else if (confirm('Remover esta ' + op[3] + '?')) J.faz(() => gravaOps((L) => L.filter((o) => o[0] !== op[0]))); return; }
        if (item.codigo && V.feitos.has(item.codigo)) { const ruim = passaDe(papel, opsDe(D), null); if (ruim) { erro('A venda de ' + dmy(ruim) + ' depende desta quantidade. Remova a venda antes.'); return; } }
        if (confirm('Remover ' + (item.codigo || item.nome) + (item.codigo && V.feitos.has(item.codigo) ? ' sem data' : '') + ' da sua carteira?')) J.faz(() => loja.remover(item.id)); });
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); if (J.ocupado) return; let novo;
        if (tipo === 'b3') {
          if (!papel) { erro('Escolha um código da lista.'); return; }
          if (!item && !doB3 && V.L.some((l) => l.codigo === papel && l.b3)) { escolhe(papel); return; }      // veio da B3: só o preço médio é digitado
          const q = numero(el.quantidade.value), pmT = el.preco_medio.value.trim(), pm = pmT ? numero(pmT) : null;
          if (!q || q > 1e10) { erro('Digite a quantidade.'); return; }
          if (pmT && (!pm || pm > 1e7)) { erro('Confira o preço.'); return; }
          const dT = el.data ? el.data.value : '', quer = mov(), ja = baseDe(papel);
          if (el.data && el.data.validity.badInput) { erro('Confira a data.'); return; }
          if (dT || op) {
            const dia = dataOp(dT); if (!dia) { erro(!dT ? 'Informe a data.' : dT < X2.MIN && dT > '1950' ? 'O site calcula a partir de 2016. Para compras mais antigas, deixe sem data.' : 'Confira a data.'); return; }
            if (!pm) { erro('Com a data, digite também o preço de cada ' + acaoDe(CLASSES[papel]) + '.'); return; }
            const t = papel, classe = op ? op[2] : item ? item.classe : PAPEL[t].classe, nova = [op ? op[0] : novoId(), t, classe, quer, dia, q, pm], chave = [t, dia, pm].join();
            try { J.ocupado = true; await Promise.all([mercado(), eventos()]); } catch (e) { erro('Sem internet: nada foi salvo. Tente de novo.'); return; } finally { J.ocupado = false; }
            if (!J.d.open) return;
            const L = opsDe(D).filter((o) => !op || o[0] !== op[0]).concat([nova]), base = item ? null : ja, ruim = passaDe(t, L, base);
            if (ruim) { erro(quer === 'venda' && ruim === dia ? 'Em ' + dmy(ruim) + ' você não tinha tudo isso de ' + t + '. Registre antes a compra.' : 'Assim, a venda de ' + dmy(ruim) + ' passa do que você tinha.'); return; }
            const perto = precoPerto(t, dia);
            if (perto && conferido !== chave && perto.every((x) => pm / x > 1.5 || pm / x < 1 / 1.5)) { conferido = chave; erro('Nessa época, ' + t + ' custava perto de R$ ' + br(perto.at(-1), 2) + '. Digite a quantidade e o preço como foram no dia: desdobramentos depois disso ' + (window.EVENTOS.ajustes[t] ? 'entram sozinhos' : 'são registrados à parte') + '. Se está certo, toque em Salvar de novo.'); return; }
            J.faz(async () => {
              await gravaOps((A) => A.filter((o) => o[0] !== nova[0]).concat([nova]));
              if (item) try { await loja.remover(item.id); } catch (e) { await gravaOps((A) => A.filter((o) => o[0] !== nova[0])).catch(() => {}); throw e; }      // a data foi dada ao que não tinha: troca um pelo outro
            });
            return;
          }
          if (quer === 'venda') {                      // sem data: só diminui o que também não tem data
            if (!ja || ja.quantidade < q - 1e-9) { erro(ja ? 'Você tem ' + br(ja.quantidade, ja.quantidade % 1 ? 2 : 0) + ' sem data. Confira a quantidade ou informe a data da venda.' : 'Informe a data da venda.'); return; }
            const resto = Math.round((ja.quantidade - q) * 1e8) / 1e8, dep = Object.assign({}, ja, { quantidade: resto }), ruim = V.feitos.has(papel) && passaDe(papel, opsDe(D), resto ? dep : null);
            if (ruim) { erro('Assim, a venda de ' + dmy(ruim) + ' passa do que você tinha.'); return; }
            J.faz(() => (resto ? loja.salvar(dep) : loja.remover(ja.id))); return;
          }
          if (!item && !doB3 && ja) { erro('Você já tem ' + br(ja.quantidade, ja.quantidade % 1 ? 2 : 0) + ' de ' + papel + ' sem data. Informe a data desta compra ou ajuste o total pelo lápis do ativo.'); return; }
          if (item && V.feitos.has(papel)) { const ruim = passaDe(papel, opsDe(D), Object.assign({}, item, { quantidade: q })); if (ruim) { erro('Assim, a venda de ' + dmy(ruim) + ' passa do que você tinha.'); return; } }
          if (doB3 && !pm) { if (item) J.faz(() => loja.remover(item.id)); else J.fecha(); return; }      // sem preço digitado, vale o calculado
          const classe = item ? item.classe : doB3 ? doB3.classe : PAPEL[papel].classe;
          novo = { classe, codigo: papel, nome: item ? item.nome : nomeDe(papel, classe).slice(0, 80), quantidade: q, preco_medio: pm, valor_informado: null };
        } else {
          const nome = el.nome.value.trim(), v = numero(el.valor_informado.value);
          if (!nome) { erro('Digite um nome.'); return; }
          if (v == null || v > 1e11) { erro('Digite o valor em reais.'); return; }
          novo = { classe: tipo, codigo: null, nome, quantidade: null, preco_medio: null, valor_informado: v };
        }
        J.faz(() => loja.salvar(Object.assign(item ? { id: item.id } : {}, novo)));
      });
      setTimeout(() => (doB3 ? el.preco_medio : item || papel ? (tipo === 'b3' ? el.quantidade : el.valor_informado) : el.papel).focus(), 0);
    });
  }
  // envios e operações lá fora: uma lista em extras; muda uma linha e salva por cima da versão lida
  const novaData = () => { const h = hojeReal(); return ' max="' + h + '" min="2010-01-08"'; };
  function registro(lista, id, titulo, corpo, ler) {
    const atual = ((D.extras || {})[lista] || []).find((x) => x[0] === id);
    janela('<form novalidate>' + cabJ(titulo) + corpo(atual || []) + '<p class="mc-erro" role="alert"></p><div class="mc-acao"><button type="submit" class="primary">Salvar</button>' + (atual ? '<button type="button" class="perigo" data-remover>Remover</button>' : '') + '</div></form>', (J) => {
      const f = J.d.querySelector('form'), salva = (linha) => J.faz(async () => { const X = Object.assign({}, D.extras); X[lista] = (X[lista] || []).filter((x) => x[0] !== id).concat(linha ? [linha] : []); D = Object.assign(D, await loja.salvarDados({ extras: X }, D.versao)); });
      f.addEventListener('input', () => J.erro(''));
      f.addEventListener('submit', (ev) => { ev.preventDefault(); const r = ler(f.elements); if (typeof r === 'string') J.erro(r); else salva([id || novoId()].concat(r)); });
      J.d.addEventListener('click', (ev) => { if (ev.target.closest('[data-remover]') && confirm('Remover este registro?')) salva(null); });
    });
  }
  const data = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) && v >= '2010-01-08' && v <= hojeReal() ? v : null), valor = (v) => { const n = numero(v); return n && n <= 1e10 ? n : null; };
  const envio = (id) => registro('envios', id, id ? 'Editar envio' : 'Registrar envio', (a) => '<label>Data<input name="data" type="date"' + novaData() + ' value="' + esc(a[1] || '') + '"></label><div class="mc-dois"><label>Saiu em reais<input name="reais" inputmode="decimal" autocomplete="off" placeholder="5.000,00" value="' + emReais(a[2]) + '"></label><label>Chegou em dólares<input name="dolares" inputmode="decimal" autocomplete="off" placeholder="900,00" value="' + emReais(a[3]) + '"></label></div>',
    (el) => { const d = data(el.data.value), r = valor(el.reais.value), u = valor(el.dolares.value); return !d ? 'Confira a data.' : !r ? 'Digite quanto saiu em reais.' : !u ? 'Digite quanto chegou em dólares.' : r / u < 1.4 || r / u > 15 ? 'Confira os valores: a taxa daria R$ ' + br(r / u, 2) + ' por dólar.' : [d, r, u]; });
  function operacao(id) {
    registro('ext', id, id ? 'Editar operação' : 'Operação no exterior', (a) => '<label>Tipo<select name="tipo">' + Object.keys(TIPOX).map((t) => '<option value="' + t + '"' + (a[1] === t ? ' selected' : '') + '>' + TIPOX[t] + '</option>').join('') + '</select></label><label>Data<input name="data" type="date"' + novaData() + ' value="' + esc(a[2] || '') + '"></label><div class="mc-dois"><label>Código do ativo<input name="ativo" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="VWRA" value="' + esc(a[3] || '') + '"></label><label>Quantidade<input name="qtd" inputmode="decimal" autocomplete="off" placeholder="10" value="' + escreve(a[4] || null) + '"></label></div><label>Valor total em dólares<input name="usd" inputmode="decimal" autocomplete="off" placeholder="1.500,00" value="' + emReais(a[5]) + '"></label>',
      (el) => {
        const t = el.tipo.value, d = data(el.data.value), at = el.ativo.value.trim().toUpperCase(), neg = t === 'compra' || t === 'venda', q = neg ? valor(el.qtd.value) : 0, u = valor(el.usd.value);
        if (!d) return 'Confira a data.'; if (neg && !at) return 'Digite o código do ativo.'; if (neg && !q) return 'Digite a quantidade.'; if (!u) return 'Digite o valor em dólares.';
        // nenhuma venda pode passar do que havia na data
        const L = ((D.extras || {}).ext || []).filter((x) => x[0] !== id && x[3] === at).concat(neg ? [['', t, d, at, q, u]] : []).sort((x, y) => x[2].localeCompare(y[2]) || (x[1] === 'venda') - (y[1] === 'venda')); let tem = 0;
        for (const x of L) { tem += x[1] === 'compra' ? x[4] : x[1] === 'venda' ? -x[4] : 0; if (tem < -1e-6) return 'Em ' + dmy(x[2]) + ' a venda passa do que você tinha de ' + at + '. Registre antes a compra.'; }
        return [t, d, at, q, u];
      });
  }
  const edita = (l) => (l.feito ? doAtivo(l.codigo) : ficha(l.id ? itens.find((i) => i.id === l.id) : null, null, l.b3 ? l : null));

  /* ---------- arquivos da B3 ---------- */
  function enviar() {
    if (loja.tipo !== 'conta') { Conta.abrirEntrar('login'); return; }
    janela('<div>' + cabJ('Enviar arquivos da B3') + '<div data-passo><ol class="passos"><li>Entre em <a href="https://www.investidor.b3.com.br" target="_blank" rel="noopener noreferrer">investidor.b3.com.br</a> com a sua conta.</li><li>Em Extratos, baixe em Excel: <b>Posição</b>, <b>Negociação</b> e <b>Movimentação</b>. As duas últimas, desde novembro de 2019.</li><li>Escolha todos os arquivos aqui, sem mudar o nome.</li></ol><label class="solta">Escolher arquivos<input type="file" multiple accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label><p class="muted small">A leitura é feita no seu aparelho: o arquivo não é enviado. Depois você confere e só então salva.</p></div><p class="mc-erro" role="alert"></p></div>', (J) => {
      const passo1 = J.d.querySelector('[data-passo]'), ent = J.d.querySelector('input');
      ent.addEventListener('change', async () => {
        const F0 = [...ent.files]; if (!F0.length) return; J.erro(''); J.ocupado = true; ent.disabled = true;
        try {
          await mercado();
          const L = [];
          for (const f of F0) {
            if (f.size > 15e6) throw new Error(f.name + ': o arquivo é grande demais.');
            try { L.push(await K.parseB3File(f.name, new Uint8Array(await f.arrayBuffer()))); } catch (e) { throw new Error(e.message.startsWith(f.name) ? e.message : f.name + ': ' + e.message); }
          }
          const r = K.juntar(D.b3, L, CLASSES);
          r.dados.tem = Object.assign({}, (D.b3 || {}).tem, L.some((a) => a.kind === 'negociacao') ? { neg: 1 } : {}, L.some((a) => a.kind === 'movimentacao') ? { mov: 1 } : {});
          J.ocupado = false; confere(J, passo1, r);
        } catch (e) { J.ocupado = false; ent.disabled = false; ent.value = ''; J.erro(e instanceof TypeError && e.message === 'rede' ? 'Sem internet. Tente de novo.' : e.message); }
      });
    });
  }
  function confere(J, alvoP, r) {
    const antes = new Map((D.b3 && D.b3.posicao ? D.b3.posicao.itens : []).map((i) => [i[0], i[1]])), agora = new Map((r.dados.posicao ? r.dados.posicao.itens : []).map((i) => [i[0], i[1]])), q = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const novos = [...agora].filter((x) => !antes.has(x[0])), mudou = [...agora].filter((x) => antes.has(x[0]) && Math.abs(antes.get(x[0]) - x[1]) > 0.005), sumiu = [...antes].filter((x) => !agora.has(x[0]));
    const mao = r.dados.posicao ? itens.filter((i) => (i.codigo ? !agora.has(i.codigo) : i.classe === 'renda_fixa')) : [];
    const lista = (t, L, f) => (L.length ? '<details' + (L.length <= 6 ? ' open' : '') + '><summary><b>' + t + '</b> ' + L.length + '</summary><ul>' + L.map((x) => '<li><b>' + esc(x[0]) + '</b><span>' + f(x) + '</span></li>').join('') + '</ul></details>' : '');
    const passa = [...new Set(opsDe(D).map((o) => o[1]))].filter((t) => agora.has(t));
    const nada = !r.novos && !novos.length && !mudou.length && !sumiu.length && !r.posicaoNova;
    alvoP.innerHTML = '<div class="resumo-b3"><p>' + (r.dados.posicao && r.posicaoNova ? '<b>Posição de ' + dmy(r.dados.posicao.data) + ':</b> ' + plural(agora.size, 'ativo', 'ativos') + '.<br>' : '') + (r.lidos ? '<b>Histórico:</b> ' + plural(r.lidos, 'lançamento lido', 'lançamentos lidos') + ', ' + plural(r.novos, 'novo', 'novos') + '.' : '') + (nada ? ' Nada mudou.' : '') + '</p>'
      + lista('Entraram', novos, (x) => q(x[1])) + lista('Mudaram', mudou, (x) => q(antes.get(x[0])) + ' → ' + q(x[1])) + lista('Saíram', sumiu, (x) => q(x[1]))
      + (r.posicaoVelha ? '<p class="aviso">A Posição enviada é mais antiga que a guardada, de ' + dmy(r.dados.posicao.data) + '. Ficou valendo a mais nova.</p>' : '') + r.avisos.map((a) => '<p class="aviso">' + esc(a) + '</p>').join('') + (passa.length ? '<p class="aviso">Você digitou compras e vendas de ' + passa.map(esc).join(', ') + '. Para ' + (passa.length === 1 ? 'esse ativo' : 'esses ativos') + ', passam a valer os dados da B3.</p>' : '')
      + (mao.length ? '<fieldset><legend>Você digitou estes ativos, e eles não batem com a lista da B3. Marque os que devem sair, para não contar duas vezes.</legend>' + mao.map((i) => '<label class="marca"><input type="checkbox" value="' + esc(i.id) + '"><span>' + esc(i.codigo || i.nome) + '</span></label>').join('') + '</fieldset>' : '') + '</div><div class="mc-acao"><button type="button" class="primary" data-salvar>Salvar na minha carteira</button></div>';
    alvoP.querySelector('[data-salvar]').onclick = () => J.faz(async () => {
      const fora = [...alvoP.querySelectorAll('input:checked')].map((x) => x.value);
      D = Object.assign(D, await loja.salvarDados({ b3: r.dados }, D.versao));
      for (const id of fora) await loja.remover(id);
    });
  }

  /* ---------- exemplo ---------- */
  function fazExemplo() {                              // compras inventadas, com os preços de verdade de cada mês
    const MC = window.MERCADO, meses = MC.meses.slice(-37), lanc = [], qt = {}, L = [['PETR4', 12, 'acao_br', 0.012], ['VALE3', 6, 'acao_br', 0.008], ['TAEE11', 10, 'acao_br', 0.008], ['KNRI11', 2, 'fii', 0.007], ['IVVB11', 1, 'etf_br', 0]].filter((x) => MC.papeis[x[0]] && PAPEL[x[0]]);
    L.forEach(([t, q, , prov]) => { const s = new Map(serie(MC.papeis[t], MC.meses)); qt[t] = 0; meses.forEach((m, i) => { const p = +s.get(m); if (!p) return; if (prov && qt[t] && (t === 'KNRI11' || i % 3 === 0)) lanc.push(['p' + t + m, t, t === 'KNRI11' ? 'rendimento' : 'dividendo', '', m + '-15', 0, null, Math.round(qt[t] * p * prov * (t === 'KNRI11' ? 1 : 2) * 100) / 100]); lanc.push(['c' + t + m, t, 'compra', '', m + '-10', q, p, -q * p]); qt[t] += q; if (i === 32 && (t === 'VALE3' || t === 'IVVB11')) { const v = Math.floor(qt[t] / 2); lanc.push(['v' + t + m, t, 'venda', '', m + '-20', -v, p * 1.05, v * p * 1.05]); qt[t] -= v; } }); });
    const dia = (m, n) => m + '-' + n, ptax = (d) => I.rateOn(taxas, d), envios = meses.slice(-12).map((m, i) => ['e' + i, dia(m, '05'), 1500, Math.round(1500 / (ptax(dia(m, '05')).sell * 1.013) * 100) / 100]), ext = envios.map((e, i) => ['o' + i, 'compra', dia(e[1].slice(0, 7), '08'), 'VWRA', 1.8, Math.round(e[3] * 99) / 100]).concat([['d1', 'dividendo', dia(meses[35], '15'), 'VWRA', 0, 21.4], ['s1', 'venda', dia(meses[35], '18'), 'VWRA', 4, 690]]).filter((o) => o[2] <= P.data);
    const ativos = {}; L.forEach((x) => { ativos[x[0]] = [PAPEL[x[0]].nome, x[2]]; });
    exemplo = { b3: { v: 1, ativos, lanc, tem: { neg: 1, mov: 1 }, posicao: { data: P.data, itens: L.map((x) => [x[0], qt[x[0]], PAPEL[x[0]].preco, 0]) } }, itens: [{ id: 'x1', classe: 'renda_fixa', nome: 'Tesouro Selic', valor_informado: 12000, atualizado_em: P.data }, { id: 'x2', classe: 'exterior', nome: 'VWRA', valor_informado: 15000, atualizado_em: P.data }], metas: { caixa: 2000, metas: { acao: 0.45, fii: 0.1, etf: 0.1, renda_fixa: 0.15, exterior: 0.2 } }, extras: { envios: envios.filter((e) => e[1] <= P.data), ext } };
  }

  /* ---------- cliques ---------- */
  alvo.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b || !alvo.contains(b)) return;
    const s = b.dataset;
    if ('esconder' in s) { esconde = !esconde; grava(ESCONDER, esconde ? 1 : null); pinta(); }
    if ('novo' in s) ficha(null, s.novo);
    if ('enviar' in s && !exemplo) enviar();
    if ('editar' in s) { const l = V.L.find((x) => x.titulo === s.editar); if (l) edita(l); }
    if ('op' in s) abreOp(s.op);
    if ('ajuste' in s) desdobra(s.ajuste);
    if ('pulo' in s) { const [t, classe, dia, q, de] = s.pulo.split('|'); b.disabled = true; try { await gravaOps((L) => L.concat([[novoId(), t, classe, 'ajuste', dia, +q, +de]])); pinta(); } catch (e) { b.disabled = false; alert(e instanceof TypeError ? 'Sem internet: nada foi salvo.' : e.message); } }
    if ('envio' in s) envio(s.envio);
    if ('fora' in s) operacao(s.fora);
    if ('copia' in s) { try { await navigator.clipboard.writeText(textos[+s.copia]); b.textContent = 'Copiado'; } catch (e) { prompt('Copie o texto:', textos[+s.copia]); } setTimeout(() => { b.textContent = 'Copiar texto'; }, 2000); }
    if ('entrar' in s) Conta.abrirEntrar('login');
    if ('filtro' in s) { F[s.filtro] = s.val; pinta(); }
    if ('exemplo' in s) { b.disabled = true; try { await Promise.all([mercado(), dolar()]); fazExemplo(); pinta(); window.scrollTo(0, 0); } catch (e) { b.disabled = false; alert('Sem internet. Tente de novo.'); } }
    if ('comecar' in s) { exemplo = null; history.replaceState(null, '', location.pathname + location.search); pinta(); window.scrollTo(0, 0); }
    if ('descartar' in s && confirm('Apagar deste aparelho os ativos que não foram para a sua conta?')) { grava(APARELHO, null); pinta(); }
    if ('levar' in s) {
      b.disabled = true;
      try {                                            // o que já está na conta fica como está; o resto é somado a ela
        const g = aparelho(), x = g.extras || {}, E = Object.assign({}, D.extras), tem = new Set(itens.map((i) => i.codigo).concat((E.ops || []).filter((o) => !(x.ops || []).some((y) => y[0] === o[0])).map((o) => o[1]), ((D.b3 || {}).posicao || { itens: [] }).itens.map((i) => i[0])));
        const fica = new Set(g.itens.map((i) => i.codigo).concat((x.ops || []).map((o) => o[1])).filter((t) => t && tem.has(t))), novas = (k, L) => { const ids = new Set((E[k] || []).map((o) => o[0])), N2 = (L || []).filter((o) => !ids.has(o[0])); if (N2.length) E[k] = (E[k] || []).concat(N2); };
        novas('envios', x.envios); novas('ext', x.ext); novas('ops', (x.ops || []).filter((o) => !tem.has(o[1]))); if (x.ir) E.ir = Object.assign({}, x.ir, E.ir);
        const muda = Object.assign(JSON.stringify(E) !== JSON.stringify(D.extras || {}) ? { extras: E } : {}, g.metas && !((D.metas || {}).metas || (D.metas || {}).caixa) ? { metas: g.metas } : {});
        if (Object.keys(muda).length) D = Object.assign(D, await loja.salvarDados(muda, D.versao));
        const vao = g.itens.filter((i) => !i.codigo || !tem.has(i.codigo)); if (vao.length) await Conta.carteira.levar(vao);
        grava(APARELHO, null); await recarrega(); if (fica.size) alert('Já estava na sua conta e ficou como estava: ' + [...fica].join(', ') + '.');
      } catch (e) { b.disabled = false; alert(e instanceof TypeError ? 'Sem internet: nada mudou. Tente de novo.' : e.message); }
    }
  });
  alvo.addEventListener('change', (ev) => { if (ev.target.matches('select[data-filtro]')) { F[ev.target.dataset.filtro] = ev.target.value; pinta(); } });
  const lidas = (f) => { const m = {}; let ruim = false; f.querySelectorAll('[name^=m_]').forEach((i) => { const t = i.value.trim(), v = t ? numero(t) : 0; if (v === null || v > 100) ruim = true; else if (v) m[i.name.slice(2)] = Math.round(v * 1e4) / 1e6; }); return { m, ruim, soma: soma(Object.values(m), (x) => x) }; };
  alvo.addEventListener('input', (ev) => {
    if (ev.target.matches('[data-aporte]')) { F.aporte = ev.target.value; const c = ev.target.selectionStart; pinta(); const n = alvo.querySelector('[data-aporte]'); n.focus(); n.setSelectionRange(c, c); }
    const fi = ev.target.closest('.ir-form'); if (fi) { fi.querySelector('.error').textContent = ''; fi.querySelector('[role=status]').textContent = ''; }
    const f = ev.target.closest('.targets'); if (f) { const r = lidas(f); f.querySelector('[data-soma]').textContent = pct(r.soma); f.querySelector('.error').textContent = ''; f.querySelector('[role=status]').textContent = ''; }
  });
  alvo.addEventListener('submit', async (ev) => {      // imposto de renda: o que a pessoa informa
    const f = ev.target.closest('.ir-form'); if (!f) return; ev.preventDefault();
    const erro = (t) => { f.querySelector('.error').textContent = t; }, ano = f.dataset.ano, novo = { custo: {}, prejuizo: {}, darf: {} }, bt = f.querySelector('button');
    for (const c of f.querySelectorAll('input')) {
      const k = c.name.indexOf(':'), tipo = c.name.slice(0, k), ref = c.name.slice(k + 1), t = c.value.trim(); if (tipo === 'qtd' || !t) continue;
      const v = numero(t); if (v === null || v > 1e10) { erro('Confira "' + t + '". Use o formato 1.500,00.'); return; }
      if (tipo === 'custo') { const q = numero(f.elements['qtd:' + ref].value); if (!q) { erro('Informe a quantidade de ' + ref + ' junto com o custo.'); return; } novo.custo[ref] = [q, v]; } else novo[tipo][ref] = v;
    }
    bt.disabled = true;
    try { const X = Object.assign({}, D.extras); X.ir = Object.assign({}, X.ir, { [ano]: novo }); D = Object.assign(D, await loja.salvarDados({ extras: X }, D.versao)); pinta(); const n = alvo.querySelector('.ir-dados'); n.open = true; n.querySelector('[role=status]').textContent = 'Salvo.'; } catch (e) { bt.disabled = false; erro(e instanceof TypeError ? 'Sem internet: nada foi salvo.' : e.message); }
  });
  alvo.addEventListener('submit', async (ev) => {
    const f = ev.target.closest('.targets'); if (!f) return; ev.preventDefault();
    const r = lidas(f), c = f.elements.caixa ? (f.elements.caixa.value.trim() ? numero(f.elements.caixa.value) : 0) : V.caixa, erro = (t) => { f.querySelector('.error').textContent = t; }, bt = f.querySelector('button');
    if (r.ruim) { erro('Confira as metas: use números de 0 a 100.'); return; }
    if (c === null || c > 1e11) { erro('Confira o valor do caixa.'); return; }
    if (r.soma && Math.abs(r.soma - 1) > 1e-5) { erro('As metas somam ' + pct(r.soma) + '. Precisam somar 100%.'); return; }
    bt.disabled = true;
    try { D = Object.assign(D, await loja.salvarDados({ metas: { metas: r.m, caixa: c } }, D.versao)); pinta(); alvo.querySelector('.targets [role=status]').textContent = 'Salvo.'; } catch (e) { bt.disabled = false; erro(e instanceof TypeError ? 'Sem internet: nada foi salvo.' : e.message); }
  });
  pinta();
  // veio do botão da página de uma empresa: abre a ficha dela, nova ou a que já existe
  const veio = new URLSearchParams(location.search).get('novo');
  if (veio !== null) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (PAPEL[veio]) { const l = V.L.find((x) => x.codigo === veio) || (V.feitos.has(veio) && { codigo: veio, feito: V.feitos.get(veio) }); if (l) edita(l); else ficha(null, veio); }
  }
})();
