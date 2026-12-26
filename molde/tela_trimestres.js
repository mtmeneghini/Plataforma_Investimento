// Visao trimestral desde o ano inicial (bloco D.trimestral): pecas usadas em todas as abas.
//   T.vivos(html, acoes)  nos prontos com cliques: data-ir="acao|argumento" chama acoes.acao(argumento)
//   T.seg(...)            seletor cinza de duas ou mais opcoes (Anual | Trimestral desde 2016)
//   T.cartaoTri(...)      um numero em barras, um trimestre por barra; tocar na barra mostra o valor
//   T.linhaTri(...)       linhas ao longo dos periodos, com toque
//   T.trimestres(D)       as secoes do Resumo na visao trimestral
(function (T) {
  const { INK, MUT, LINE, AZUL, BOM, RUIM } = T.cores;
  const br = T.br, esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  T.esc = esc;
  T.CARTAO = 'background:#fff;border:1px solid ' + LINE + ';border-radius:20px;box-shadow:0 1px 3px rgba(23,33,47,.07);padding:18px;display:flex;flex-direction:column;gap:10px;min-width:0';

  const guardados = new Map();
  T.vivos = function (html, acoes) {
    if (guardados.has(html)) return guardados.get(html);
    const andar = (n) => {
      if (typeof n === 'string') return;
      const ir = n[1]['data-ir'];
      if (ir) { const [a, ...r] = ir.split('|'); delete n[1]['data-ir']; n[1].onclick = () => acoes[a](r.join('|')); }
      n[2].forEach(andar);
    };
    const nos = T.nos(html); nos.forEach(andar);
    if (guardados.size > 60) guardados.clear();
    guardados.set(html, nos);
    return nos;
  };

  T.seg = (acao, atual, opcoes) => '<div class="ps-seg" role="group">' + opcoes.map(([v, t]) => '<button type="button" data-ir="' + acao + '|' + v + '" aria-pressed="' + (atual === v) + '"' + (atual === v ? ' class="on"' : '') + '>' + esc(t) + '</button>').join('') + '</div>';
  T.pilulas = (acao, atual, opcoes) => '<div class="ps-pil" role="group">' + opcoes.map(([v, t]) => '<button type="button" data-ir="' + acao + '|' + v + '" aria-pressed="' + (atual === v) + '"' + (atual === v ? ' class="on"' : '') + '>' + esc(t) + '</button>').join('') + '</div>';
  // banco: os trimestres antigos sao do balanco no padrao brasileiro e o ano, no internacional
  T.avisoPadrao = (Q) => {
    const p = Q && Q.padrao; if (!p) return '';
    return 'De ' + Q.rot[p.de] + ' a ' + Q.rot[p.ate] + ', os trimestres são os do balanço ' + (p.tipo === 'con' ? 'consolidado que o banco publicava' : 'individual do banco (sem as empresas controladas), o único que ele publicava em todos os trimestres,')
      + ' no padrão contábil brasileiro. Os anos seguem o padrão internacional (IFRS). Por isso, nesse período, a soma dos quatro trimestres não é igual ao ano, e comparar 2021 com 2020 mistura os dois padrões.';
  };
  T.anoVisao = (D) => 'Trimestral desde ' + D.periodos.anos[0];

  const num = (v, un) => v == null ? '—' : un === 'pct' ? br(v, 1) + '%' : un === 'x' ? br(v, 1) + 'x' : (v < 0 ? '−' : '') + 'R$ ' + (un === 'rs' ? br(Math.abs(v), 2) : Math.abs(v) >= 999.5 ? br(Math.abs(v) / 1000, 1) + ' bi' : br(Math.abs(v), 0) + ' mi');
  T.numero = num;

  // anos embaixo do grafico: um rotulo no meio de cada ano
  const anosX = (rot) => {
    const n = rot.length, g = [];
    rot.forEach((r, i) => { const a = r.slice(2); const u = g[g.length - 1]; if (u && u.a === a) u.f = i; else g.push({ a, i, f: i }); });
    return '<div class="ps-anos">' + g.map((x) => '<span style="left:' + (x.i / n * 100).toFixed(2) + '%;width:' + ((x.f - x.i + 1) / n * 100).toFixed(2) + '%">' + (g.length > 6 && !x.i && x.f < 2 ? '' : x.a) + '</span>').join('') + '</div>';      // primeiro ano com 1 ou 2 trimestres: sem rotulo, para nao encostar no seguinte
  };
  T.anosX = anosX;
  // um rotulo por ponto (visao anual); em cartao estreito o ano vai com dois digitos (estilo.css, .ps-anos i)
  T.eixoAnual = (rot) => '<div class="ps-anos">' + rot.map((r, i) => '<span style="left:' + (i / rot.length * 100).toFixed(2) + '%;width:' + (100 / rot.length).toFixed(2) + '%">' + (/^\d{4}$/.test(r) ? '<i>' + r.slice(0, 2) + '</i>' + r.slice(2) : esc(r)) + '</span>').join('') + '</div>';
  // corta os trimestres vazios do comeco (empresa que ainda nao publicava): o grafico comeca no primeiro dado
  T.desdeDado = (rot, vs) => { let i = 0; while (i < rot.length - 1 && vs.every((v) => v[i] == null)) i++; return i; };

  // o.anual: um exercicio por barra e os 12 meses no fim, com o valor em cima de cada barra. o.inverte: fluxo de saida (a barra sobe com o tamanho da saida; o numero mantem o sinal)
  // um numero, um trimestre por barra. o: { id, nome, v, un, rot, sel, bom (1 maior e melhor, -1 menor e melhor, 0 neutro), sub, porque, estoque }
  T.cartaoTri = function (o) {
    const ini = T.desdeDado(o.rot, [o.v]), rot = o.rot.slice(ini), v = o.v.slice(ini), n = v.length;
    let k = n - (o.anual && n > 1 ? 2 : 1); while (k > 0 && v[k] == null) k--;
    const s = o.sel != null && o.sel - ini >= 0 && o.sel - ini < n ? o.sel - ini : k;
    const alt = o.inverte ? v.map((x) => (x == null ? null : -x)) : v, E = o.anual && (o.un || 'mi') === 'mi' ? T.escalaMi(v) : null;
    const nums = alt.filter((x) => x != null), mx = Math.max(...nums, 0), mn = Math.min(...nums, 0), amp = (mx - mn) || 1, zero = mx / amp * 100;
    const barras = alt.map((x, i) => {
      const h = x == null ? 0 : Math.max(1.5, Math.abs(x) / amp * 100), t = x == null ? 0 : x >= 0 ? zero - Math.abs(x) / amp * 100 : zero;
      const forte = i === s, mesmo = !o.anual && rot[i].slice(0, 2) === rot[s].slice(0, 2);
      const cor = x != null && x < 0 && o.bom ? (forte ? '#A83428' : mesmo ? '#D98A80' : '#EDC6C0') : forte ? AZUL : mesmo ? '#8DB6DC' : o.anual ? '#B4C6DB' : '#D3DEEA';
      const lab = !o.anual || x == null ? '' : '<em style="top:calc(' + (x >= 0 ? Math.max(0, t).toFixed(1) + '% - 18px' : (t + h).toFixed(1) + '% + 3px') + ')"' + (forte ? ' class="on"' : '') + '>' + (E ? T.curto(Math.abs(v[i]) / E.div) : num(v[i], o.un)) + '</em>';
      return '<b data-ir="tri|' + o.id + '|' + (i + ini) + '" title="' + esc(rot[i] + ': ' + (x == null ? 'sem dado' : num(v[i], o.un))) + '"' + (forte ? ' class="on"' : '') + '><i style="top:' + Math.max(0, t).toFixed(1) + '%;height:' + h.toFixed(1) + '%;background:' + cor + '"></i>' + lab + '</b>';
    }).join('');
    const passoC = o.anual ? 1 : 4, a = v[s], b = s >= passoC ? v[s - passoC] : null;
    let selo = '';
    if (a != null && b != null && b !== 0) {
      const pp = o.un === 'pct', d = pp ? a - b : a * b > 0 ? (Math.abs(a) / Math.abs(b) - 1) * 100 : null, igual = d != null && Number(Math.abs(d).toFixed(pp ? 1 : 0)) === 0;
      const t = d == null ? 'mudou de sinal' : igual ? 'praticamente igual' : (Math.abs(d) >= 1000 ? 'mais de 10 vezes' : br(Math.abs(d), pp ? 1 : 0) + (pp ? ' p.p.' : '%')) + (d >= 0 ? ' maior' : ' menor');
      const melhor = !o.bom ? null : (a - b) * o.bom > 0;
      selo = '<span class="ps-selo" style="background:' + (melhor == null ? '#EFF2F6' : melhor ? '#E3F5EB' : '#FBE9E5') + ';color:' + (melhor == null ? MUT : melhor ? BOM : RUIM) + '">' + t + (d == null ? ' desde ' : igual ? ' a ' : ' que em ') + rot[s - passoC] + '</span>';
    }
    return '<div class="pg-card ps-cart"><div class="ps-nome">' + esc(o.nome) + '</div><div class="ps-topo"><div class="ps-num">' + num(a, o.un) + '<small>' + (rot[s] === '12m' ? 'em 12 meses' : rot[s]) + '</small></div>' + selo + '</div>'
       + (o.sub ? '<div class="ps-sub">' + esc(o.sub) + '</div>' : '')
      + (E ? '<div class="rs-un">' + E.un + ', por ano</div>' : '') + '<div class="ps-barras' + (o.anual ? ' rot' + (mn < 0 ? ' neg' : '') : '') + '">' + barras + (mn < 0 ? '<u style="top:' + zero.toFixed(1) + '%"></u>' : '') + '</div>' + (o.anual ? T.eixoAnual(rot) : anosX(rot)) + (o.chips && o.chips.length ? '<div class="ps-chips">' + o.chips.map((c) => '<span>' + esc(c[0]) + ' <b>' + esc(c[1]) + '</b></span>').join('') + '</div>' : '')
      + (o.porque ? '<div class="ps-sub">' + esc(o.porque) + '</div>' : '') + '</div>';
  };

  // linhas. o: { id, rot, series: [{ nome, v, cor, forte }], un, sel, ref: { v, nome }, altura, acao }
  T.linhaTri = function (o) {
    const ini = T.desdeDado(o.rot, o.series.map((s) => s.v)), rot = o.rot.slice(ini), n = rot.length;
    const S = o.series.map((s) => Object.assign({}, s, { v: s.v.slice(ini) }));
    const todos = S.flatMap((s) => s.v.filter((x) => x != null)).concat(o.ref && o.ref.v != null ? [o.ref.v] : []);
    if (!todos.length) return '<div class="ps-vazio">Sem dado para desenhar.</div>';
    // pontos fora da curva (lucro quase zero deixa o P/L enorme) nao podem achatar o grafico: acima de 4 vezes o valor do meio, o pico e cortado
    const ord = todos.slice().sort((a, b) => a - b), p90 = ord[Math.floor((ord.length - 1) * 0.9)], meio = T.mediana(ord), maior = ord[ord.length - 1], teto = meio > 0 && maior > 4 * meio ? Math.max(Math.min(p90, 4 * meio), 2 * meio) : maior;
    let hi = Math.min(ord[ord.length - 1], Math.max(teto, 0)), lo = Math.min(0, Math.max(ord[0], ord[Math.floor((ord.length - 1) * 0.1)] * (ord[0] < 0 ? 1.6 : 1)));
    if (!(hi > lo)) hi = lo + 1;
    const cru = (hi - lo) / 4, e = Math.pow(10, Math.floor(Math.log10(cru))), st = [1, 2, 2.5, 5, 10].map((m) => m * e).find((m) => m >= cru);
    hi += (hi - lo) * 0.08;
    const Y = (v) => (hi - Math.min(hi, Math.max(lo, v))) / (hi - lo) * 100, X = (i) => (i + 0.5) / n * 100;
    const fora = S.some((s) => s.v.some((x) => x != null && (x > hi || x < lo)));
    let grade = '';
    for (let g = Math.ceil(lo / st - 1e-9) * st; g <= hi; g += st) grade += '<u style="top:' + Y(g).toFixed(2) + '%"><em>' + br(g, st < 1 ? 1 : 0) + (o.un === 'pct' ? '%' : o.un === 'x' ? 'x' : '') + '</em></u>';
    let k = n - 1; while (k > 0 && S.every((s) => s.v[k] == null)) k--;
    const s = o.sel != null && o.sel - ini >= 0 && o.sel - ini < n ? o.sel - ini : k;
    const linhas = S.map((x) => '<path d="' + T.caminhoSuave(x.v.map((v, i) => v == null ? null : [X(i) * 10, Y(v) * 3])) + '" fill="none" stroke="' + x.cor + '" stroke-width="' + (x.forte === false ? 2 : 2.6) + '" vector-effect="non-scaling-stroke" stroke-linejoin="round"></path>').join('');
    const solto = S.map((x) => x.v.map((v, i) => v != null && (x.v[i - 1] == null && x.v[i + 1] == null) ? '<q style="left:' + X(i).toFixed(2) + '%;top:' + Y(v).toFixed(2) + '%;background:' + x.cor + '"></q>' : '').join('')).join('');
    const ref = o.ref && o.ref.v != null ? '<u class="ref" style="top:' + Y(o.ref.v).toFixed(2) + '%"></u>' : '';
    const pontos = S.map((x) => x.v[s] == null ? '' : '<q class="sel" style="left:' + X(s).toFixed(2) + '%;top:' + Y(x.v[s]).toFixed(2) + '%;border-color:' + x.cor + '"></q>').join('');
    const toques = '<div class="ps-toques">' + rot.map((r, i) => '<b data-ir="tri|' + o.id + '|' + (i + ini) + '" title="' + esc(r + ' · ' + S.map((x) => (x.nome ? x.nome + ': ' : '') + num(x.v[i], o.un)).join(' · ')) + '"></b>').join('') + '</div>';
    const leg = '<div class="ps-leg">' + S.map((x) => '<span><i style="background:' + x.cor + '"></i>' + esc(x.nome) + ' <b>' + num(x.v[s], o.un) + '</b></span>').join('')
      + (o.ref && o.ref.v != null ? '<span><i class="tr"></i>' + esc(o.ref.nome) + ' <b>' + num(o.ref.v, o.un) + '</b></span>' : '') + '<span class="q">' + esc(rot[s]) + '</span></div>';
    return leg + '<div class="ps-linha" style="height:' + (o.altura || 250) + 'px"><div class="ps-area">' + grade + ref + '<svg viewBox="0 0 1000 300" preserveAspectRatio="none">' + linhas + '</svg>' + solto + pontos + toques + '</div></div>'
      + '<div class="ps-eixo">' + (o.anual ? T.eixoAnual(rot) : anosX(rot)) + '</div>'
      + (fora ? '<div class="ps-sub">O gráfico corta os picos para o resto ficar visível. Toque no ponto para ver o número.</div>' : '');
  };

  // Secoes do Resumo na visao trimestral. st: { q: { id: trimestre tocado } }
  T.trimestres = function (D) {
    const Q = D.trimestral, P = D.perfil;
    if (!Q || !Q.rot) return null;
    const S = Q.series, tem = (id) => S[id] && S[id].some((v) => v != null);
    const grade = (l, sel) => '<div class="ps-grade">' + l.map((o) => T.cartaoTri(Object.assign({ rot: Q.rot, sel: sel[o.id] }, o))).join('') + '</div>';
    const slot = (k, id, nome) => (P ? (P.slots[k] ? [P.slots[k].serie, P.slots[k].nome] : [null, '']) : [id, nome]);
    const cart = (id, nome, bom, un, sub) => (id && tem(id) ? [{ id, nome, v: S[id], un: un || 'mi', bom, sub }] : []);
    const saiu = (id, nome, sub) => cart(id, nome, 0, 'mi', sub).map((o) => Object.assign(o, { v: o.v.map((x) => (x == null ? null : -x || 0)) }));      // linha que so tem saida: o tamanho dela, para cima
    const [r1, r2] = slot('rec', 'dre_receita', 'Receita'), [b1, b2] = slot('bru', 'dre_bruto', 'Resultado bruto'), [o1, o2] = slot('ope', 'dre_ebit', 'Resultado operacional (EBIT)');
    const res = [].concat(cart(r1, r2, 1), cart(b1, b2, 1), P ? [] : cart('ebitda', 'EBITDA', 1), cart(o1, o2, 1), cart('dre_lucro_c', 'Lucro líquido', 1), cart('lpa_calculado', 'Lucro por ação', 1, 'rs'),
      P ? [] : cart('margem_ebit', 'Margem operacional', 1, 'pct', 'de cada R$ 100 vendidos, quanto sobra na operação'), cart('margem_liquida', 'Margem líquida', 1, 'pct', P ? '' : 'de cada R$ 100 vendidos, quanto vira lucro'),
      cart('roe', 'ROE', 1, 'pct', 'lucro dos 12 meses encerrados em cada trimestre ÷ patrimônio médio'));
    const cx = [].concat(cart('dfc_fco', 'Caixa das operações', 1), cart('dfc_fci', 'Caixa de investimento', 0, 'mi', 'negativo = saiu dinheiro para investir'), cart('dfc_fcf', 'Caixa de financiamento', 0, 'mi', 'negativo = pagou dívida e acionistas'),
      saiu('dfc_capex', 'Investimento em ativos (capex)', 'dinheiro gasto em máquinas, obras e sistemas'), saiu('dfc_div', 'Dividendos e JCP pagos', 'dinheiro que saiu para os acionistas'));
    const bal = P ? [].concat(cart('bp_ativo', 'Ativo total', 0), cart('bp_pl', 'Patrimônio líquido', 1), cart('alavancagem', 'Alavancagem (ativo ÷ patrimônio)', 0, 'x'))
      : [].concat(cart('caixa_aplicacoes', 'Caixa e aplicações', 1), cart('divida_bruta', 'Dívida bruta', -1), cart('divida_liquida', 'Dívida líquida', 0, 'mi', 'dívida menos caixa; negativo = tem mais caixa que dívida'),
        cart('dl_ebitda', 'Dívida líquida ÷ EBITDA', 0, 'x', 'quantos anos de EBITDA pagariam a dívida'), cart('bp_pl', 'Patrimônio líquido', 1), cart('bp_ativo', 'Ativo total', 0));
    const div = [].concat(Q.dpa && Q.dpa.some((v) => v != null) ? [{ id: 'q_dpa', nome: 'Dividendos por ação', v: Q.dpa, un: 'rs', bom: 1, sub: 'pela data-com, em cada trimestre' }] : [],
      Q.multiplos.dy ? [{ id: 'q_dy', nome: 'Dividend yield', v: Q.multiplos.dy.v, un: 'pct', bom: 1, sub: 'dividendos dos 12 meses ÷ preço no fim do trimestre' }] : []);
    const nota = (t) => '<details class="pg-saiba"><summary>Como ler as barras</summary><p>' + t + '</p></details>';
    const regra = 'Barra azul escura = trimestre mostrado no número; azul médio = o mesmo trimestre dos outros anos, para comparar sem o efeito da época do ano. Toque numa barra para ver o valor.';
    const rf = Q.refeitos || [], refez = !rf.length ? '' : ' Em ' + rf.join(', ').replace(/, ([^,]+)$/, ' e $1') + ' a soma dos trimestres não é igual ao ano: a empresa refez os números depois de entregar os trimestres.';
    const pad = T.avisoPadrao(Q) ? ' ' + T.avisoPadrao(Q) : '', si = Q.so_ind || [];
    const indiv = !si.length ? '' : ' Em ' + si.join(', ').replace(/, ([^,]+)$/, ' e $1') + ' o balanço é o individual, o único que a empresa entregou no trimestre (sem controladas para somar).';
    return {
      res: (sel) => grade(res, sel) + nota(regra + ' 4º trimestre = ano fechado menos os 9 meses.' + refez + pad),
      cx: (sel) => grade(cx, sel) + nota(regra + pad),
      bal: (sel) => grade(bal, sel) + nota('Saldo no último dia de cada trimestre. ' + regra + pad + indiv),
      div: (sel) => grade(div, sel) + nota(regra),
      temDiv: div.length > 0, temCx: cx.length > 0,
    };
  };
})(window.Tela);
