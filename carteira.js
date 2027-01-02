/* Nota da sua carteira. As ações ficam só neste aparelho. Sem Pro, a tela usa apenas o que é aberto
   (dados/_screener.js e as notas das empresas abertas em dados/_nota.js): não diz nem sugere quem está no topo do ranking. */
(async function () {
  const N = window.NOTA, S = window.SCREENER, alvo = document.getElementById('carteira');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const br = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pos = {}; S.campos.forEach((c, i) => { pos[c.id] = i; });
  const EMP = {}; S.linhas.forEach((l) => { EMP[l[pos.ticker]] = l; });
  const v = (t, id) => (pos[id] == null ? null : EMP[t][pos[id]]);
  let est = {};
  try { est = window.Conta ? await window.Conta.pronto : {}; } catch (e) { est = {}; }
  const notas = {}; (N.linhas || []).forEach((l) => { notas[l.t] = l; });
  let completo = !(N.fechadas || []).length;
  if (!completo && est.pro) {
    const m = await window.Conta.indiceValuation().catch(() => null);
    if (m) { Object.keys(m).forEach((t) => { const l = m[t].nota; if (l && l.ok && l.ok.length === N.criterios.length) notas[t] = l; }); completo = true; }
  }
  const CHAVE = 'carteira';
  let minhas = [];
  try { minhas = (JSON.parse(localStorage.getItem(CHAVE)) || []).filter((t) => EMP[t]); } catch (e) { minhas = []; }
  const guarda = () => { try { localStorage.setItem(CHAVE, JSON.stringify(minhas)); } catch (e) { /* sem armazenamento: vale só nesta página */ } };

  alvo.innerHTML = '<h1>Nosso ranking</h1><nav class="rk-vistas" aria-label="Tipo de ranking"><a href="ranking.html">Melhores notas</a><a href="vencedoras.html">Vencem o Ibovespa</a><a href="carteira.html" aria-current="page">Minha carteira</a></nav>'
    + '<p class="sub">Digite as ações que você tem e veja como elas estão. Elas ficam só neste aparelho.</p>'
    + '<form class="ct-add"><input id="ct-q" list="ct-lista" placeholder="Ex.: VALE3 ITSA4 WEGE3" aria-label="Ticker das suas ações" autocomplete="off" autocapitalize="characters" spellcheck="false">'
    + '<button type="submit">Adicionar</button><datalist id="ct-lista">' + Object.keys(EMP).sort().map((t) => '<option value="' + t + '">' + esc(v(t, 'nome')) + '</option>').join('') + '</datalist></form>'
    + '<p class="ct-aviso" role="status"></p><div class="ct-corpo"></div>';
  const form = alvo.querySelector('.ct-add'), campo = alvo.querySelector('#ct-q'), corpo = alvo.querySelector('.ct-corpo'), aviso = alvo.querySelector('.ct-aviso');

  const quadro = (num, texto, cls) => '<div class="ct-q ' + (cls || '') + '"><b>' + num + '</b><span>' + texto + '</span></div>';
  function desenha() {
    if (!minhas.length) {
      corpo.innerHTML = '<div class="ct-vazio"><p>Nenhuma ação ainda.</p><button type="button" data-exemplo>Ver um exemplo</button></div>';
      return;
    }
    const n = minhas.length, FX = N.faixas || {}, C = window.Chances, comFx = minhas.filter((t) => FX[t]);
    // R$ 1.000 divididos por igual entre as acoes que tem estimativa
    const media1 = (i) => comFx.reduce((a, t) => a + FX[t][i], 0) / comFx.length;
    const lucro = minhas.filter((t) => v(t, 'lucro_anos_pos') >= 5).length;
    const pagam = minhas.filter((t) => v(t, 'dy') >= 6).length;
    const sabidas = minhas.filter((t) => notas[t]);
    const media = sabidas.length === n ? Math.round(sabidas.reduce((a, t) => a + notas[t].n, 0) / n) : null;
    const naLista = sabidas.filter((t) => notas[t].lista).length;
    const resumo = '<div class="ct-resumo">'
      + (completo ? quadro(naLista + ' de ' + n, 'estão no topo do ranking' + (media == null ? '' : ' · nota média ' + media), 'forte')
        : '<a class="ct-q tranca" href="planos.html"><b>🔒</b><span>quantas estão no topo do ranking e a nota média</span></a>')
      + quadro(comFx.length ? 'R$ ' + br(10 * media1(0), 0) + ' a ' + br(10 * media1(2), 0) : '—', 'de dividendo provável em 12 meses, a cada R$ 1.000 divididos por igual', 'faixa')
      + quadro(lucro + ' de ' + n, 'com lucro nos últimos 5 anos')
      + quadro(pagam + ' de ' + n, 'pagaram 6% ou mais em 12 meses') + '</div>';
    const linha = (t) => {
      const l = notas[t], la = v(t, 'lucro_anos_pos'), dy = v(t, 'dy');
      const nota = l ? window.Nota.anel(l.n) + (l.lista ? '<em class="ct-selo">no topo</em>' : '')
        : '<a href="planos.html" class="ct-cad" aria-label="Nota no plano Pro">' + window.Nota.anel(null) + '</a>';
      const chance = l && l.p ? '<span class="' + C.tom(l.p[1], N.bolsa[1]) + '">' + l.p[1] + '%</span>' : '<a class="ct-cad" href="planos.html" aria-label="Chance de ganhar com a ação no plano Pro">🔒</a>';
      return '<div class="ct-l"><a class="ct-emp" href="empresa/' + encodeURIComponent(t) + '.html"><b>' + t + '</b><small>' + esc(v(t, 'nome')) + '</small></a>'
        + '<span class="ct-nota">' + nota + '</span>'
        + '<span class="ct-d"><i>Chance de ganhar, 3 anos</i>' + chance + '</span>'
        + '<span class="ct-d"><i>Dividendo provável</i>' + (FX[t] ? '<span>' + C.faixaTxt(FX[t]) + '</span>' : '<span class="ct-nada">sem estimativa</span>') + '</span>'
        + '<span class="ct-d"><i>Lucro seguido</i>' + (la == null ? '—' : '<span class="' + (la >= 5 ? 'bom' : la >= 1 ? 'meio' : 'ruim') + '">' + la + (la === 1 ? ' ano' : ' anos') + '</span>') + '</span>'
        + '<span class="ct-d"><i>Dividendo 12m</i>' + (dy == null ? '—' : '<span class="' + (dy >= 6 ? 'bom' : dy >= 2 ? 'meio' : 'ruim') + '">' + br(dy, 1) + '%</span>') + '</span>'
        + '<button type="button" data-tirar="' + t + '" title="Remover ' + t + '" aria-label="Remover ' + t + '">×</button></div>';
    };
    const convite = completo || sabidas.length === n ? '' : '<div class="ct-pro"><strong>Veja a nota de todas as suas ações</strong><p>No Pro você vê a nota de cada uma, a chance de ganhar dinheiro com ela e quais estão no topo do ranking.</p>'
      + '<button type="button" class="ct-cta" data-avisar>Avise-me com preço de fundador</button></div>';
    corpo.innerHTML = resumo + '<div class="ct-tabela">' + minhas.map(linha).join('') + '</div>' + convite;
    if (window.Conta && window.Conta.pintarAviso) window.Conta.pintarAviso();
  }
  function soma(texto) {
    const lidos = texto.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean), fora = lidos.filter((t) => !EMP[t]);
    lidos.filter((t) => EMP[t] && !minhas.includes(t)).forEach((t) => minhas.push(t));
    aviso.textContent = fora.length ? 'Ainda não temos: ' + fora.join(', ') + '.' : '';
    guarda(); desenha();
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); soma(campo.value); campo.value = ''; });
  campo.addEventListener('input', (e) => { const t = campo.value.trim().toUpperCase(); if (e.inputType === 'insertReplacementText' && EMP[t]) { soma(t); campo.value = ''; } });
  corpo.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tirar) { minhas = minhas.filter((t) => t !== b.dataset.tirar); guarda(); desenha(); }
    if (b.hasAttribute('data-exemplo')) soma('PETR4 VALE3 ITSA4 WEGE3 MGLU3');
  });
  desenha();
})();
