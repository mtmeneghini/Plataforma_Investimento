// Resumo, parte B: numeros do negocio (cartoes), margens e retornos, balanco e do lucro ao caixa livre.
(function (T) {
  const { INK, MUT, BOM, RUIM, AZUL, LINE, VERDE } = T.cores;
  const f1 = (x) => x.toFixed(1);
  const partes = (t) => { const i = t.indexOf(','); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i)]; };
  const seta = (d, t) => (d == null || Number(Math.abs(d).toFixed(2)) < 0.005 || t.startsWith('0') ? '' : d > 0 ? '▲ ' : '▼ ') + t;
  const arred0 = (d) => Math.round(d);
  const GRUPO_RAZAO = { 'Margem bruta': 'rent', 'Margem EBITDA': 'rent', 'Margem EBITDA ajustada': 'rent', 'Margem EBIT': 'rent', 'Margem líquida': 'rent', ROE: 'rent', ROIC: 'rent',
    'Dívida líquida ÷ EBITDA': 'div', 'Conversão de caixa': 'caixa' };

  T.resumoB = function (D) {
    const per = D.periodos, S = D.series, anos = per.anos, n = anos.length, col = T.colunas(D), TRIS = per.trimestres;
    const ult = anos[n - 1], pen = anos[n - 2], rotA = anos.concat([per.rotulo_12m]);
    const ind = (id, p) => { const v = S[id].v[p === 'TTM' ? col['12m'] : col[p]]; return v == null ? null : v; };

    const barras = (vals, rotulos, tri, fmt, altura = 64) => {
      const nums = vals.filter((v) => v != null);
      const mx = Math.max(...nums, 0), mi = Math.min(...nums, 0), amp = (mx - mi) || 1, zero = altura * mx / amp;
      return vals.map((v, i) => {
        const ultimo = i === vals.length - 1, h = v == null ? 0 : Math.max(2, altura * Math.abs(v) / amp);
        const cor = v != null && v < 0 ? '#C9695E' : ((ultimo && tri) || (!tri && i === n - 1)) ? AZUL : !(ultimo && !tri) ? '#93A6C1' : '#9DC3EA';
        return { t: f1((v || 0) < 0 ? zero : zero - h) + 'px', h: f1(h) + 'px', c: cor, titulo: rotulos[i] + ': ' + (v == null ? 'sem dado' : fmt(v)) };
      });
    };

    const fluxo = (nome, id, tag, un, casas, tri) => {
      const fmt = (v) => (v == null ? 'n.a.' : 'R$ ' + T.br(v, casas) + (un === 'mi' ? ' mi' : ''));
      const vals = (tri ? TRIS : anos.concat(['TTM'])).map((p) => ind(id, p));
      let atual, ant, quando, rotAnt, bar, chips;
      if (tri) {
        atual = vals[vals.length - 1]; ant = ind(id, per.trimestre_comparavel); quando = per.trimestre_atual; rotAnt = per.trimestre_comparavel;
        bar = barras(vals, TRIS, true, fmt);
        chips = [{ k: '12 meses', v: ind(id, 'TTM') != null ? fmt(ind(id, 'TTM')) : 'n.a.', c: INK }];
      } else {
        atual = ind(id, ult); ant = ind(id, pen); quando = ult; rotAnt = pen;
        bar = barras(vals, rotA, false, fmt);
        chips = [3, 5, 9].map((k) => { const g = T.cagr(ind(id, ult), ind(id, anos[n - 1 - k]), k); return { k: k + ' anos', v: g == null ? 'n.a.' : T.sinal(g, 1) + ' a.a.', c: g == null ? MUT : g >= 0 ? BOM : RUIM }; });
        chips.push({ k: '12 meses', v: fmt(ind(id, 'TTM')), c: INK });
      }
      const d = T.variacao(atual, ant), [vi, vd] = partes(T.br(atual, casas));
      return { t: nome, tag, v: T.br(atual, casas), vi, vd, pre: 'R$', pos: un === 'mi' ? 'mi' : '', quando,
        selo: seta(d, T.sinal(d, 0)) + ' vs ' + rotAnt, sfg: d == null || arred0(d) === 0 ? MUT : d > 0 ? BOM : RUIM,
        sbg: d == null || arred0(d) === 0 ? '#EFF2F6' : d > 0 ? '#E3F5EB' : '#FBE9E5', bars: bar, chips, ini: tri ? TRIS[0] : anos[0], fim: tri ? TRIS[TRIS.length - 1] : '12m' };
    };

    const razao = (nome, id, tag, tri, tipo = 'pct', anualSo = false, explica = '') => {
      const t = tri && !anualSo, pers = t ? TRIS : anos.concat(['TTM']);
      const vals = pers.map((p) => ind(id, p));
      const fmt = tipo === 'pct' ? (v) => T.br(v, 1) + '%' : (v) => T.br(v, 2) + 'x';
      const atual = t ? vals[vals.length - 1] : vals[n - 1], ant = t ? vals[TRIS.indexOf(per.trimestre_comparavel)] : vals[n - 2];
      const quando = t ? per.trimestre_atual : ult, rotAnt = t ? per.trimestre_comparavel : pen;
      const d = atual == null || ant == null ? null : atual - ant;
      let bom;
      if (d != null && Number(d.toFixed(tipo === 'pct' ? 1 : 2)) === 0) bom = null;
      else bom = d == null ? null : tipo === 'x' ? d < 0 : d > 0;
      const nums = vals.filter((v) => v != null), mx = Math.max(...nums, 0), mi = Math.min(...nums, 0), amp = (mx - mi) || 1, zero = 56 * mx / amp + 4;
      const pts = vals.map((v, i) => {
        const r_ = (t ? TRIS : rotA)[i];
        if (v == null) return { t: '0px', h: '0px', vis: 'hidden', c: VERDE, titulo: r_ + ': sem dado' };
        const y = zero - 56 * v / amp, atual_ = (t && i === vals.length - 1) || (!t && i === n - 1);
        const cor = atual_ ? AZUL : !t && i === n ? '#9DC3EA' : '#5F9C8C';
        return { t: f1(Math.min(y, zero)) + 'px', h: f1(Math.max(2, Math.abs(zero - y))) + 'px', vis: 'visible', c: cor, titulo: r_ + ': ' + fmt(v) };
      });
      const chips = [];
      if (!t) for (const k of [3, 5, 9]) {
        const j = vals.slice(n - k, n).filter((v) => v != null);
        chips.push({ k: 'média ' + k + 'a', v: j.length === k ? fmt(T.media(j)) : 'n.a.', c: tipo === 'x' ? INK : '#0E6B55' });
      }
      chips.push({ k: '12 meses', v: ind(id, 'TTM') == null ? 'n.a.' : fmt(ind(id, 'TTM')), c: INK });
      const [vi, vd] = partes(atual == null ? '—' : fmt(atual));
      return { t: nome, g: GRUPO_RAZAO[nome] || '', b: bom == null ? 0 : bom ? 1 : -1, tag, v: atual == null ? '—' : fmt(atual), vi, vd,
        quando: quando + (tri && anualSo ? ' (só anual)' : ''),
        selo: d == null ? 'n.a.' : seta(d, T.sinal(d, tipo === 'pct' ? 1 : 2, tipo === 'pct' ? ' p.p.' : 'x')) + ' vs ' + rotAnt,
        sfg: bom == null ? MUT : bom ? BOM : RUIM, sbg: bom == null ? '#EFF2F6' : bom ? '#E3F5EB' : '#FBE9E5',
        pts, chips, explica, zero: f1(zero) + 'px', ini: t ? TRIS[0] : anos[0], fim: t ? TRIS[TRIS.length - 1] : '12m' };
    };

    const cards = {}, razoes = {};
    for (const rec of D.disponibilidade.recorrente ? ['0', '1'] : ['0']) {
      const r = rec === '1';
      for (const tri of ['0', '1']) {
        const t = tri === '1';
        cards[rec + tri] = [
          fluxo('Receita líquida', 'dre_receita', 'R', 'mi', 0, t),
          fluxo(r ? 'EBITDA ajustado' : 'EBITDA', r ? 'ebitda_ajustado' : 'ebitda', r ? 'A' : 'C', 'mi', 0, t),
          fluxo(r ? 'Lucro líquido sem não recorrentes' : 'Lucro líquido', r ? 'lucro_recorrente' : 'dre_lucro_c', r ? 'A' : 'R', 'mi', 0, t),
          fluxo('Lucro por ação (calculado)', r ? 'lpa_recorrente' : 'lpa_calculado', r ? 'A' : 'C', 'acao', 2, t),
          fluxo('Caixa operacional', 'dfc_fco', 'R', 'mi', 0, t),
          fluxo('Caixa livre da firma' + (r ? ' sem não recorrentes' : ''), r ? 'fcff_sem_nr' : 'fcff', r ? 'A' : 'C', 'mi', 0, t),
        ];
        razoes[rec + tri] = [
          razao('Margem bruta', 'margem_bruta', 'C', t, 'pct', false, 'lucro bruto ÷ receita'),
          razao(r ? 'Margem EBITDA ajustada' : 'Margem EBITDA', r ? 'margem_ebitda_ajustada' : 'margem_ebitda', r ? 'A' : 'C', t, 'pct', false, 'EBITDA ÷ receita'),
          razao('Margem EBIT', 'margem_ebit', 'C', t, 'pct', false, 'EBIT ÷ receita'),
          razao('Margem líquida', r ? 'margem_liquida_recorrente' : 'margem_liquida', r ? 'A' : 'C', t, 'pct', false, 'lucro líquido ÷ receita'),
          razao('ROE', r ? 'roe_recorrente' : 'roe', r ? 'A' : 'C', t, 'pct', true, 'lucro ÷ patrimônio médio'),
          razao('ROIC', 'roic', 'C', t, 'pct', true, 'resultado operacional após impostos ÷ capital investido'),
          razao('Dívida líquida ÷ EBITDA', r ? 'dl_ebitda_ajustado' : 'dl_ebitda', r ? 'A' : 'C', t, 'x', true, 'sem arrendamentos; negativo = mais caixa que dívida'),
          razao('Conversão de caixa', 'conversao_caixa', 'C', t, 'pct', false, 'caixa operacional normalizado ÷ EBITDA'),
        ];
      }
    }

    // balanco na ultima data
    const B = D.resumo.balanco;
    const COR_TEM = { caixa: '#0B5F55', receber: '#14806A', estoques: '#34B3A3', imobilizado: '#6FCBBE', direito_uso: '#A8E0D8', intangivel: '#D3F0EB', outros: '#CBD2DE',
      ativos_fin: '#14806A', tributos: '#34B3A3', investimentos: '#6FCBBE', ativo_seg: '#14806A' };
    const COR_VEIO = { divida: '#2B3750', arrendamentos: '#56627D', fornecedores: '#8791A8', impostos: '#AEB6C6', outras: '#CBD2DE', patrimonio: AZUL,
      depositos: '#2B3750', valor_justo: '#56627D', provisoes: '#8791A8', fiscais: '#AEB6C6', passivo_seg: '#2B3750' };
    const linha = (x, cores) => ({ n: x.nome, v: T.br(x.valor, 0), p: x.pct / 100 >= 0.005 ? T.br(x.pct, 0) + '%' : '<1%', c: cores[x.id], w: x.pct.toFixed(3) + '%' });
    const balanco = {
      frase: B.frase_seguradora ? 'De tudo o que ' + D.empresa.artigo_nome + ' tem, ' + T.br(B.pct_acionistas, 0) + '% é dos acionistas e ' + T.br(B.pct_atividade_seguradora, 0) + '% é devido por contratos de seguro, resseguro e previdência (provisões técnicas e depósitos).' : B.frase_banco ? 'De tudo o que ' + D.empresa.artigo_nome + ' tem, ' + T.br(B.pct_acionistas, 0) + '% é dos acionistas e ' + T.br(B.pct_divida_e_alugueis, 0) + '% vem de depósitos e captações; o ativo é ' + T.br(B.alavancagem, 1) + ' vezes o patrimônio (alavancagem).' : 'De tudo o que ' + D.empresa.artigo_nome + ' tem, ' + T.br(B.pct_acionistas, 0) + '% é dos acionistas, ' + T.br(B.pct_divida_e_alugueis, 0) + '% é dívida e aluguéis a pagar e ' + T.br(B.pct_outros, 0) + '% é devido a fornecedores, governo e outros.',
      tem: B.tem.map((x) => linha(x, COR_TEM)), veio: B.veio.map((x) => linha(x, COR_VEIO)), total: T.br(B.total, 0),
    };

    // do lucro ao caixa livre
    const ponte = (passos) => {
      let acum = 0; const faixas = [];
      for (const p of passos) {
        const [ini, fim] = p.tipo === 'total' || p.tipo === 'fim' ? [0, p.valor] : [acum, acum + p.valor];
        faixas.push([p, ini, fim]); acum = fim;
      }
      const topo = Math.max(...faixas.map(([, a, c]) => Math.max(a, c))), fundo = Math.min(0, ...faixas.map(([, a, c]) => Math.min(a, c)));
      const X = (z) => (z - fundo) / (topo - fundo) * 100;
      return faixas.map(([p, a, c]) => ({
        n: p.nome, v: (p.tipo !== 'passo' ? '' : p.valor >= 0 ? '+' : '') + T.br(p.valor, 0), l: X(Math.min(a, c)).toFixed(3) + '%', w: Math.abs(X(c) - X(a)).toFixed(3) + '%',
        c: p.tipo === 'fim' ? AZUL : p.tipo === 'total' ? '#8791A8' : p.valor >= 0 ? '#C3CAD8' : '#EDB4AE',
        fc: p.tipo === 'passo' && p.valor < 0 ? RUIM : INK, f: p.tipo !== 'passo' ? 700 : 400, b: p.tipo !== 'passo' ? '1px solid ' + LINE : '1px solid transparent' }));
    };
    const caixa = {};
    for (const rec of D.disponibilidade.recorrente ? ['0', '1'] : ['0']) for (const tri of ['0', '1']) {
      const t = tri === '1', id = rec === '1' ? 'fcff_sem_nr' : 'fcff', p = t ? per.trimestre_atual : 'TTM', atual = ind(id, p);
      let pers, rots, ant, quando, rotAnt;
      if (t) { pers = TRIS; rots = TRIS; ant = ind(id, per.trimestre_comparavel); quando = 'no ' + per.trimestre_atual; rotAnt = per.trimestre_comparavel; }
      else { pers = anos.concat(['TTM']); rots = rotA; ant = ind(id, ult); quando = 'em ' + per.rotulo_12m; rotAnt = ult; }
      const bar = barras(pers.map((q) => ind(id, q)), rots, t, (v) => 'R$ ' + T.br(v, 0) + ' mi', 70);
      const d = T.variacao(atual, ant);
      caixa[rec + tri] = { quando, v: T.br(atual, 0), tag: rec === '1' ? 'A' : 'C', selo: seta(d, T.sinal(d, 0)) + ' vs ' + rotAnt,
        sfg: d == null || arred0(d) === 0 ? MUT : d > 0 ? BOM : RUIM, capex: T.br(ind('capex_receita', p), 1) + '%', conv: T.br(ind('conversao_caixa', p), 0) + '%',
        bars: bar, ini: t ? rots[0] : anos[0], fim: rots[rots.length - 1] === per.rotulo_12m ? '12m' : rots[rots.length - 1],
        passos: ponte(D.resumo.ponte_caixa[rec === '1' ? 'recorrente' : 'reportado'][t ? 'trimestre' : '12m']) };
    }
    return { cards, razoes, balanco, caixa };
  };
})(window.Tela);
