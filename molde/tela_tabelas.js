// Linhas das abas Demonstracoes e Indicadores: o layout vem de D.tabelas (generico), os valores das series do arquivo de dados.
(function (T) {
  T.tabelas = function (D) {
    const P = D.periodos, nA = P.anos.length, N = D.empresa.notas || {}, E = D.empresa;
    const Q = D.trimestral, nT = P.trimestres.length;
    // historico trimestral da linha e o motivo generico de um trimestre antigo vazio
    const SEM_BAL = Q && Q.itr ? 'Antes do ' + Q.rot[Q.itr] + ' a empresa ainda não entregava balanço trimestral à CVM; o que aparece desse período veio da coluna de comparação dos balanços seguintes.' : 'A empresa ainda não entregava balanço trimestral à CVM neste período.', SEM_TRI = 'Este trimestre não tem a linha no balanço entregue à CVM, ou falta o período anterior que entra na conta.', SEM_MULT = 'Sem múltiplo no trimestre: a ação ainda não era negociada, faltavam 12 meses de resultado ou o lucro (ou o patrimônio) era negativo.';
    const PAD = Q && Q.padrao, SEM_PAD = 'Até o ' + (PAD ? Q.rot[PAD.ate] : '') + ' o banco publicava os trimestres no padrão contábil brasileiro, que não mostrava esta linha separada: o valor está dentro de outra linha do mesmo quadro.';
    const saida = {}, M = D.motivos || { textos: [], onde: {} };
    // motivo de cada celula vazia (o texto vem do arquivo de dados): 'por' coluna, anos + 12m e depois trimestres
    const porque = (id, i) => { const k = (M.onde[id] || {})[i]; return k == null ? '' : M.textos[k].texto; };
    for (const [chave, cfg] of Object.entries(D.tabelas || {})) {
      const linhas = [], grupos = {};
      for (const g of cfg.grupos) {
        grupos[g.id] = { nome: g.nome, calc: !!g.calc };
        for (const l of g.linhas) {
          let id, nome, un, cam, a, t, est, h = null;
          if (l.mercado) {
            const m = D.mercado.multiplos[l.mercado];
            id = 'mercado_' + l.mercado; nome = m.nome; un = m.unidade; cam = m.camada;
            a = m.anos.concat([m.hoje]); est = '';
            h = Q && Q.multiplos[l.mercado] ? Q.multiplos[l.mercado].v : null; t = h ? h.slice(-nT) : null;
          } else {
            const s = D.series[l.serie];
            id = l.serie; nome = s.nome; un = s.unidade; cam = s.camada;
            a = s.v.slice(0, nA + 1); t = s.v.slice(nA + 1); est = s.nivel || '';
            if (t.every((v) => v == null)) t = null;
            h = Q ? Q.series[l.serie] || null : null;
          }
          if (l.rotulo) nome = l.rotulo.replace('{classe}', E.classe || '');
          if (l.est != null) est = l.est;
          if (a.every((v) => v == null)) continue;
          const kind = un === 'pct' ? 'pct' : un === 'x' ? 'x' : 'val';
          const todos = a.concat(t || [], h || []).filter((v) => v != null);
          // linha so de saidas (custo, despesa, capex): a tabela mostra o sinal da CVM e a variacao usa o valor absoluto (custo que cresce = +)
          const sai = kind === 'val' && todos.length > 0 && todos.every((v) => v <= 0) && todos.some((v) => v < 0);
          const bom = l.bom || 0;
          linhas.push({ id, nome, un, a, t, ma: a.map((v, i) => v == null ? porque(id, i) : ''), mt: t ? t.map((v, i) => v == null ? (l.mercado ? SEM_MULT : porque(l.serie, nA + 1 + i)) : '') : null,
            h, mh: h ? h.map((v, i) => v != null ? '' : i < Math.max(Q.primeiro || 0, Q.itr || 0) && !l.mercado ? SEM_BAL : l.mercado ? SEM_MULT : PAD && i >= PAD.de && i <= PAD.ate ? SEM_PAD : (i >= h.length - nT && porque(l.serie, nA + 1 + i - (h.length - nT))) || SEM_TRI) : null, kind, sai, est, bom: sai ? -bom : bom, gk: g.id, cam });
        }
      }
      saida[chave] = { padrao: cfg.padrao, nota: cfg.nota, fonte: cfg.fonte + (chave === 'dem' ? (N.dem_fonte || '') : ''), grupos, linhas };
    }
    return porAssunto(saida);
  };

  // uma tabela por aba (Resultado, Balanco, Caixa e os multiplos da Analise), juntando as linhas das demonstracoes e dos indicadores
  const ABAS = { res: [['dem', ['dre', 'dre_c']], ['ind', ['i_rent', 'i_cresc']]], bal: [['dem', ['bp', 'bp_c']], ['ind', ['i_div', 'i_bcb']]],
    cx: [['dem', ['dfc']]], mkt: [['ind', ['i_mkt']]] };
  function porAssunto(t) {
    const saida = {};
    for (const [chave, partes] of Object.entries(ABAS)) {
      const linhas = [], grupos = {}, padrao = [], notas = [], fontes = [];
      for (const [orig, ids] of partes) {
        const c = t[orig];
        if (!c) continue;
        for (const id of ids) {
          const ls = c.linhas.filter((l) => l.gk === id);
          if (!ls.length) continue;
          grupos[id] = c.grupos[id];
          linhas.push(...ls);
          padrao.push(...c.padrao.filter((p) => ls.some((l) => l.id === p)));
        }
        if (c.nota && !notas.includes(c.nota)) notas.push(c.nota);
        if (c.fonte && !fontes.includes(c.fonte)) fontes.push(c.fonte);
      }
      if (linhas.length) saida[chave] = { linhas, grupos, padrao: padrao.length ? padrao : linhas.slice(0, 2).map((l) => l.id), nota: notas.join(' '), fonte: fontes.join(' ') };
    }
    return saida;
  }
})(window.Tela);
