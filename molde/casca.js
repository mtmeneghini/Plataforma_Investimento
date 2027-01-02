/* Comportamento da casca: busca de empresas do topo e menu lateral. Sem bibliotecas e sem servidor: os dados vêm de
   dados/_indice.js (window.INDICE, já em ordem de valor de mercado). */
(function () {
  'use strict';
  const raiz = document.documentElement;
  const q = document.getElementById('cs-q');
  if (!q) return;
  const caixa = q.closest('.cs-busca'), res = document.getElementById('cs-res'), limpar = caixa.querySelector('.cs-x');
  const base = caixa.dataset.base || '';
  const LIMITE = 8;

  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* nomes da CVM vêm abreviados ("Bco Brasil"): abre a abreviação e ignora "de", "do", "da" */
  const termos = s => norm(s).replace(/\bbco\b/g, 'banco').replace(/\bcia\b/g, 'companhia').split(/[^a-z0-9]+/).filter(p => p && !/^(de|do|da|dos|das|e)$/.test(p));
  const EMPRESAS = (window.INDICE || []).map(e => ({ t: e.ticker, nome: e.nome, setor: (e.setor || '').split(' · ')[0], nt: norm(e.ticker), pn: termos(e.nome) }));

  /* quanto menor a nota, mais no alto; null = não aparece */
  function nota(e, texto, palavras) {
    const nome = e.pn.join(' '), frase = palavras.join(' ');
    if (e.nt === texto) return 0;
    if (e.nt.startsWith(texto)) return 1;
    if (nome.startsWith(frase)) return 2;
    if (palavras.every(p => e.pn.some(i => i.startsWith(p)))) return 3;
    if (texto.length > 1 && palavras.every(p => (e.nt + ' ' + nome).includes(p))) return 4;
    if (/^[a-z]{4}\d{1,2}$/.test(texto) && e.nt.slice(0, 4) === texto.slice(0, 4)) return 5;   // ticker da outra classe (final 3 acha o final 4)
    return null;
  }
  function procura(valor) {
    const texto = norm(valor.trim()), palavras = termos(texto);
    if (!texto) return EMPRESAS.slice(0, 6);
    if (!palavras.length) return [];
    return EMPRESAS.map((e, i) => [nota(e, texto, palavras), i, e]).filter(x => x[0] !== null)
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, LIMITE).map(x => x[2]);
  }

  let achados = [], sel = -1, extras = [];
  function usaExtra(a) { const x = extras[+a.dataset.extra]; q.value = ''; limpar.hidden = true; fecha(); q.blur(); document.body.classList.remove('cs-buscando'); if (x) x.faz(); }
  res.addEventListener('click', ev => { const a = ev.target.closest('[data-extra]'); if (a) { ev.preventDefault(); ev.stopPropagation(); usaExtra(a); } });
  const aberta = () => !res.hidden;
  function marca(i) {
    const ops = res.querySelectorAll('[role=option]');
    sel = ops.length ? (i + ops.length) % ops.length : -1;
    ops.forEach((o, k) => o.setAttribute('aria-selected', k === sel));
    if (sel < 0) q.removeAttribute('aria-activedescendant');
    else { q.setAttribute('aria-activedescendant', ops[sel].id); ops[sel].scrollIntoView({ block: 'nearest' }); }
  }
  function desenha() {
    achados = procura(q.value);
    limpar.hidden = !q.value;
    extras = window.CascaExtra ? window.CascaExtra(q.value) : [];          // a página pode oferecer mais coisas (o Screener: filtros)
    res.innerHTML = (q.value.trim() ? '' : '<div class="cs-cab">Maiores por valor de mercado</div>')
      + (extras.length ? '<div class="cs-cab">Filtrar as ações por</div>' + extras.map((x, i) => `<a role="option" id="cs-op-${i}" tabindex="-1" href="#" data-extra="${i}"><b>Filtro</b><span>${esc(x.rotulo)}</span></a>`).join('')
        + (achados.length ? '<div class="cs-cab">Empresas</div>' : '') : '')
      + (achados.map((e, i) => `<a role="option" id="cs-op-${i + extras.length}" tabindex="-1" href="${base}empresa/${encodeURIComponent(e.t)}.html"><b>${esc(e.t)}</b><span>${esc(e.nome)}</span><small>${esc(e.setor)}</small></a>`).join('')
        || (extras.length ? '' : `<p>Nenhuma empresa encontrada. O site cobre ${EMPRESAS.length} empresas.</p>`));
    res.hidden = false;
    res.scrollTop = 0;
    q.setAttribute('aria-expanded', 'true');
    marca(q.value.trim() ? 0 : -1);
  }
  function fecha() {
    res.hidden = true;
    q.setAttribute('aria-expanded', 'false');
    q.removeAttribute('aria-activedescendant');
  }

  q.addEventListener('input', desenha);
  q.addEventListener('focus', () => { document.body.classList.add('cs-buscando'); desenha(); });
  q.addEventListener('click', () => { if (!aberta()) desenha(); });
  q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== q) { fecha(); document.body.classList.remove('cs-buscando'); } }, 150));
  q.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!aberta()) return desenha();
      marca(sel < 0 ? (ev.key === 'ArrowDown' ? 0 : -1) : sel + (ev.key === 'ArrowDown' ? 1 : -1));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const a = aberta() && res.querySelectorAll('[role=option]')[sel];
      if (!a) return;
      if (a.dataset.extra !== undefined) return usaExtra(a);
      if (ev.metaKey || ev.ctrlKey) window.open(a.href, '_blank'); else window.location.href = a.href;
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      if (aberta()) fecha(); else { q.value = ''; limpar.hidden = true; q.blur(); }
    } else if (ev.key === 'Tab') fecha();
  });
  res.addEventListener('mousedown', ev => ev.preventDefault());          // o campo não perde o foco ao clicar na lista
  res.addEventListener('mousemove', ev => {
    const a = ev.target.closest('[role=option]');
    if (a) { const i = +a.id.slice(6); if (i !== sel) marca(i); }
  });
  limpar.addEventListener('mousedown', ev => ev.preventDefault());
  limpar.addEventListener('click', () => { q.value = ''; q.focus(); desenha(); });
  document.addEventListener('mousedown', ev => { if (aberta() && !caixa.contains(ev.target)) fecha(); });

  /* "/" leva à busca, menos quando a pessoa está escrevendo em outro campo */
  document.addEventListener('keydown', ev => {
    if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const el = document.activeElement;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (document.querySelector('.sc-veu')) return;                        // janela de filtros aberta
    ev.preventDefault();
    q.focus();
    q.select();
  });

  /* ------------------------------------------------------------ menu lateral */
  const ham = document.querySelector('.cs-ham'), veu = document.querySelector('.cs-veu'), recolher = document.querySelector('.cs-recolher');
  function gaveta(abre) {
    document.body.classList.toggle('cs-gaveta', abre);
    veu.hidden = !abre;
    ham.setAttribute('aria-expanded', abre);
    ham.setAttribute('aria-label', abre ? 'Fechar o menu' : 'Abrir o menu');
  }
  ham.addEventListener('click', () => gaveta(!document.body.classList.contains('cs-gaveta')));
  veu.addEventListener('click', () => gaveta(false));
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') gaveta(false); });
  const rotulo = () => { recolher.title = raiz.classList.contains('cs-recolhido') ? 'Abrir o menu' : 'Recolher o menu'; recolher.setAttribute('aria-label', recolher.title); };
  recolher.addEventListener('click', () => {
    const r = raiz.classList.toggle('cs-recolhido');
    try { localStorage.setItem('casca.menu', r ? 'recolhido' : 'aberto'); } catch (e) { /* sem armazenamento: vale só nesta página */ }
    rotulo();
    window.dispatchEvent(new Event('resize'));
  });
  rotulo();

  /* ------------------------------------------------------------ abas da empresa no menu
     Só existem na página completa da empresa. Cada aba é o estado `aba` da página (window._componente): clicar troca sem
     recarregar, de qualquer altura da rolagem, e o menu acompanha também quando a aba muda pelos botões dentro da página. */
  const pagina = window._componente;
  const abas = [...document.querySelectorAll('.cs-aba')];
  if (abas.length && pagina) {
    const ids = abas.map(a => a.dataset.aba);
    const marcar = () => abas.forEach(a => {
      const on = a.dataset.aba === pagina.state.aba;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const noHash = () => { const h = location.hash.slice(1), k = h === 'val' ? 'pre' : h === 'dem' || h === 'ind' ? 'res' : h; return ids.includes(k) ? k : null; };
    const gravaHash = () => { try { history.replaceState(null, '', pagina.state.aba === 'sum' ? location.pathname + location.search : '#' + pagina.state.aba); } catch (e) { /* arquivo local: sem hash */ } };
    /* se quem rolou passou da barra de abas, volta ao começo do conteúdo da aba; senão, não mexe na rolagem */
    const noTopo = () => {
      const topo = document.querySelector('.pg-topo');                       // a barra de abas fica presa no topo no celular: mede pelo cabecalho
      if (!topo) return;
      const y = topo.getBoundingClientRect().bottom + scrollY - 56 + 14;
      if (scrollY > y) window.scrollTo({ top: Math.max(0, y) });
    };
    abas.forEach(a => a.addEventListener('click', ev => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;     // abrir em outra janela segue o link
      ev.preventDefault();
      pagina.setState({ aba: a.dataset.aba, hov: null });
      marcar();
      gravaHash();
      noTopo();
      gaveta(false);
    }));
    /* no celular a barra de abas corre para o lado: a aba aberta fica sempre a vista */
    const mostra = () => {
      const barra = document.querySelector('.pg-abas'), b = barra && barra.querySelector('[aria-pressed=true]');
      if (b && barra.scrollWidth > barra.clientWidth) barra.scrollTo({ left: b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2 });
    };
    let ultima = pagina.state.aba;
    document.addEventListener('pi:pintou', () => { marcar(); if (pagina.state.aba !== ultima) { ultima = pagina.state.aba; gravaHash(); mostra(); noTopo(); } });
    window.addEventListener('hashchange', () => { const k = noHash() || 'sum'; if (k !== pagina.state.aba) { pagina.setState({ aba: k, hov: null }); noTopo(); } });
    if (noHash()) pagina.setState({ aba: noHash() }); else marcar();
    mostra();
  }
})();
