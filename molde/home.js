/* Home: tudo vem de window.INDICE (dados/_indice.js), o mesmo indice das outras paginas. */
(function () {
  'use strict';
  const I = window.INDICE || [];
  const E = I.filter(e => e.preco), V = E.filter(e => e.valor_int != null);
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rs = v => nf(v, 2), p1 = v => nf(Math.abs(v), 1) + '%';
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); };
  const link = (e, h) => 'empresa/' + e.ticker + '.html' + (h || '');

  /* ---- topo: menu no celular ---- */
  const nav = $('#h-nav'), ham = $('.h-ham');
  const fecha = () => { nav.classList.remove('on'); ham.setAttribute('aria-expanded', 'false'); };
  ham.onclick = () => { const on = nav.classList.toggle('on'); ham.setAttribute('aria-expanded', on); };
  nav.addEventListener('click', e => { if (e.target.tagName === 'A') fecha(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') fecha(); });

  /* ---- busca ---- */
  const q = $('#h-q'), res = $('#h-res');
  let achados = [], sel = -1;
  function busca() {
    const t = norm(q.value.trim());
    if (!t) { res.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
    const a = I.filter(e => norm(e.ticker).startsWith(t)), b = I.filter(e => !a.includes(e) && (norm(e.nome).includes(t) || norm(e.ticker).includes(t)));
    achados = a.concat(b).slice(0, 6); sel = achados.length ? 0 : -1;
    res.innerHTML = achados.length ? achados.map((e, i) => '<a role="option" href="' + link(e) + '"' + (i === 0 ? ' class="on"' : '') + '><b>' + esc(e.ticker) + '</b><small>' + esc(e.nome) + '</small></a>').join('') : '<p>Nenhuma empresa encontrada.</p>';
    res.hidden = false; q.setAttribute('aria-expanded', 'true');
  }
  q.addEventListener('input', busca);
  q.addEventListener('keydown', ev => {
    const as = [...res.querySelectorAll('a')];
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); if (!as.length) return; sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((x, i) => x.classList.toggle('on', i === sel)); }
    else if (ev.key === 'Enter' && achados[sel >= 0 ? sel : 0]) location.href = link(achados[sel >= 0 ? sel : 0]);
    else if (ev.key === 'Escape') { res.hidden = true; }
  });
  document.addEventListener('click', ev => { if (!ev.target.closest('.h-busca')) res.hidden = true; });

  /* ---- a ficha de uma acao: cotacao, valor e preco teto na mesma escala; dividendos ao lado ---- */
  function ficha(e) {
    const preco = e.preco, valor = e.valor_int, teto = e.preco_teto, mv = e.margem_valor, mt = e.margem_teto;
    const mx = Math.max(preco, valor, teto || 0), pct = v => 100 * v / mx, pg = pct(preco);
    const bom = mv >= 0;
    /* trecho entre a barra e a linha da cotacao: verde = a cotacao esta abaixo da barra, vermelho = acima */
    const gap = v => '<i class="h-gap ' + (v >= preco ? 'v' : 'r') + '" style="left:' + pct(Math.min(v, preco)) + '%;width:' + pct(Math.abs(v - preco)) + '%"></i>';
    const linha = (nome, v, cl, extra, txt, tc) => '<div class="h-r"><div><span>' + nome + '</span><b>R$ ' + rs(v) + '</b></div><div class="h-pista"><i class="h-f ' + cl + '" style="width:' + pct(v) + '%"></i>' + extra + '</div><p class="h-gc ' + tc + '">' + txt + '</p></div>';

    const rValor = linha('Valor intrínseco', valor, 'tn', gap(valor),
      bom ? 'Cotação ' + p1(mv) + ' abaixo do valor: é a margem de segurança.' : 'Cotação ' + p1((preco / valor - 1) * 100) + ' acima do valor: sem margem de segurança.', bom ? 'v' : 'r');
    const rTeto = teto ? linha('Preço teto', teto, 'az', gap(teto),
      mt >= 0 ? 'Cotação ' + p1(mt) + ' abaixo do preço teto.' : 'Cotação ' + p1((preco / teto - 1) * 100) + ' acima do preço teto.', mt >= 0 ? 'v' : 'r') : '';
    const rCota = linha('Cotação hoje', preco, 'cv', '', 'Fechamento de ' + dmy(e.data) + '.', 'n');

    /* dividendos: projetado x exigido */
    let dy = '';
    if (e.dy_proj != null && e.prem) {
      const y = e.prem.y, d = e.dy_proj, md = Math.max(d, y), ok = d >= y, prov = d * preco / 100;
      dy = '<h4 class="h-ft">Dividendos</h4><p class="h-fs">Quanto a ação deve render por ano, sobre a cotação.</p>'
        + '<div class="h-dyn">' + nf(d, 1) + '%<small>dividend yield projetado</small></div>'
        + '<div class="h-dys"><div><div><span>Projetado</span><b>' + nf(d, 1) + '%</b></div><div class="h-pista"><i class="h-f ' + (ok ? 'v' : 'r') + '" style="width:' + 100 * d / md + '%"></i></div></div>'
        + '<div><div><span>Exigido no modelo</span><b>' + nf(y, 1) + '%</b></div><div class="h-pista"><i class="h-f tn" style="width:' + 100 * y / md + '%"></i></div></div></div>'
        + '<p class="h-ok ' + (ok ? 'v' : 'r') + '">' + (ok ? 'Acima do exigido' : 'Abaixo do exigido') + '</p>'
        + '<p class="h-dnota">Dividendo previsto: R$ ' + rs(prov) + ' por ação em 12 meses.' + (teto ? ' O preço teto (R$ ' + rs(teto) + ') é o máximo a pagar para ainda receber ' + nf(y, 1) + '% ao ano.' : '') + '</p>';
    } else dy = '<h4 class="h-ft">Dividendos</h4><p class="h-dnota">Sem projeção de dividendos para esta empresa.</p>';

    return '<header class="h-fh"><div><h3>' + esc(e.ticker) + '</h3><p>' + esc(e.nome) + '</p></div>'
      + '<div class="h-ver ' + (bom ? 'v' : 'r') + '"><b>' + (bom ? 'Barata' : 'Cara') + '</b><span>' + (bom ? 'Margem de segurança de ' + p1(mv) : 'Sem margem de segurança') + '</span></div></header>'
      + '<div class="h-fc"><div class="h-fp"><h4 class="h-ft">Preço x valor</h4><p class="h-fs">Todas as barras na mesma escala. Se a barra passa da linha tracejada, a cotação está abaixo.</p>'
      + '<div class="h-bs"><div class="h-g' + (pg > 62 ? ' dir' : '') + '" style="left:' + pg + '%"><span class="h-gl">Cotação R$ ' + rs(preco) + '</span></div>' + rValor + rTeto + rCota + '</div></div>'
      + '<div class="h-fd">' + dy + '</div></div>';
  }

  /* ---- o modelo, como uma conta com os numeros da empresa ---- */
  function conta(e) {
    const p = e.prem; if (!p) return '<p class="h-nota">Sem premissas disponíveis para ' + esc(e.ticker) + '.</p>';
    const T = [[nf(p.roe, 1) + '%', 'ROE'], p.g != null ? ['+' + nf(p.g, 1) + '%', 'lucro por ano, por ' + p.n + ' anos'] : null,
      [nf(p.po, 0) + '%', 'do lucro em dividendos'], [nf(p.pl, 1) + 'x', 'P/L de saída'], [nf(p.k, 1) + '%', 'retorno exigido ao ano']].filter(Boolean);
    return T.map(t => '<div class="h-t"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>').join('')
      + '<div class="h-t h-t-r"><b>R$ ' + rs(e.valor_int) + '</b><span>vale ' + esc(e.ticker) + '</span></div>';
  }
  function pinta(e) {
    $('#h-ficha').innerHTML = ficha(e);
    $('#h-conta').innerHTML = conta(e);
    $('#h-conta').style.setProperty('--n', $('#h-conta').querySelectorAll('.h-t:not(.h-t-r)').length || 1);
    $('#h-ver').href = link(e, '#val'); $('#h-ver').textContent = 'Ver a valuation completa de ' + e.ticker;
    document.querySelectorAll('#h-chips button').forEach(b => { const on = b.dataset.t === e.ticker; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  }
  const ex = V.slice(0, 6);
  if (ex.length) {
    $('#h-chips').innerHTML = '<span role="presentation">Escolha uma empresa:</span>' + ex.map(e => '<button type="button" role="tab" data-t="' + esc(e.ticker) + '">' + esc(e.ticker) + '</button>').join('');
    $('#h-chips').onclick = ev => { const b = ev.target.closest('button'); if (b) pinta(ex.find(e => e.ticker === b.dataset.t)); };
    pinta(ex[0]);
  }
})();
