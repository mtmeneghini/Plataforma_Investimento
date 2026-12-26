/* Conta: login (link no e-mail ou Google), plano free/pro e dados do valuation que so o Pro enxerga.
   Fala com o Supabase direto pela API REST (sem biblioteca). A chave daqui e a PUBLICA (anon/publishable): quem protege os dados e o RLS do banco.
   Configuracao (url, chave, empresas gratis) vem de molde/conta_config.js, gerado por montar_publico.py. Nunca coloque aqui a chave secreta de servico do Supabase. */
(function () {
  'use strict';
  if (window.Conta) return;                          // a pagina pode carregar este arquivo duas vezes
  const CFG = window.CONTA_CFG || {};
  const ABERTO = CFG.ativo === false;                // plano Pro desligado: tudo aberto, sem login (nenhuma chamada ao Supabase)
  const CHAVE = 'pi.sessao';
  const hoje = () => new Date().toISOString().slice(0, 10);
  const lerSessao = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { return null; } };
  const gravarSessao = (s) => { try { if (s) localStorage.setItem(CHAVE, JSON.stringify(s)); else localStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento */ } };
  const cab = (token) => ({ apikey: CFG.chave, Authorization: 'Bearer ' + (token || CFG.chave), 'Content-Type': 'application/json' });

  /* ---------- sessao ---------- */
  function daURL() {                       // volta do link do e-mail / do Google: #access_token=...&refresh_token=...
    const h = location.hash || '';
    if (h.indexOf('access_token=') < 0 && h.indexOf('error_description=') < 0) return null;
    const p = new URLSearchParams(h.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    if (p.get('error_description')) { window.__contaErro = p.get('error_description'); return null; }
    const exp = Number(p.get('expires_at')) || Math.floor(Date.now() / 1000) + (Number(p.get('expires_in')) || 3600);
    return { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_at: exp };
  }
  async function renovar(s) {
    try {
      const r = await fetch(CFG.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: cab(), body: JSON.stringify({ refresh_token: s.refresh_token }) });
      if (!r.ok) return null;
      const j = await r.json();
      return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + j.expires_in };
    } catch (e) { return s; }                                       // sem internet: mantem o que tem
  }
  async function sessaoValida() {
    let s = lerSessao();
    if (!s || !s.access_token) return null;
    if (s.expires_at - 60 < Date.now() / 1000) { s = await renovar(s); gravarSessao(s); }
    return s;
  }
  async function usuario(s) {
    const r = await fetch(CFG.url + '/auth/v1/user', { headers: cab(s.access_token) });
    if (!r.ok) return null;
    return r.json();
  }

  let estado = { logado: false, pro: false, email: null, id: null, proAte: null };
  const ouvintes = [];
  const avisa = () => ouvintes.forEach((f) => { try { f(estado); } catch (e) { /* ouvinte com defeito nao derruba os outros */ } });

  const pronto = (async function () {
    if (ABERTO) { estado = { logado: false, pro: true, aberto: true, email: null, id: null, proAte: null }; return estado; }
    if (!CFG.url) return estado;
    const nova = daURL();
    if (nova) gravarSessao(nova);
    const s = await sessaoValida();
    if (!s) return estado;
    try {
      const u = await usuario(s);
      if (!u) { gravarSessao(null); return estado; }
      const r = await fetch(CFG.url + '/rest/v1/profiles?select=plano,pro_ate&id=eq.' + u.id, { headers: cab(s.access_token) });
      const p = r.ok ? ((await r.json())[0] || {}) : {};
      estado = { logado: true, email: u.email, id: u.id, proAte: p.pro_ate || null, pro: p.plano === 'pro' && !!p.pro_ate && p.pro_ate >= hoje() };
    } catch (e) { /* offline: segue como visitante */ }
    return estado;
  })();

  /* ---------- acoes ---------- */
  const aqui = () => location.origin + location.pathname;
  async function entrarEmail(email) {
    const r = await fetch(CFG.url + '/auth/v1/otp?redirect_to=' + encodeURIComponent(aqui()), { method: 'POST', headers: cab(), body: JSON.stringify({ email: email, create_user: true }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.msg || j.error_description || 'Não foi possível enviar o link.'); }
  }
  /* Botao do Google "de dentro" da pagina (Google Identity Services): a janela mostra o nome do app, nao o endereco do Supabase.
     Entrega um id_token, que o Supabase troca por sessao. Se o script do Google nao carregar, o botao antigo (redirecionamento) segue valendo. */
  const sha256hex = async (t) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map((b) => b.toString(16).padStart(2, '0')).join('');
  function carregaGsi() {
    return new Promise((ok, falha) => {
      if (window.google && window.google.accounts && window.google.accounts.id) return ok();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => ok(); s.onerror = () => falha(new Error('gsi')); document.head.appendChild(s);
    });
  }
  async function botaoGoogle(alvo, msg) {
    if (!CFG.google || !(crypto && crypto.subtle)) return;
    try {
      await carregaGsi();
      const bruto = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('');
      google.accounts.id.initialize({
        client_id: CFG.google, nonce: await sha256hex(bruto), ux_mode: 'popup', auto_select: false, use_fedcm_for_button: false,
        callback: async (r) => {
          msg.className = 'ct-msg'; msg.textContent = 'Entrando…';
          try {
            const x = await fetch(CFG.url + '/auth/v1/token?grant_type=id_token', { method: 'POST', headers: cab(), body: JSON.stringify({ provider: 'google', id_token: r.credential, nonce: bruto }) });
            const j = await x.json();
            if (!x.ok || !j.access_token) throw new Error(j.msg || j.error_description || 'Não foi possível entrar com o Google.');
            gravarSessao({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + j.expires_in });
            location.reload();
          } catch (e) { msg.className = 'ct-msg erro'; msg.textContent = e.message; }
        },
      });
      alvo.innerHTML = '';
      google.accounts.id.renderButton(alvo, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', locale: 'pt-BR', width: 296 });
    } catch (e) { /* fica o botao de redirecionamento */ }
  }
  function entrarGoogle() { location.href = CFG.url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(aqui()); }
  async function sair() {
    const s = lerSessao();
    gravarSessao(null);
    try { if (s) await fetch(CFG.url + '/auth/v1/logout', { method: 'POST', headers: cab(s.access_token) }); } catch (e) { /* ja saiu aqui */ }
    location.reload();
  }

  /* ---------- dados Pro ---------- */
  async function get(caminho) {
    const s = await sessaoValida();
    if (!s) return null;
    const r = await fetch(CFG.url + '/rest/v1/' + caminho, { headers: cab(s.access_token) });
    return r.ok ? r.json() : null;
  }
  const cache = {};
  async function valuationEmpresa(t) {                // premissas da empresa: so a conta do dono (o banco devolve vazio para todos os outros, Pro inclusive)
    if (!(await ehDono())) return null;
    if (!(t in cache)) { const j = await get('valuation_empresa?select=dados&ticker=eq.' + encodeURIComponent(t)); cache[t] = j && j[0] ? j[0].dados : null; }
    return cache[t];
  }
  let indiceP = null;
  function indiceValuation() {                        // {ticker: {valor_int, preco_teto, margens, dy_proj, cen, pede}} so Pro (resultado do modelo; nunca premissas)
    if (ABERTO) return Promise.resolve({});
    if (!indiceP) indiceP = pronto.then(async (e) => {
      if (!e.pro) return null;
      const j = await get('valuation_indice?select=ticker,dados');
      if (!j) return null;
      const m = {};
      j.forEach((x) => { m[x.ticker] = x.dados; });
      return m;
    });
    return indiceP;
  }
  async function contar(criterio) {                   // contagem aberta a todos ("N empresas abaixo do valor")
    try {
      const r = await fetch(CFG.url + '/rest/v1/rpc/contar_valuation', { method: 'POST', headers: cab(), body: JSON.stringify({ criterio: criterio }) });
      return r.ok ? r.json() : null;
    } catch (e) { return null; }
  }
  async function aplicarNoIndice() {                  // junta o valuation Pro ao window.INDICE (as 5 gratis ja vem no indice publico)
    const m = await indiceValuation();
    if (m) (window.INDICE || []).forEach((e) => { if (m[e.ticker]) Object.assign(e, m[e.ticker]); delete e.bloq; });
    return !!m;
  }
  /* ---------- watchlist e valuations salvos (so Pro; o banco recusa os demais) ---------- */
  async function envia(metodo, caminho, corpo, extra) {
    const s = await sessaoValida();
    if (!s) throw new Error('Entre na sua conta.');
    const r = await fetch(CFG.url + '/rest/v1/' + caminho, { method: metodo, headers: Object.assign(cab(s.access_token), extra || {}), body: corpo ? JSON.stringify(corpo) : undefined });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Não foi possível salvar (plano Pro necessário).'); }
  }
  const watchlist = {
    listar: async () => (await get('watchlist?select=ticker,criado_em&order=criado_em.desc')) || [],
    adicionar: async (t) => envia('POST', 'watchlist?on_conflict=user_id,ticker', { user_id: estado.id, ticker: t }, { Prefer: 'resolution=ignore-duplicates,return=minimal' }),
    remover: async (t) => envia('DELETE', 'watchlist?ticker=eq.' + encodeURIComponent(t)),
  };
  async function salvarPremissas(t, g, num) {         // premissas que a pessoa mudou na aba Valuation: guarda no banco (Pro), com o valor e o preco teto que elas geram
    if (!estado.pro) return;
    const n = num || {};
    try { await envia('POST', 'valuations_salvos?on_conflict=user_id,ticker', { user_id: estado.id, ticker: t, premissas: g, valor_int: n.valor_int == null ? null : n.valor_int, preco_teto: n.preco_teto == null ? null : n.preco_teto, preco_ref: n.preco_ref == null ? null : n.preco_ref, data_ref: /^\d{4}-\d{2}-\d{2}$/.test(n.data_ref || '') ? n.data_ref : null, atualizado_em: new Date().toISOString() }, { Prefer: 'resolution=merge-duplicates,return=minimal' }); } catch (e) { /* o navegador continua com a copia local */ }
  }
  async function removerSalvo(t) {                    // a pessoa voltou aos padroes: some o valuation salvo (a watchlist volta a mostrar o do modelo)
    if (!estado.pro) return;
    try { await envia('DELETE', 'valuations_salvos?ticker=eq.' + encodeURIComponent(t)); } catch (e) { /* sem rede: fica o antigo */ }
  }
  async function trazerPremissas(t) {                 // ao abrir a empresa: se o banco tem premissas mais novas, vao para o navegador
    if (!(await pronto).pro) return;
    const j = await get('valuations_salvos?select=premissas,atualizado_em&ticker=eq.' + encodeURIComponent(t));
    if (!j || !j[0]) return;
    try {
      const local = JSON.parse(localStorage.getItem('pi.premissas.' + t) || 'null');
      const remoto = j[0].premissas;
      if (remoto && remoto.v === 1 && (!local || !local.em || (remoto.em && remoto.em > local.em))) localStorage.setItem('pi.premissas.' + t, JSON.stringify(remoto));
    } catch (e) { /* sem armazenamento */ }
  }
  /* ---------- o dono do site (so ele edita premissas; o que ele define vira o padrao de todos) ---------- */
  let donoP = null;
  function ehDono() {                                 // true so para a conta do dono (o banco decide: funcao eh_dono); visitante e demais contas: false
    if (!donoP) donoP = (async function () {
      if (ABERTO || !(await pronto).logado) return false;
      try {
        const s = await sessaoValida();
        const r = await fetch(CFG.url + '/rest/v1/rpc/eh_dono', { method: 'POST', headers: cab(s.access_token), body: '{}' });
        return r.ok ? (await r.json()) === true : false;
      } catch (e) { return false; }
    })();
    return donoP;
  }
  async function salvarPadrao(t, g) {                 // g = {v:1, vp, trava, em}: tudo o que o dono definiu para a empresa (o banco recusa quem nao e o dono)
    await envia('POST', 'valuation_padrao?on_conflict=ticker', { ticker: t, premissas: g }, { Prefer: 'resolution=merge-duplicates,return=minimal' });
  }
  async function removerPadrao(t) { await envia('DELETE', 'valuation_padrao?ticker=eq.' + encodeURIComponent(t)); }
  async function trazerPadrao(t) {                    // ao abrir a empresa, o dono recebe do banco o que definiu (vale o do banco; sem linha = padroes calculados)
    if (!(await ehDono())) return;
    const j = await get('valuation_padrao?select=premissas&ticker=eq.' + encodeURIComponent(t));
    if (!Array.isArray(j)) return;                     // sem rede: vale o do navegador
    try {
      if (j[0] && j[0].premissas && j[0].premissas.v === 1) localStorage.setItem('pi.premissas.' + t, JSON.stringify(j[0].premissas));
      else localStorage.removeItem('pi.premissas.' + t);
    } catch (e) { /* sem armazenamento */ }
  }
  async function listarValuationsSalvos() { return (await get('valuations_salvos?select=ticker,premissas,valor_int,preco_teto,preco_ref,data_ref,atualizado_em&order=atualizado_em.desc')) || []; }
  async function listarTetosProjetivos() { return (await get('teto_projetivo_salvos?select=ticker,lpa,payout,g,dy,teto,dpa_proj,preco_ref,data_ref,nota,atualizado_em&order=atualizado_em.desc')) || []; }
  async function salvarTetoProjetivo(t, x) {          // preco teto projetivo da pagina Meu valuation (so Pro): x = {lpa, payout, g, dy, teto, dpa_proj, preco_ref, data_ref, nota}
    if (!estado.pro) throw new Error('A página Meu valuation é do plano Pro.');
    const d = /^\d{4}-\d{2}-\d{2}$/.test(x.data_ref || '') ? x.data_ref : null;
    await envia('POST', 'teto_projetivo_salvos?on_conflict=user_id,ticker', { user_id: estado.id, ticker: t, lpa: x.lpa, payout: x.payout, g: x.g, dy: x.dy, teto: x.teto == null ? null : x.teto, dpa_proj: x.dpa_proj == null ? null : x.dpa_proj, preco_ref: x.preco_ref == null ? null : x.preco_ref, data_ref: d, nota: x.nota || null, atualizado_em: new Date().toISOString() }, { Prefer: 'resolution=merge-duplicates,return=minimal' });
  }
  async function removerTetoProjetivo(t) { await envia('DELETE', 'teto_projetivo_salvos?ticker=eq.' + encodeURIComponent(t)); }
  async function excluirConta() {
    const s = await sessaoValida();
    const r = await fetch(CFG.url + '/rest/v1/rpc/excluir_minha_conta', { method: 'POST', headers: cab(s.access_token), body: '{}' });
    if (!r.ok) throw new Error('Não foi possível excluir agora.');
    gravarSessao(null);
  }
  const gratis = (t) => (CFG.gratis || []).indexOf(t) >= 0;

  /* ---------- interface ---------- */
  const CSS = `
.ct-btn{font:600 13px 'Inter',system-ui,sans-serif;border:1px solid #D5DCE6;background:#fff;color:#17212F;border-radius:999px;padding:7px 16px;cursor:pointer;white-space:nowrap;min-height:34px}
.ct-estrela{margin-left:0}@media (min-width:760px){.cs-topo .ct-menu{order:9}}.ct-estrela i{font-style:normal;margin-right:6px}.ct-ini{display:none}
@media (max-width:759px){.cs-topo .ct-btn{padding:0 14px;min-height:40px;font-size:14px}.cs-topo .ct-estrela{padding:0;width:40px;flex:none}.ct-estrela i{margin:0;font-size:20px;line-height:1}.ct-estrela span{display:none}
.cs-topo .ct-ini{display:inline}.cs-topo .ct-nome{display:none}.cs-topo .ct-menu .ct-sel{margin-left:6px}}
.ct-btn:hover{border-color:#2670B8;color:#2670B8}.ct-azul{background:#2670B8;color:#fff;border-color:#2670B8}.ct-azul:hover{background:#18508A;color:#fff}
.ct-menu{position:relative;display:inline-block}.ct-pop{position:absolute;right:0;top:calc(100% + 6px);background:#fff;border:1px solid #D5DCE6;border-radius:14px;box-shadow:0 8px 28px rgba(23,33,47,.16);padding:12px;min-width:220px;z-index:90;font:13px 'Inter',system-ui,sans-serif;color:#17212F}
.ct-pop div{padding:4px 6px;color:#5C6A7C;word-break:break-all}.ct-pop button,.ct-pop a{display:block;width:100%;text-align:left;border:0;background:none;padding:8px 6px;border-radius:8px;cursor:pointer;font:600 13px 'Inter',system-ui,sans-serif;color:#17212F;text-decoration:none;box-sizing:border-box}
.ct-pop button:hover,.ct-pop a:hover{background:#F2F5F9}.ct-sel{display:inline-block;font:700 11px 'Inter',sans-serif;border-radius:5px;padding:2px 7px;margin-left:6px;background:#E3EEF9;color:#18508A}.ct-sel.pro{background:#FFE9B8;color:#7A4A0B}
.ct-fundo{position:fixed;inset:0;background:rgba(23,33,47,.5);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px}
.ct-caixa{background:#fff;border-radius:20px;max-width:420px;width:100%;padding:26px;font:14px 'Inter',system-ui,sans-serif;color:#17212F;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.ct-caixa h2{margin:0 0 6px;font-size:21px}.ct-caixa p{margin:0 0 14px;color:#5C6A7C;line-height:1.5}.ct-caixa input{width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border:1px solid #D5DCE6;border-radius:10px;margin-bottom:10px}
.ct-caixa .ct-btn{width:100%;margin-bottom:8px;padding:11px}.ct-msg{font-size:13px;margin:6px 0;color:#0E6B55}.ct-msg.erro{color:#B42318}.ct-fim{font-size:11.5px;color:#5C6A7C;margin-top:10px;line-height:1.45}
.ct-x{float:right;border:0;background:none;font-size:20px;cursor:pointer;color:#5C6A7C}
.ct-trava{background:#fff;border:1px solid #E6EAF0;border-radius:20px;box-shadow:0 1px 3px rgba(23,33,47,.07);padding:22px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.ct-gsi{display:flex;justify-content:center;min-height:44px;margin-top:8px}.ct-gsi .ct-btn{margin-top:0}.ct-trava b{font-size:16px}.ct-trava span{color:#5C6A7C;font-size:14px;line-height:1.5}.ct-enfeite{filter:blur(5px);user-select:none;pointer-events:none;color:#8696AB}`;
  function estilo() {
    if (document.getElementById('ct-css')) return;
    const s = document.createElement('style'); s.id = 'ct-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const base = () => { const m = document.querySelector('script[src*="molde/conta.js"]'); return m ? m.getAttribute('src').replace(/molde\/conta\.js.*$/, '') : ''; };

  function modal(motivo) {
    estilo();
    const f = document.createElement('div'); f.className = 'ct-fundo';
    const texto = motivo === 'pro' ? 'Este conteúdo é do plano Pro.' : motivo === 'login' ? 'Entre para ver mais.' : 'Entre ou crie sua conta grátis.';
    f.innerHTML = '<div class="ct-caixa" role="dialog" aria-modal="true" aria-label="Entrar"><button class="ct-x" aria-label="Fechar" type="button">×</button>'
      + '<h2>Entrar na plataforma</h2><p>' + texto + ' Sem senha: enviamos um link para o seu e-mail.</p>'
      + '<input type="email" placeholder="seu@email.com" autocomplete="email" aria-label="E-mail">'
      + '<button class="ct-btn ct-azul" type="button" data-a="email">Receber o link</button>'
      + '<div class="ct-gsi"><button class="ct-btn" type="button" data-a="google">Continuar com Google</button></div><div class="ct-msg" role="status"></div>'
      + '<div class="ct-fim">Ao entrar você concorda com os <a href="' + base() + 'termos.html">termos</a> e a <a href="' + base() + 'privacidade.html">política de privacidade</a>. Conteúdo informativo; não é recomendação de investimento.</div></div>';
    document.body.appendChild(f);
    const msg = f.querySelector('.ct-msg'), inp = f.querySelector('input');
    botaoGoogle(f.querySelector('.ct-gsi'), msg);
    const fechar = () => f.remove();
    f.addEventListener('click', async (ev) => {
      if (ev.target === f || ev.target.classList.contains('ct-x')) return fechar();
      const a = ev.target.dataset && ev.target.dataset.a;
      if (a === 'google') entrarGoogle();
      if (a === 'email') {
        const m = inp.value.trim();
        if (!/^\S+@\S+\.\S+$/.test(m)) { msg.className = 'ct-msg erro'; msg.textContent = 'Digite um e-mail válido.'; return; }
        msg.className = 'ct-msg'; msg.textContent = 'Enviando…';
        try { await entrarEmail(m); msg.textContent = 'Pronto! Abra o link que enviamos para ' + m + ' (olhe também o spam).'; }
        catch (e) { msg.className = 'ct-msg erro'; msg.textContent = e.message; }
      }
    });
    f.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechar(); });
    inp.focus();
  }

  function abrirPro(que) {                              // aviso "isto e do plano Pro", com a contagem aberta para dar vontade
    estilo();
    const e = estado, r = base();
    const f = document.createElement('div'); f.className = 'ct-fundo';
    f.innerHTML = '<div class="ct-caixa" role="dialog" aria-modal="true"><button class="ct-x" type="button" aria-label="Fechar">×</button><h2>🔒 ' + (que === 'watchlist' ? 'Watchlist do plano Pro' : 'Valuation do plano Pro') + '</h2>'
      + '<p>' + (que === 'watchlist' ? 'Salvar empresas na watchlist e acompanhá-las com valor, preço teto e margem faz parte do plano Pro. ' : 'Valor intrínseco, preço teto, margens de segurança e o DY projetado de todas as empresas, com filtros e ordenação, fazem parte do plano Pro. ')
      + 'Cinco empresas mostram esses números de graça: ' + esc((CFG.gratis || []).join(', ')) + '.</p><p class="ct-msg" id="ct-cont" style="min-height:1.2em"></p>'
      + (e.logado ? '' : '<button class="ct-btn" type="button" data-a="entrar">Entrar grátis</button>')
      + '<a class="ct-btn ct-azul" href="' + r + 'planos.html" style="display:block;text-align:center;text-decoration:none;box-sizing:border-box">Ver o plano Pro</a></div>';
    document.body.appendChild(f);
    f.addEventListener('click', (ev) => { if (ev.target === f || ev.target.classList.contains('ct-x')) f.remove(); else if (ev.target.dataset.a === 'entrar') { f.remove(); modal('login'); } });
    contar('abaixo_do_valor').then((n) => { if (n != null) f.querySelector('#ct-cont').textContent = n + ' empresas estão abaixo do valor intrínseco pelo modelo hoje. Quais? Só no Pro.'; });
  }

  function estrela(topo, t) {                        // botao "Acompanhar" (watchlist) na pagina da empresa
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ct-btn ct-estrela';
    let na = false;
    const pinta = () => { b.innerHTML = '<i aria-hidden="true">' + (na ? '★' : '☆') + '</i><span>' + (na ? 'Na watchlist' : 'Acompanhar') + '</span>'; b.setAttribute('aria-label', na ? 'Tirar da watchlist' : 'Acompanhar esta empresa'); b.title = estado.pro ? 'Watchlist' : 'A watchlist é do plano Pro'; };
    pinta(); topo.appendChild(b);
    pronto.then(async (e) => { if (e.pro) { na = (await watchlist.listar()).some((x) => x.ticker === t); pinta(); } });
    b.onclick = async () => {
      if (!estado.logado) return modal('login');
      if (!estado.pro) return abrirPro('watchlist');
      try { if (na) await watchlist.remover(t); else await watchlist.adicionar(t); na = !na; pinta(); } catch (e) { alert(e.message); }
    };
  }

  function botao() {                                   // coloca "Entrar" / menu da conta no topo da casca e na home
    estilo();
    const raiz = base();
    const montar = (alvo, antigo) => {
      const w = document.createElement('span'); w.className = 'ct-menu';
      const html = () => estado.logado
        ? '<button class="ct-btn" type="button" aria-haspopup="true" aria-label="Minha conta"><b class="ct-ini" aria-hidden="true">' + esc(estado.email[0].toUpperCase()) + '</b><span class="ct-nome">' + esc(estado.email.split('@')[0]) + '</span><span class="ct-sel ' + (estado.pro ? 'pro' : '') + '">' + (estado.pro ? 'PRO' : 'GRÁTIS') + '</span></button>'
        : '<button class="ct-btn ct-azul" type="button">Entrar</button>';
      const pinta = () => { w.innerHTML = html(); };
      pinta(); ouvintes.push(pinta);
      w.addEventListener('click', (ev) => {
        const b = ev.target.closest('button,a'); if (!b) return;
        if (b.dataset.sair) return sair();
        if (!estado.logado) return modal();
        let p = w.querySelector('.ct-pop');
        if (p) { if (b.tagName === 'BUTTON') p.remove(); return; }
        p = document.createElement('span'); p.className = 'ct-pop';
        p.innerHTML = '<div>' + esc(estado.email) + '</div>' + (estado.pro ? '<div>Pro até ' + esc(estado.proAte) + '</div>' : '')
          + '<a href="' + raiz + 'minha-conta.html">Minha conta</a>' + (estado.pro ? '' : '<a href="' + raiz + 'planos.html">Ver o plano Pro</a>')
          + '<button type="button" data-sair="1">Sair</button>';
        w.appendChild(p);
      });
      if (antigo) antigo.replaceWith(w); else alvo.appendChild(w);
    };
    const velho = document.querySelector('.h-entrar');             // home
    if (velho) { montar(null, velho); return; }
    const topo = document.querySelector('.cs-topo');               // demais paginas
    if (topo) montar(topo, null);
    const m = location.pathname.match(/\/empresa\/([A-Z0-9]{5,6})\.html$/);
    if (m && topo) estrela(topo, m[1]);
  }

  window.Conta = {
    pronto, estado: () => estado, aoMudar: (f) => ouvintes.push(f), entrarEmail, entrarGoogle, sair, abrirEntrar: modal, abrirPro,
    valuationEmpresa, indiceValuation, aplicarNoIndice, contar, gratis, esc, watchlist, salvarPremissas, removerSalvo, trazerPremissas, ehDono, salvarPadrao, removerPadrao, trazerPadrao, listarValuationsSalvos, listarTetosProjetivos, salvarTetoProjetivo, removerTetoProjetivo, excluirConta,
    trava(motivo, titulo, texto) {                     // cartao "conteudo Pro" (HTML) para as paginas montarem
      estilo();
      const r = base();
      const b = motivo === 'pro' ? '<a class="ct-btn ct-azul" href="' + r + 'planos.html" style="text-decoration:none;width:auto">Ver o plano Pro</a>'
        : '<button class="ct-btn ct-azul" type="button" onclick="Conta.abrirEntrar(\'login\')" style="width:auto">Entrar grátis</button>';
      return '<div class="ct-trava"><b>🔒 ' + esc(titulo) + '</b><span>' + esc(texto) + '</span>' + b + '</div>';
    },
  };
  pronto.then(() => { avisa(); });
  pronto.then(async () => { if (await ehDono()) document.querySelectorAll('[data-dono]').forEach((e) => { e.style.display = ''; }); });
  const iniciar = () => { if (!ABERTO) botao(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
