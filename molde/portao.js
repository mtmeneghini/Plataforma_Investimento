/* Portao da pagina da empresa: antes de montar a pagina, decide o que esta pessoa pode ver do valuation.
   - Premissas (e a aba Valuation): so a conta do dono as recebe, do Supabase. Nunca estao nos arquivos publicos.
   - Resultado (valor, preco teto, margens, dividendos): empresa gratis traz em valuation.resultado; nas demais, o Pro recebe do Supabase e os outros veem um convite.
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
    window.BLOQUEIO = null; window.EH_DONO = false;
    const C = window.Conta, t = D.empresa.ticker, V = D.valuation || {}, P = V.premissas;
    try { if (C) window.EH_DONO = (await C.ehDono()) === true; } catch (err) { window.EH_DONO = false; }
    try {
      if (P && P.bloqueado) {
        const x = window.EH_DONO ? await C.valuationEmpresa(t).catch(() => null) : null;
        if (x && x.premissas) { V.premissas = x.premissas; D.disponibilidade.premissas = true; }
        else if (!V.resultado) {
          const e = C ? await C.pronto : { logado: false, pro: false };
          const m = e.pro ? await C.indiceValuation() : null;
          if (m) { const r = m[t] || {}; V.resultado = { cen: r.cen, pede: r.pede, sem_teto: r.sem_teto }; }
          else window.BLOQUEIO = { ticker: t, motivo: e.pro ? 'erro' : (e.logado ? 'pro' : 'login') };
        }
      }
    } catch (err) { if (!V.resultado) window.BLOQUEIO = { ticker: t, motivo: 'erro' }; }
    try { if (window.EH_DONO && !window.BLOQUEIO) await C.trazerPadrao(t); } catch (err) { /* sem sincronizar: vale o do navegador */ }
    try { await carregar(); } catch (err) { document.getElementById('raiz').textContent = 'Não foi possível carregar a página (' + err.message + ').'; }
  })();
})();
