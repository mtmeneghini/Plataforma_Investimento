// Linhas das abas Demonstracoes e Indicadores: o layout vem de D.tabelas (generico), os valores das series do arquivo de dados.
(function (T) {
  T.tabelas = function (D) {
    const P = D.periodos, nA = P.anos.length, N = D.empresa.notas || {}, E = D.empresa;
    const saida = {};
    for (const [chave, cfg] of Object.entries(D.tabelas || {})) {
      const linhas = [], grupos = {};
      for (const g of cfg.grupos) {
        grupos[g.id] = { nome: g.nome, calc: !!g.calc };
        for (const l of g.linhas) {
          let id, nome, un, cam, a, t, est;
          if (l.mercado) {
            const m = D.mercado.multiplos[l.mercado];
            id = 'mercado_' + l.mercado; nome = m.nome; un = m.unidade; cam = m.camada;
            a = m.anos.concat([m.hoje]); t = null; est = '';
          } else {
            const s = D.series[l.serie];
            id = l.serie; nome = s.nome; un = s.unidade; cam = s.camada;
            a = s.v.slice(0, nA + 1); t = s.v.slice(nA + 1); est = s.nivel || '';
            if (t.every((v) => v == null)) t = null;
          }
          if (l.rotulo) nome = l.rotulo.replace('{classe}', E.classe || '');
          if (l.est != null) est = l.est;
          if (a.every((v) => v == null)) continue;
          const kind = un === 'pct' ? 'pct' : un === 'x' ? 'x' : 'val';
          const todos = a.concat(t || []).filter((v) => v != null);
          // linha so de saidas (custo, despesa, capex): a tabela mostra o sinal da CVM e a variacao usa o valor absoluto (custo que cresce = +)
          const sai = kind === 'val' && todos.length > 0 && todos.every((v) => v <= 0) && todos.some((v) => v < 0);
          const bom = l.bom || 0;
          linhas.push({ id, nome, un, a, t, kind, sai, est, bom: sai ? -bom : bom, gk: g.id, cam });
        }
      }
      saida[chave] = { padrao: cfg.padrao, nota: cfg.nota, fonte: cfg.fonte + (chave === 'dem' ? (N.dem_fonte || '') : ''), grupos, linhas };
    }
    return saida;
  };
})(window.Tela);
