// A nota desenhada: um anel com o número e quatro perguntas (Está barata? Paga bem? Dá lucro? É estável?) com Sim, Em parte ou Não.
// Usado no ranking e na aba "Análise". Os critérios de cada pergunta só aparecem ao abrir (aba "Análise"). Não mostra pontos nem cortes (backend/exportar/nota.py).
(function () {
  // bloco, pergunta, nome curto, selos que decidem, desenho
  const BLOCOS = [
    ['preco', 'Está barata?', 'Barata', ['pl'], '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>'],
    ['dividendo', 'Paga bem?', 'Paga bem', ['dy5', 'piso'], '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>'],
    ['lucro', 'Dá lucro?', 'Dá lucro', ['lucro'], '<path d="M4 20V12M10 20V8M16 20V4M2 20h20"/>'],
    ['risco', 'É estável?', 'Estável', ['setor'], '<path d="M12 3 4 6v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V6z"/>'],
  ];
  const estado = (v) => (v === 1 ? 'sim' : v === 0.5 ? 'meio' : v === 0 ? 'nao' : 'sem');
  const DIZ = { sim: 'atende', meio: 'atende em parte', nao: 'não atende', sem: 'sem dado' };
  const MARCA = { sim: '✓', meio: '◐', nao: '✕', sem: '–' };
  const icone = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  window.Nota = {
    BLOCOS, estado, DIZ, MARCA, icone,
    anel: (n, cls) => '<span class="nt-anel ' + (cls || '') + '" style="--v:' + (n == null ? 0 : n) + '"><b>' + (n == null ? '🔒' : n) + '</b></span>',
    // os selos de um bloco, com o indice de cada um na linha da empresa
    selos: (criterios, bloco) => criterios.map((c, i) => Object.assign({ i }, c)).filter((c) => c.bloco === bloco),
    // a resposta de uma pergunta. Sim: atende o que decide e pelo menos metade dos selos; Não: não atende nada, ou falta o que decide e a maioria; o resto, Em parte
    resposta: (criterios, ok, bloco) => {
      const S = window.Nota.selos(criterios, bloco), decide = BLOCOS.find((b) => b[0] === bloco)[3], v = S.map((c) => ok[c.i]).filter((x) => x != null);
      if (!v.length) return 'sem';
      const parte = v.reduce((a, b) => a + b, 0) / v.length, bom = S.filter((c) => decide.includes(c.id)).every((c) => ok[c.i] === 1);
      return bom && parte >= 0.5 ? 'sim' : !parte || (!bom && parte < 0.5) ? 'nao' : 'meio';
    },
    RESP: { sim: 'Sim', meio: 'Em parte', nao: 'Não', sem: 'Sem dado' },
  };
  const st = document.createElement('style');
  st.textContent = '.nt-anel{--t:46px;display:inline-grid;place-items:center;flex:none;width:var(--t);height:var(--t);border-radius:50%;background:conic-gradient(#1B7F4B calc(var(--v)*1%),#E3E8EF 0)}'
    + '.nt-anel b{grid-area:1/1;display:grid;place-items:center;width:calc(var(--t) - 10px);height:calc(var(--t) - 10px);border-radius:50%;background:#fff;font-size:16px;font-weight:800;color:#17212F}'
    + '.nt-anel.grande{--t:112px}.nt-anel.grande b{width:calc(var(--t) - 20px);height:calc(var(--t) - 20px);font-size:40px;letter-spacing:-.03em}'
    + '.nt-m{flex:none;width:13px;font-style:normal;font-weight:800;text-align:center;color:#6B788A}.sim>.nt-m,.meio>.nt-m{color:#1B7F4B}'
    + '.nt-r{flex:none;font-style:normal;font-weight:700;font-size:14px;border-radius:999px;padding:5px 13px;white-space:nowrap;background:#EDF0F5;color:#4A586A}.nt-r.sim{background:#DDF1E5;color:#14653A}.nt-r.meio{background:#FFF3DC;color:#7A4A0B}';
  document.head.appendChild(st);
})();
