/* Screener: filtros, visões, colunas, telas prontas e salvas. Os dados e a lista de campos vêm de dados/_screener.js
   (backend/exportar/screener.py). Sem bibliotecas e sem servidor; o que o usuário salva fica no navegador dele (localStorage). */
(function () {
  'use strict';
  const D = window.SCREENER;
  const CAMPO = Object.fromEntries(D.campos.map(c => [c.id, c]));
  const LINHAS = D.linhas.map(v => Object.fromEntries(D.campos.map((c, i) => [c.id, v[i]])));
  const raiz = document.getElementById('screener');

  /* ------------------------------------------------------------ plano Pro: o valuation das empresas fora da lista gratis so chega a quem tem Pro (Supabase) */
  const VAL = ['valor_int', 'preco_teto', 'margem_valor', 'margem_teto', 'dy_proj'];
  const eVal = id => VAL.includes(id);
  const gratis = t => !!(window.Conta && window.Conta.gratis(t));
  let PRO = false;
  function abrirTrava() { if (window.Conta) window.Conta.abrirPro(); }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const filtravel = c => c.fmt !== 'txt' && c.fmt !== 'data';
  const texto = c => c.fmt === 'txt' || c.fmt === 'cat';
  const FILTRAVEIS = D.campos.filter(filtravel);

  /* ------------------------------------------------------------ formatos */
  const nf = (v, min, max) => v.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max === undefined ? min : max });
  function grande(v, casas) {
    const a = Math.abs(v);
    for (const [k, s] of [[1e12, ' tri'], [1e9, ' bi'], [1e6, ' mi'], [1e3, ' mil']]) if (a >= k) return nf(v / k, casas, 2) + s;
    return nf(v, 0);
  }
  function formata(v, fmt) {
    if (v === null || v === undefined || v === '') return '—';
    switch (fmt) {
      case 'din': return grande(v, 2);
      case 'num': return Math.abs(v) >= 1e4 ? grande(v, 0) : nf(v, 0, 2);
      case 'rs': return nf(v, 2);
      case 'pct': case 'var': return nf(v, 2) + '%';
      case 'x': return nf(v, 2);
      case 'int': return nf(v, 0);
      case 'data': return v.split('-').reverse().join('/');
      default: return String(v);
    }
  }
  /* valor digitado: "10 bi", "500 mi", "300M", "100k", "12,5", "1.000" */
  function le(s) {
    s = String(s).trim().toLowerCase().replace(/r\$|%|\s/g, '');
    if (!s) return null;
    let k = 1;
    const m = s.match(/(tri|bi|mil|mi|t|b|m|k)$/);
    if (m) { k = { tri: 1e12, t: 1e12, bi: 1e9, b: 1e9, mi: 1e6, m: 1e6, mil: 1e3, k: 1e3 }[m[1]]; s = s.slice(0, -m[1].length); }
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const v = Number(s);
    return s === '' || !isFinite(v) ? null : v * k;
  }

  /* ------------------------------------------------------------ operadores e opções prontas */
  const OPS = [['>=', 'Acima de'], ['<=', 'Abaixo de'], ['entre', 'Entre'], ['=', 'Exatamente'], ['nz', 'Diferente de zero'], ['z', 'Zero']];
  const ac = (...v) => v.map(x => ['>=', x]), ab = (...v) => v.map(x => ['<=', x]), en = (...v) => v.map(x => ['entre', x[0], x[1]]);
  const PRONTOS_ID = {
    valor_mercado: [...ac(100e9, 50e9, 10e9, 1e9, 300e6), ['entre', 200e9, null, 'Mega: acima de 200 bi'], ['entre', 10e9, 200e9, 'Grande: 10 a 200 bi'],
      ['entre', 2e9, 10e9, 'Média: 2 a 10 bi'], ['entre', 300e6, 2e9, 'Pequena: 300 mi a 2 bi'], ['<=', 300e6, null, 'Micro: abaixo de 300 mi']],
    preco: [...ac(100, 50, 10, 5, 1), ...en([20, 50], [10, 20]), ...ab(20, 10, 5, 1)],
    pl: [...ac(50), ...en([30, 50], [20, 30], [15, 20], [10, 15], [3, 20]), ...ab(20, 10, 5)],
    pvpa: [...ab(0.5, 1, 1.5, 2, 3), ...ac(3, 5)],
    dy: [...ac(10, 8, 6, 4, 2), ...en([4, 8], [0, 4]), ['z', null, null, 'Sem dividendo']],
    payout: [...ac(100, 75, 50, 25), ...ab(100, 75, 50, 25)],
    roe: [...ac(30, 20, 15, 10, 5, 0), ...ab(0)],
    rsi: [...ac(70, 60), ...ab(40, 30)],
    dl_ebitda: [['<=', 0, null, 'Caixa líquido (abaixo de 0)'], ...ab(1, 2, 3), ...ac(3)],
    liq_corrente: [...ac(2, 1.5, 1), ...ab(1)]
  };
  const PRONTOS_FMT = {
    din: [...ac(100e9, 10e9, 1e9, 100e6, 10e6, 0), ...ab(0, 100e6, 1e9)],
    num: [...ac(100e6, 10e6, 1e6, 100e3, 10e3), ...ab(100e3, 1e6)],
    rs: [...ac(100, 50, 20, 10, 5, 1, 0), ...ab(10, 5, 1)],
    pct: [...ac(50, 30, 20, 15, 10, 5, 0), ...ab(10, 5, 0)],
    var: [...ac(50, 20, 10, 5, 0), ...ab(0, -5, -10, -20, -30)],
    x: [...ab(1, 2, 3, 5, 10, 15), ...ac(10, 20)],
    int: [...ac(10, 8, 5, 4, 3, 1), ...ab(3, 1)]
  };
  PRONTOS_ID.volume = PRONTOS_FMT.num; PRONTOS_ID.pl3 = PRONTOS_ID.pl5 = PRONTOS_ID.pl10 = PRONTOS_ID.plmed5 = PRONTOS_ID.pl;
  PRONTOS_ID.roe5 = PRONTOS_ID.roe; PRONTOS_ID.rsi_s = PRONTOS_ID.rsi_m = PRONTOS_ID.rsi;
  const prontos = id => PRONTOS_ID[id] || PRONTOS_FMT[CAMPO[id].fmt] || [];

  function curto(v, fmt) {
    if (fmt === 'din' || fmt === 'num') return grande(v, 0);
    const s = nf(v, 0, 2);
    return fmt === 'pct' || fmt === 'var' ? s + '%' : s;
  }
  function rotuloFiltro(f) {
    const c = CAMPO[f.id];
    if (!ativo(f)) return 'Todos';
    if (c.fmt === 'cat') return f.sel.length === 1 ? f.sel[0] : f.sel.length + ' escolhidos';
    const p = prontos(f.id).find(x => x[3] && x[0] === f.op && x[1] === f.a && (x[2] === undefined ? null : x[2]) === f.b);
    if (p) return p[3];
    if (f.op === 'nz') return 'Diferente de zero';
    if (f.op === 'z') return 'Zero';
    if (f.op === 'entre') return f.a === null ? 'Abaixo de ' + curto(f.b, c.fmt) : f.b === null ? 'Acima de ' + curto(f.a, c.fmt) : curto(f.a, c.fmt) + ' a ' + curto(f.b, c.fmt);
    return OPS.find(o => o[0] === f.op)[1] + ' ' + curto(f.a, c.fmt);
  }
  function ativo(f) {
    if (CAMPO[f.id].fmt === 'cat') return f.sel.length > 0;
    if (f.op === 'nz' || f.op === 'z') return true;
    return f.a !== null || (f.op === 'entre' && f.b !== null);
  }
  function passa(linha, f) {
    if (!ativo(f)) return true;
    const v = linha[f.id];
    if (v === null || v === undefined) return f.na;
    if (CAMPO[f.id].fmt === 'cat') return f.sel.includes(v);
    switch (f.op) {
      case '>=': return v >= f.a;
      case '<=': return v <= f.a;
      case 'entre': return (f.a === null || v >= f.a) && (f.b === null || v <= f.b);
      case '=': return Math.round(v * 100) === Math.round(f.a * 100);
      case 'nz': return v !== 0;
      case 'z': return v === 0;
    }
    return true;
  }

  /* ------------------------------------------------------------ visões e telas prontas */
  const VISOES = {
    geral: ['Geral', ['nome', 'valor_mercado', 'preco', 'var1d', 'subsetor', 'volume', 'pl']],
    filtros: ['Filtros', ['nome']],
    desempenho: ['Desempenho', ['nome', 'valor_mercado', 'preco', 'var1d', 'ret_1s', 'ret_1m', 'ret_6m', 'ret_ano', 'ret_1a', 'ret_3a', 'ret_5a']],
    dividendos: ['Dividendos', ['nome', 'valor_mercado', 'dpa12', 'dy', 'payout', 'dpa_g1', 'div_anos', 'data_com']],
    financeiro: ['Financeiro', ['nome', 'valor_mercado', 'receita', 'ebit', 'lucro', 'fco', 'lpa']],
    valuation: ['Valuation', ['nome', 'valor_mercado', 'ev', 'pl', 'pl5', 'pvpa', 'psr', 'ev_ebitda']],
    valor_intrinseco: ['Valor intrínseco', ['nome', 'preco', 'valor_int', 'preco_teto', 'margem_valor', 'margem_teto', 'dy_proj']],
    dfma: ['DfMA e tendências', ['nome', 'preco', 'dfma', 'dfma_zona', 'dfma_pct', 'dfma_sup', 'dfma_preco_sup', 'dfma_ate_sup', 'tend2', 'tend4', 'tend8', 'de_tend4']]
  };
  const f = (id, op, a, b) => ({ id, op, a: a === undefined ? null : a, b: b === undefined ? null : b, sel: [], na: false });
  const fc = (id, ...sel) => Object.assign(f(id, '>='), { sel });             // filtro de categoria
  const liquida = f('volfinmed', '>=', 1e6);
  const TELAS = [
    ['Mais usadas', [
      ['Maiores altas do dia', 'Variação no dia, só papéis com volume médio acima de 1 mi', [liquida], 'var1d', -1],
      ['Dividendos altos', 'Yield de 6% ou mais e pelo menos 5 anos seguidos pagando', [f('dy', '>=', 6), f('div_anos', '>=', 5)], 'dy', -1],
      ['Forte crescimento no trimestre', 'Receita e LPA 20% acima do mesmo trimestre do ano anterior', [f('rec_gq', '>=', 20), f('lpa_gq', '>=', 20)], 'lpa_gq', -1],
      ['Fórmula mágica', 'ROIC de 20% ou mais e earnings yield de 8% ou mais (bancos e seguradoras ficam de fora)', [f('roic', '>=', 20), f('earnings_yield', '>=', 8)], 'roic', -1]]],
    ['Preço e volume', [
      ['Maiores altas em 1 ano', '', [liquida], 'ret_1a', -1],
      ['Maiores quedas em 1 ano', '', [liquida], 'ret_1a', 1],
      ['Perto da máxima de 52 semanas', 'No máximo 5% abaixo', [f('de_max52', '>=', -5), liquida], 'de_max52', -1],
      ['Perto da mínima de 52 semanas', 'No máximo 5% acima', [f('de_min52', '<=', 5), liquida], 'de_min52', 1],
      ['Média de 50 acima da de 200', 'Tendência de alta (região do cruzamento dourado)', [f('mm50_200', '>=', 0), liquida], 'mm50_200', 1],
      ['Média de 50 abaixo da de 200', 'Tendência de baixa', [f('mm50_200', '<=', 0), liquida], 'mm50_200', -1],
      ['Volume incomum', 'Volume do dia 2 vezes a média', [f('volrel', '>=', 2), liquida], 'volrel', -1],
      ['Sobrevendidas (RSI até 30)', '', [f('rsi', '<=', 30), liquida], 'rsi', 1],
      ['Sobrecompradas (RSI 70 ou mais)', '', [f('rsi', '>=', 70), liquida], 'rsi', -1]]],
    ['Distância da média (DfMA)', [
      ['Acima da faixa da DfMA', 'Distância à média de 200 pregões acima do percentil 95 da própria história', [fc('dfma_zona', 'Acima da faixa'), liquida], 'dfma_pct', -1],
      ['Perto ou acima da faixa', 'Percentil da DfMA de 85 ou mais (inclui os que já passaram da faixa)', [f('dfma_pct', '>=', 85), liquida], 'dfma_pct', -1],
      ['Acima da faixa e tendência de 4 anos em alta', 'Esticada, mas com inclinação positiva de 4 anos', [fc('dfma_zona', 'Acima da faixa'), f('tend4', '>=', 0), liquida], 'dfma_pct', -1],
      ['Abaixo da faixa da DfMA', 'Distância à média abaixo do percentil 5 da própria história', [fc('dfma_zona', 'Abaixo da faixa'), liquida], 'dfma_pct', 1]]],
    ['Resultados', [
      ['Crescimento trimestral seguido', '3 trimestres ou mais de receita e lucro maiores que um ano antes', [f('rec_tris', '>=', 3), f('luc_tris', '>=', 3)], 'luc_g', -1],
      ['Voltaram a lucrar', 'Lucro no último trimestre depois de prejuízo', [f('lucro_tris_pos', '=', 1)], 'valor_mercado', -1]]],
    ['Valor', [
      ['Abaixo do valor patrimonial', 'P/VPA até 1 e lucro nos últimos 4 trimestres', [f('pvpa', '<=', 1), f('lucro_tris_pos', '>=', 4)], 'pvpa', 1],
      ['P/L baixo com lucro constante', 'P/L até 10 e 5 anos seguidos com lucro', [f('pl', '<=', 10), f('lucro_anos_pos', '>=', 5)], 'pl', 1],
      ['Abaixo do próprio histórico', 'P/L entre 1 e 10 e média de 5 anos acima de 10', [f('pl', 'entre', 1, 10), f('pl5', '>=', 10)], 'pl', 1],
      ['Com margem de segurança', 'Cotação pelo menos 20% abaixo do valor intrínseco do modelo', [f('margem_valor', '>=', 20)], 'margem_valor', -1],
      ['Abaixo do preço teto', 'Cotação abaixo do valor intrínseco e do preço teto (renda mínima de 7%)', [f('margem_valor', '>=', 0), f('margem_teto', '>=', 0)], 'margem_teto', -1]]],
    ['Dividendos', [
      ['Dividendo crescente', '3 anos seguidos de aumento e payout até 80%', [f('div_anos_alta', '>=', 3), f('payout', '<=', 80)], 'dpa_g3', -1],
      ['Pagadoras constantes', 'Pelo menos 10 anos seguidos pagando', [f('div_anos', '>=', 10)], 'dy', -1]]],
    ['Qualidade', [
      ['Crescimento consistente', 'Receita crescendo há 5 anos e ROE médio de 15% ou mais', [f('rec_anos', '>=', 5), f('roe5', '>=', 15)], 'rec_g5', -1],
      ['Redução de dívida', 'Dívida bruta 20% menor que um ano antes', [f('divida_g1', '<=', -20), f('divida', '>=', 100e6)], 'divida_g1', 1],
      ['Solidez financeira', 'Dívida líquida até 1x o EBITDA e liquidez corrente de 1,5 ou mais', [f('dl_ebitda', '<=', 1), f('liq_corrente', '>=', 1.5)], 'roe', -1]]]
  ];

  /* ------------------------------------------------------------ estado */
  const guarda = {
    le(k, padrao) { try { const v = JSON.parse(localStorage.getItem('screener.' + k)); return v === null ? padrao : v; } catch (e) { return padrao; } },
    grava(k, v) { try { localStorage.setItem('screener.' + k, JSON.stringify(v)); } catch (e) { /* navegador sem armazenamento: vale só nesta aba */ } }
  };
  const PADRAO = () => ({ filtros: [], visao: 'geral', colunas: {}, ordem: 'valor_mercado', dir: -1, pagina: 1, por: 20, busca: '', soLista: false, fechado: false, tela: '' });
  const E = Object.assign(PADRAO(), guarda.le('estado', {}));
  let salvas = guarda.le('salvas', []), lista = guarda.le('lista', []), visoes = guarda.le('visoes', []);
  const validos = fs => (fs || []).filter(x => CAMPO[x.id] && filtravel(CAMPO[x.id])).map(x => Object.assign(f(x.id, '>='), x, { sel: [...(x.sel || [])] }));
  E.filtros = validos(E.filtros);
  if (!nomeVisao(E.visao)) E.visao = 'geral';

  function nomeVisao(id) { return VISOES[id] ? VISOES[id][0] : (visoes.find(v => v.id === id) || {}).nome; }
  /* tela larga: as visões prontas ganham mais colunas (só enquanto o usuário não escolher as dele) */
  const EXTRAS = {
    geral: ['dy', 'pvpa', 'roe', 'ev_ebitda', 'm_liq', 'ret_1a'],
    desempenho: ['ret_3m', 'ret_10a'],
    dividendos: ['dy5', 'payout5', 'dpa_g5', 'ult_provento'],
    financeiro: ['fci', 'fcf', 'm_ebitda', 'm_liq', 'roe', 'divida_liq'],
    valuation: ['pfco', 'earnings_yield', 'pl10']
  };
  const larga = window.matchMedia('(min-width: 1600px)');
  function colunas() {
    let c = E.colunas[E.visao];
    if (!c) {
      c = E.visao === 'filtros' ? ['nome', ...E.filtros.map(x => x.id)] : VISOES[E.visao] ? VISOES[E.visao][1] : visoes.find(v => v.id === E.visao).colunas;
      if (larga.matches && E.visao !== 'filtros' && EXTRAS[E.visao]) c = c.concat(EXTRAS[E.visao]);
    }
    return ['ticker', ...c.filter((x, i) => CAMPO[x] && x !== 'ticker' && c.indexOf(x) === i)];
  }
  function resultado() {
    const q = norm(E.busca);
    const L = LINHAS.filter(l => (!E.soLista || lista.includes(l.ticker)) && (!q || norm(l.ticker + ' ' + l.nome).includes(q)) && E.filtros.every(x => passa(l, x)));
    const k = E.ordem, d = E.dir;
    L.sort((x, y) => {
      const u = x[k], v = y[k];
      if (u === null && v === null) return 0;
      if (u === null) return 1;
      if (v === null) return -1;
      return (typeof u === 'string' ? u.localeCompare(v, 'pt-BR') : u - v) * d;
    });
    return L;
  }

  /* ------------------------------------------------------------ desenho */
  raiz.innerHTML = `
    <div class="sc-topo"><h1>Screener <span id="sc-n" class="sc-n"></span></h1>
      <div class="sc-telas"><label>Telas prontas<button class="sc-bt sc-dd" data-act="telas" id="sc-tela"></button></label>
        <label>Telas salvas<button class="sc-bt sc-dd" data-act="salvas">Escolher</button></label></div></div>
    <section class="sc-caixa"><div class="sc-caixa-cab"><button class="sc-link sc-forte" data-act="dobrar" id="sc-dobra"></button><button class="sc-link" data-act="limpar" id="sc-limpar">⊖ Limpar filtros</button></div>
      <div id="sc-corpo-filtros"><div class="sc-linha"><button class="sc-bt sc-primario" data-act="adicionar">+ Adicionar filtros</button>
        <input class="sc-busca" id="sc-qf" placeholder="Buscar entre ${FILTRAVEIS.length} filtros…" autocomplete="off"><button class="sc-link sc-forte" data-act="remover-todos" id="sc-remover">⊗ Remover todos</button></div>
        <div id="sc-filtros" class="sc-filtros"></div></div></section>
    <div class="sc-barra"><h2 id="sc-titulo"></h2><div class="sc-acoes">
      <input id="sc-q" placeholder="Procurar…" autocomplete="off"><button class="sc-bt" data-act="baixar">Baixar CSV</button><button class="sc-bt" data-act="lista" id="sc-lista">+ Minha lista</button>
      <button class="sc-bt sc-dd" data-act="indicadores">Indicadores</button><button class="sc-bt" data-act="mais" title="Mais opções">⋮</button></div></div>
    <nav class="sc-abas" id="sc-abas"></nav>
    <div class="sc-rolagem"><table class="sc-tabela"><thead id="sc-cab"></thead><tbody id="sc-linhas"></tbody></table></div>
    <div class="sc-pag" id="sc-pag"></div>`;
  const $ = id => document.getElementById(id);
  $('sc-q').value = E.busca;

  function desenhaFiltros() {
    const algum = E.filtros.some(ativo);
    $('sc-dobra').textContent = (E.fechado ? '› ' : '⌄ ') + 'Filtros';
    $('sc-corpo-filtros').hidden = E.fechado;
    $('sc-limpar').hidden = !algum;
    $('sc-remover').hidden = !E.filtros.length;
    $('sc-tela').textContent = E.tela || 'Escolher';
    $('sc-filtros').innerHTML = E.filtros.map((x, i) => {
      const c = CAMPO[x.id], a = ativo(x);
      return `<div class="sc-filtro"><span class="sc-nome">${esc(c.nome)}${c.ajuda ? `<sup title="${esc(c.ajuda)}">i</sup>` : ''}</span>
        <button class="sc-x" data-act="${a ? 'zerar' : 'remover'}" data-i="${i}" title="${a ? 'Limpar' : 'Remover'} filtro">${a ? '⊖' : '⊗'}</button>
        <button class="sc-bt sc-dd sc-valor${a ? ' on' : ''}" data-act="valor" data-i="${i}" data-id="${x.id}">${esc(rotuloFiltro(x))}</button></div>`;
    }).join('');
  }

  function celula(l, id) {
    const c = CAMPO[id], v = l[id];
    if (id === 'ticker') return `<td class="t"><a href="${D.prefixo}empresa/${encodeURIComponent(v)}.html">${esc(v)}<small>${esc(l.nome)}</small></a></td>`;
    if (!PRO && eVal(id) && !gratis(l.ticker)) return `<td class="mut" title="Valuation do plano Pro"><button class="sc-trava" data-act="trava" type="button" style="border:0;background:none;cursor:pointer;color:#8696AB;font:inherit;filter:blur(.4px)">🔒 •••</button></td>`;
    if (v === null || v === undefined) return `<td class="${texto(c) ? 't ' : ''}mut">—</td>`;
    const cor = c.fmt === 'var' ? (v > 0 ? ' sobe' : v < 0 ? ' desce' : '') : '';
    return `<td class="${texto(c) ? 't' : ''}${cor}${id === 'nome' ? ' sc-cn' : ''}"${id === 'nome' ? ` title="${esc(v)}"` : ''}>${id === 'nome' ? `<div class="sc-emp">${esc(v)}</div>` : esc(formata(v, c.fmt))}</td>`;
  }

  function desenhaTabela() {
    const L = resultado(), C = colunas(), paginas = Math.max(1, Math.ceil(L.length / E.por));
    E.pagina = Math.min(Math.max(1, E.pagina), paginas);
    $('sc-n').textContent = L.length + (L.length === 1 ? ' resultado' : ' resultados');
    $('sc-titulo').textContent = L.length + (L.length === 1 ? ' empresa' : ' empresas') + (E.soLista ? ' · minha lista' : '');
    const abas = [...Object.keys(VISOES), ...visoes.map(v => v.id)];
    $('sc-abas').innerHTML = abas.map(id => `<button class="${id === E.visao ? 'on' : ''}" data-act="visao" data-id="${id}">${esc(nomeVisao(id))}${id === 'filtros' ? ` <b>${E.filtros.length}</b>` : ''}</button>`).join('')
      + '<button data-act="nova-visao">+ Nova visão</button>' + (VISOES[E.visao] ? '' : '<button data-act="excluir-visao">Excluir visão</button>')
      + (E.colunas[E.visao] ? '<button data-act="restaurar">Restaurar colunas</button>' : '');
    $('sc-cab').innerHTML = '<tr>' + C.map(id => `<th class="${texto(CAMPO[id]) ? 't' : ''}${id === 'nome' ? ' sc-cn' : ''}" data-act="ordenar" data-id="${id}" title="${esc(CAMPO[id].nome)}">${esc(CAMPO[id].curto)}${E.ordem === id ? (E.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + '</tr>';
    const ini = (E.pagina - 1) * E.por;
    $('sc-linhas').innerHTML = L.slice(ini, ini + E.por).map(l => '<tr>' + C.map(id => celula(l, id)).join('') + '</tr>').join('')
      || `<tr><td class="t" colspan="${C.length}">Nenhuma empresa passa em todos os filtros.</td></tr>`;
    $('sc-pag').innerHTML = `<button class="sc-bt" data-act="pag" data-v="-1"${E.pagina === 1 ? ' disabled' : ''}>Anterior</button>
      <span>Página ${E.pagina} de ${paginas}</span>
      <select id="sc-por">${[20, 50, 100, 200].map(n => `<option value="${n}"${n === E.por ? ' selected' : ''}>${n} linhas</option>`).join('')}</select>
      <button class="sc-bt" data-act="pag" data-v="1"${E.pagina === paginas ? ' disabled' : ''}>Próxima</button>
      <span class="mut">Cotações de ${formata(D.data, 'data')}</span>`;
    $('sc-por').onchange = ev => { E.por = +ev.target.value; E.pagina = 1; atualiza(false); };
  }

  function atualiza(filtros) {
    if (filtros !== false) desenhaFiltros();
    desenhaTabela();
    guarda.grava('estado', E);
  }
  /* mexer nos filtros leva à visão "Filtros", que mostra uma coluna por filtro */
  function mudou() { E.pagina = 1; E.tela = ''; atualiza(); }
  function poe(id) {
    if (eVal(id) && !PRO) return abrirTrava();
    if (!E.filtros.some(x => x.id === id)) E.filtros.push(f(id, '>='));
    delete E.colunas.filtros;
    E.visao = 'filtros';
    mudou();
  }
  function tira(id) {
    E.filtros = E.filtros.filter(x => x.id !== id);
    delete E.colunas.filtros;
    mudou();
  }

  /* ------------------------------------------------------------ menus suspensos */
  let pop = null, dono = null;
  function fecha() { if (pop) { pop.remove(); pop = null; dono = null; } }
  function abre(ancora, html, classe) {
    const chave = ancora.id || ancora.dataset.act + (ancora.dataset.id || '');
    if (dono === chave) { fecha(); return null; }
    fecha();
    pop = document.createElement('div');
    pop.className = 'sc-pop ' + (classe || '');
    pop.innerHTML = html;
    document.body.appendChild(pop);
    const r = ancora.getBoundingClientRect();
    pop.style.top = (r.bottom + window.scrollY + 4) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - pop.offsetWidth - 8)) + window.scrollX + 'px';
    dono = chave;
    return pop;
  }
  const item = (act, rotulo, extra, dica) => `<button class="sc-item" data-pop="${act}" ${extra || ''}${dica ? ` title="${esc(dica)}"` : ''}>${esc(rotulo)}</button>`;
  /* esconde os itens que não casam com a busca (e os títulos de grupo que ficaram vazios) */
  function peneira(caixa, q) {
    q = norm(q);
    caixa.querySelectorAll('[data-busca]').forEach(el => { el.hidden = !!q && !el.dataset.busca.includes(q); });
    caixa.querySelectorAll('.sc-grupo').forEach(g => { g.hidden = !g.querySelector('[data-busca]:not([hidden])'); });
  }

  function menuValor(ancora, x) {
    const c = CAMPO[x.id];
    if (c.fmt === 'cat') {
      const cont = new Map();
      LINHAS.forEach(l => { if (l[x.id] !== null) cont.set(l[x.id], (cont.get(l[x.id]) || 0) + 1); });
      const p = abre(ancora, `<input class="sc-busca" placeholder="Procurar…"><div class="sc-rol">${[...cont].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([v, n]) =>
        `<label class="sc-op" data-busca="${esc(norm(v))}"><input type="checkbox" value="${esc(v)}"${x.sel.includes(v) ? ' checked' : ''}> ${esc(v)} <span class="mut">(${n})</span></label>`).join('')}</div>
        <div class="sc-rodape"><button class="sc-link" data-todos="1">Marcar todos</button><button class="sc-link" data-todos="">Desmarcar todos</button></div>`);
      if (!p) return;
      const le_ = () => { x.sel = [...p.querySelectorAll('input[type=checkbox]:checked')].map(i => i.value); mudou(); };
      p.querySelector('.sc-busca').oninput = ev => peneira(p, ev.target.value);
      p.querySelector('.sc-rol').onchange = le_;
      p.querySelectorAll('[data-todos]').forEach(b => b.onclick = () => { p.querySelectorAll('.sc-op:not([hidden]) input').forEach(i => { i.checked = !!b.dataset.todos; }); le_(); });
      p.querySelector('.sc-busca').focus();
      return;
    }
    const unidade = c.fmt === 'pct' || c.fmt === 'var' ? '%' : c.fmt === 'din' ? 'ex.: 10 bi' : 'valor';
    const num = v => v === null ? '' : c.fmt === 'din' || c.fmt === 'num' ? grande(v, 0) : String(v).replace('.', ',');
    const p = abre(ancora, `<div class="sc-form"><select>${OPS.map(o => `<option value="${o[0]}"${o[0] === x.op ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>
        <input class="a" placeholder="${unidade}" value="${esc(num(x.a))}"><span class="e">e</span><input class="b" placeholder="${unidade}" value="${esc(num(x.b))}">
        <button class="sc-x" data-ajustes title="Ajustes do filtro">≡</button></div>
      <label class="sc-op sc-na" ${x.na ? '' : 'hidden'}><input type="checkbox"${x.na ? ' checked' : ''}> Incluir empresas sem este dado</label>
      <div class="sc-rol">${prontos(x.id).map((o, i) => `<button class="sc-item" data-pronto="${i}">${esc(rotuloFiltro({ id: x.id, op: o[0], a: o[1] === undefined ? null : o[1], b: o[2] === undefined ? null : o[2], sel: [] }))}</button>`).join('')}</div>`);
    if (!p) return;
    const op = p.querySelector('select'), a = p.querySelector('.a'), b = p.querySelector('.b');
    const forma = () => {
      a.hidden = op.value === 'nz' || op.value === 'z';
      b.hidden = p.querySelector('.e').hidden = op.value !== 'entre';
    };
    const aplica = () => { x.op = op.value; x.a = a.hidden ? null : le(a.value); x.b = b.hidden ? null : le(b.value); forma(); mudou(); };
    forma();
    op.onchange = aplica;
    a.oninput = b.oninput = aplica;
    a.onkeydown = b.onkeydown = ev => { if (ev.key === 'Enter') fecha(); };
    p.querySelector('[data-ajustes]').onclick = () => { const n = p.querySelector('.sc-na'); n.hidden = !n.hidden; };
    p.querySelector('.sc-na input').onchange = ev => { x.na = ev.target.checked; mudou(); };
    p.querySelectorAll('[data-pronto]').forEach(bt => bt.onclick = () => {
      const o = prontos(x.id)[+bt.dataset.pronto];
      x.op = o[0]; x.a = o[1] === undefined ? null : o[1]; x.b = o[2] === undefined ? null : o[2];
      fecha(); mudou();
    });
    if (!a.hidden) a.focus();
  }

  function menuTelas(ancora) {
    const p = abre(ancora, `<input class="sc-busca" placeholder="Procurar tela…"><div class="sc-rol">${TELAS.map(([g, ts], i) =>
      `<div class="sc-grupo"><div class="sc-titulo-grupo">${g}</div>${ts.map((t, j) => item('tela', t[0], `data-v="${i}.${j}" data-busca="${esc(norm(t[0]))}"`, t[1])).join('')}</div>`).join('')}</div>`, 'larga');
    if (!p) return;
    p.querySelector('.sc-busca').oninput = ev => peneira(p, ev.target.value);
    p.querySelector('.sc-busca').focus();
  }
  function aplicaTela(chave) {
    const [i, j] = chave.split('.').map(Number), t = TELAS[i][1][j];
    if (!PRO && (t[2].some(x => eVal(x.id)) || eVal(t[3]))) return abrirTrava();
    Object.assign(E, { filtros: validos(t[2]), visao: 'filtros', ordem: t[3], dir: t[4], pagina: 1, tela: t[0], busca: '', soLista: false, fechado: false });
    delete E.colunas.filtros;
    if (!E.filtros.some(x => x.id === E.ordem)) E.colunas.filtros = ['nome', E.ordem, ...E.filtros.map(x => x.id)];
    $('sc-q').value = '';
    atualiza();
  }
  function menuSalvas(ancora) {
    const p = abre(ancora, (salvas.length ? salvas.map((s, i) => `<div class="sc-par">${item('abrir-salva', s.nome, `data-v="${i}"`)}<button class="sc-x" data-pop="apagar-salva" data-v="${i}" title="Apagar">⊗</button></div>`).join('')
      : '<div class="sc-vazio">Nenhuma tela salva neste navegador.</div>') + '<div class="sc-rodape">' + item('salvar', 'Salvar a tela atual…') + '</div>', 'larga');
    return p;
  }
  function menuIndicadores(ancora) {
    const tem = new Set(colunas());
    const p = abre(ancora, `<input class="sc-busca" placeholder="Buscar entre ${D.campos.length} indicadores…"><div class="sc-rol">${D.categorias.map(([g, ids]) =>
      `<div class="sc-grupo"><div class="sc-titulo-grupo">${g}</div>${ids.filter(id => id !== 'ticker').map(id => `<label class="sc-op" data-busca="${esc(norm(CAMPO[id].nome + ' ' + CAMPO[id].curto))}"><input type="checkbox" value="${id}"${tem.has(id) ? ' checked' : ''}> ${esc(CAMPO[id].nome)}</label>`).join('')}</div>`).join('')}</div>
      <div class="sc-rodape">${item('restaurar', 'Restaurar colunas desta visão')}</div>`, 'larga');
    if (!p) return;
    p.querySelector('.sc-busca').oninput = ev => peneira(p, ev.target.value);
    p.querySelector('.sc-rol').onchange = ev => {
      const id = ev.target.value, c = colunas().filter(x => x !== 'ticker' && x !== id);
      if (ev.target.checked) c.push(id);
      E.colunas[E.visao] = c;
      atualiza(false);
    };
    p.querySelector('.sc-busca').focus();
  }
  function menuMais(ancora) {
    abre(ancora, item('salvar', 'Salvar a tela atual…')
      + item('so-lista', E.soLista ? 'Mostrar todas as empresas' : `Mostrar só a minha lista (${lista.length})`) + (lista.length ? item('limpa-lista', 'Esvaziar a minha lista') : ''));
  }

  /* ------------------------------------------------------------ janela "adicionar filtros" */
  function janela() {
    fecha();
    const v = document.createElement('div');
    v.className = 'sc-veu';
    const tem = new Set(E.filtros.map(x => x.id));
    const populares = ['valor_mercado', 'setor', 'preco', 'dy', 'var1d', 'pl', 'volfin', 'roe', 'rec_g'];
    const grupos = [['Mais usados', populares], ...D.categorias.map(([g, ids]) => [g, ids.filter(id => filtravel(CAMPO[id]))])];
    v.innerHTML = `<div class="sc-janela" role="dialog" aria-modal="true"><div class="sc-janela-cab"><b>Escolha os filtros (${FILTRAVEIS.length} no total)</b><button class="sc-x" data-fechar title="Fechar">✕</button></div>
      <input class="sc-busca" placeholder="Buscar filtro…"><div class="sc-janela-corpo">${grupos.map(([g, ids]) => `<div class="sc-grupo"><h3>${g}</h3><div class="sc-grade">${ids.map(id =>
        `<label class="sc-op" data-busca="${esc(norm(CAMPO[id].nome + ' ' + CAMPO[id].curto))}"><input type="checkbox" value="${id}"${tem.has(id) ? ' checked' : ''}> ${esc(CAMPO[id].nome)}${CAMPO[id].ajuda ? `<sup title="${esc(CAMPO[id].ajuda)}">i</sup>` : ''}</label>`).join('')}</div></div>`).join('')}</div></div>`;
    document.body.appendChild(v);
    const sai = () => { v.remove(); document.removeEventListener('keydown', tecla); };
    const tecla = ev => { if (ev.key === 'Escape') sai(); };
    document.addEventListener('keydown', tecla);
    v.onclick = ev => { if (ev.target === v || ev.target.closest('[data-fechar]')) sai(); };
    v.onchange = ev => {
      const id = ev.target.value;
      v.querySelectorAll(`input[value="${id}"]`).forEach(i => { i.checked = ev.target.checked; });
      ev.target.checked ? poe(id) : tira(id);
    };
    const q = v.querySelector('.sc-busca');
    q.oninput = () => peneira(v, q.value);
    q.focus();
  }

  /* ------------------------------------------------------------ ações */
  function baixar() {
    const C = colunas(), cel = (l, id) => {
      const v = l[id];
      if (v === null || v === undefined) return '';
      if (typeof v === 'number') return String(v).replace('.', ',');
      const s = CAMPO[id].fmt === 'data' ? formata(v, 'data') : String(v);
      return /[;"\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = [C.map(id => CAMPO[id].nome).join(';'), ...resultado().map(l => C.map(id => cel(l, id)).join(';'))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'screener_' + D.data + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function salvar() {
    const nome = (window.prompt('Nome da tela:') || '').trim();
    if (!nome) return;
    salvas = salvas.filter(s => s.nome !== nome).concat({ nome, filtros: E.filtros, visao: E.visao, colunas: colunas().slice(1), ordem: E.ordem, dir: E.dir });
    guarda.grava('salvas', salvas);
  }

  raiz.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, i = +b.dataset.i, id = b.dataset.id;
    if (act === 'valor') return menuValor(b, E.filtros[i]);
    if (act === 'telas') return menuTelas(b);
    if (act === 'salvas') return menuSalvas(b);
    if (act === 'indicadores') return menuIndicadores(b);
    if (act === 'mais') return menuMais(b);
    fecha();
    if (act === 'adicionar') janela();
    else if (act === 'dobrar') { E.fechado = !E.fechado; atualiza(); }
    else if (act === 'zerar') { E.filtros[i] = f(E.filtros[i].id, '>='); mudou(); }
    else if (act === 'remover') tira(E.filtros[i].id);
    else if (act === 'limpar') { E.filtros = E.filtros.map(x => f(x.id, '>=')); mudou(); }
    else if (act === 'remover-todos') { E.filtros = []; delete E.colunas.filtros; mudou(); }
    else if (act === 'trava') abrirTrava();
    else if (act === 'ordenar') {
      if (eVal(id) && !PRO) return abrirTrava();
      if (E.ordem === id) E.dir = -E.dir; else { E.ordem = id; E.dir = texto(CAMPO[id]) ? 1 : -1; }
      E.pagina = 1; atualiza(false);
    } else if (act === 'visao') { E.visao = id; E.pagina = 1; atualiza(false); }
    else if (act === 'pag') { E.pagina += +b.dataset.v; atualiza(false); }
    else if (act === 'restaurar') { delete E.colunas[E.visao]; atualiza(false); }
    else if (act === 'nova-visao') {
      const nome = (window.prompt('Nome da nova visão (ela começa com as colunas atuais):') || '').trim();
      if (!nome) return;
      const nova = { id: 'v' + Date.now(), nome, colunas: colunas().slice(1) };
      visoes.push(nova); guarda.grava('visoes', visoes); E.visao = nova.id; atualiza(false);
    } else if (act === 'excluir-visao') {
      visoes = visoes.filter(v => v.id !== E.visao); delete E.colunas[E.visao]; guarda.grava('visoes', visoes); E.visao = 'geral'; atualiza(false);
    } else if (act === 'baixar') baixar();
    else if (act === 'lista') {
      lista = [...new Set(lista.concat(resultado().map(l => l.ticker)))];
      guarda.grava('lista', lista);
      b.textContent = `✓ ${lista.length} na lista`;
      setTimeout(() => { b.textContent = '+ Minha lista'; }, 1800);
    }
  });

  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-pop]');
    if (b && pop) {
      const act = b.dataset.pop, v = b.dataset.v;
      fecha();
      if (act === 'tela') aplicaTela(v);
      else if (act === 'salvar') salvar();
      else if (act === 'abrir-salva') {
        const s = salvas[+v];
        Object.assign(E, { filtros: validos(s.filtros), visao: nomeVisao(s.visao) ? s.visao : 'filtros', ordem: CAMPO[s.ordem] ? s.ordem : 'valor_mercado', dir: s.dir, pagina: 1, tela: '' });
        E.colunas[E.visao] = s.colunas;
        atualiza();
      } else if (act === 'apagar-salva') { salvas.splice(+v, 1); guarda.grava('salvas', salvas); }
      else if (act === 'so-lista') { E.soLista = !E.soLista; E.pagina = 1; atualiza(false); }
      else if (act === 'limpa-lista') { lista = []; E.soLista = false; guarda.grava('lista', lista); atualiza(false); }
      else if (act === 'restaurar') { delete E.colunas[E.visao]; atualiza(false); }
    }
  });
  /* clique fora fecha o menu; o redesenho troca os botões, por isso o teste é no pressionar */
  document.addEventListener('mousedown', ev => { if (pop && !pop.contains(ev.target) && !ev.target.closest('[data-act="valor"],[data-act="telas"],[data-act="salvas"],[data-act="indicadores"],[data-act="mais"]') && !ev.target.closest('#sc-qf')) fecha(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') fecha(); });

  $('sc-q').oninput = ev => { E.busca = ev.target.value; E.pagina = 1; atualiza(false); };
  /* busca de filtros ao lado do botão: escolher um item já adiciona o filtro */
  const qf = $('sc-qf');
  qf.oninput = qf.onfocus = () => {
    const q = norm(qf.value);
    const achados = FILTRAVEIS.filter(c => norm(c.nome + ' ' + c.curto).includes(q)).slice(0, 40);
    fecha();
    if (!q) return;
    const p = abre(qf, `<div class="sc-rol">${achados.map(c => item('novo', c.nome, `data-v="${c.id}"`, c.ajuda)).join('') || '<div class="sc-vazio">Nada encontrado.</div>'}</div>`, 'larga');
    p.querySelectorAll('[data-pop="novo"]').forEach(bt => bt.onclick = () => { poe(bt.dataset.v); qf.value = ''; });
  };
  qf.onkeydown = ev => { if (ev.key === 'Enter' && pop) { const p = pop.querySelector('[data-pop="novo"]'); if (p) p.click(); } };

  larga.addEventListener('change', () => atualiza(false));
  (window.Conta ? window.Conta.pronto : Promise.resolve({})).then(async est => {
    PRO = !!est.pro;
    if (PRO) {                                               // junta o valuation das demais empresas (so o Pro recebe do banco)
      const m = await window.Conta.indiceValuation();
      if (m) LINHAS.forEach(l => { const x = m[l.ticker]; if (x) VAL.forEach(k => { l[k] = x[k] === undefined ? null : x[k]; }); });
      else PRO = false;
    }
    if (!PRO) {                                              // estado guardado de antes (filtros ou ordem pelo valuation) nao vale sem o plano
      E.filtros = E.filtros.filter(x => !eVal(x.id));
      if (eVal(E.ordem)) { E.ordem = 'valor_mercado'; E.dir = -1; }
      if (E.visao === 'filtros') delete E.colunas.filtros;
    }
    atualiza();
    window.Conta && window.Conta.aoMudar && window.Conta.aoMudar(() => {});
  });
})();
