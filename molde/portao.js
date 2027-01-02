/* Portao da pagina da empresa: antes de montar a pagina, busca o que e so de algumas pessoas.
   - Modelo de valor (premissas, valor, teto e margens): so a conta do dono recebe, do Supabase. Nunca esta nos arquivos publicos.
   - Nota e probabilidades: nas empresas fora das abertas, so o Pro recebe. A faixa de dividendo provavel e de todos.
   Depois carrega os scripts da pagina, em ordem (lista em data-scripts da propria tag). */
(function () {
  'use strict';
  const eu = document.currentScript;
  const lista = (eu.getAttribute('data-scripts') || '').split(',').filter(Boolean);
  const raiz = eu.getAttribute('src').replace(/portao\.js.*$/, '');
  const carregar = () => lista.reduce((p, s) => p.then(() => new Promise((ok, erro) => {
    const t = document.createElement('script'); t.src = raiz + s; t.onload = ok; t.onerror = () => erro(new Error(s)); document.body.appendChild(t);
  })), Promise.resolve());

  (async function () {
    const D = window.DADOS;
    window.EH_DONO = false;
    const C = window.Conta, t = D.empresa.ticker, V = D.valuation || {}, P = V.premissas;
    try { if (C) window.EH_DONO = (await C.ehDono()) === true; } catch (err) { window.EH_DONO = false; }
    try {                                                   // premissas: so a conta do dono as recebe
      if (P && P.bloqueado && window.EH_DONO) {
        const x = await C.valuationEmpresa(t).catch(() => null);
        if (x && x.premissas) { V.premissas = x.premissas; D.disponibilidade.premissas = true; }
      }
    } catch (err) { /* sem premissas: a pagina segue sem a aba do dono */ }
    try {                                                   // nota desta empresa, quando e do plano Pro (molde/tela_analise.js)
      const e = C ? await C.pronto : {};
      if (e && e.pro) { const m = await C.indiceValuation(); window.NOTA_PRO = m && m[t] && m[t].nota; }
    } catch (err) { /* sem a nota: a aba mostra o convite */ }
    try { if (window.EH_DONO) await C.trazerPadrao(t); } catch (err) { /* sem sincronizar: vale o do navegador */ }
    try { await carregar(); } catch (err) { document.getElementById('raiz').textContent = 'Não foi possível carregar a página (' + err.message + ').'; }
  })();
})();
