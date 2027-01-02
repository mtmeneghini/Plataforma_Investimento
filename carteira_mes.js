// Carteira do mês: empresas, pesos, entradas e saídas da última revisão (dados/_carteira.js, backend/exportar/carteira_mes.py).
// Sem Pro o arquivo público só traz os nomes das empresas abertas; das outras vêm apenas as contagens.
(async function () {
  let D = window.CARTEIRA;
  const N = window.NOTA, alvo = document.getElementById('carteira-mes');
  let est = {};
  try { est = window.Conta ? await window.Conta.pronto : {}; } catch (e) { est = {}; }
  const notas = {}, topo = {}, anota = (l) => { notas[l.t] = l.n; topo[l.t] = !!l.lista; };
  (N.linhas || []).forEach(anota);
  if (D.fechada && est.pro) {
    const m = await window.Conta.indiceValuation().catch(() => null);
    if (m && m._carteira) {
      D = m._carteira.carteira;
      Object.keys(m).forEach((t) => { if (m[t].nota) anota(m[t].nota); });
    }
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const br = (n, d) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pc = (n) => br(n, n % 1 ? 1 : 0) + '%';
  const ret = (v) => (v == null ? '<b>—</b>' : '<b class="' + (v > 0 ? 'bom' : v < 0 ? 'ruim' : '') + '">' + (v > 0 ? '+' : v < 0 ? '−' : '') + br(Math.abs(v), 1) + '%</b>');
  const dmy = (s) => s.split('-').reverse().join('/');
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const mes = (s) => MES[+s.slice(5, 7) - 1] + ' de ' + s.slice(0, 4);
  const qtd = (n) => n + (n === 1 ? ' empresa' : ' empresas');
  const R = D.revisoes[0], fechada = !!D.fechada;

  const quadro = (rot, num, sub) => '<div class="cm-q"><span>' + rot + '</span><b>' + num + '</b><small>' + sub + '</small></div>';
  const link = (e) => '<a href="empresa/' + encodeURIComponent(e.t) + '.html"><b>' + esc(e.t) + '</b><small>' + esc(e.nome) + '</small></a>';
  const muda = (tipo, titulo, L, n, r) => '<section class="cm-m ' + tipo + '"><h2>' + titulo + '<span>' + n + '</span></h2>'
    + (n ? '<ul>' + L.map((e) => '<li>' + link(e) + (r ? '<span class="cm-r">' + ret(e.ret) + '</span>' : '') + '</li>').join('') + (n > L.length ? '<li class="cm-mais">' + (L.length ? '+ ' : '') + (n - L.length) + ' no plano Pro</li>' : '') + '</ul>' : '<p>Nenhuma nesta revisão</p>') + '</section>';
  const linha = (e) => '<a class="cm-l" href="empresa/' + encodeURIComponent(e.t) + '.html"><span class="cm-e"><b>' + esc(e.t) + '</b><small>' + esc(e.nome) + '</small></span>'
    + '<span class="cm-s">' + (e.nova ? '<em class="nova">Entrou</em>' : '<em>Continua</em>') + (topo[e.t] === false ? '<em class="so">Fora do topo hoje</em>' : '') + '</span>'
    + '<span class="cm-d"><i>Na carteira desde</i>' + dmy(e.desde) + '</span>'
    + '<span class="cm-r"><i>Retorno</i>' + ret(e.ret) + '</span>'
    + '<span class="cm-n"><i>Nota hoje</i>' + (notas[e.t] == null ? '—' : notas[e.t]) + '</span>'
    + '<span class="cm-p"><i>Peso</i><b>' + pc(R.peso) + '</b></span></a>';
  const ordem = R.empresas.slice().sort((a, b) => b.nova - a.nova || (notas[b.t] || 0) - (notas[a.t] || 0) || a.t.localeCompare(b.t));
  const convite = '<div class="rk-cad"><strong>🔒 Mais ' + qtd(R.n - R.empresas.length) + ' na carteira</strong><p>No Pro você vê todas, os pesos e quem entrou e saiu em cada revisão.</p>'
    + '<div><button type="button" class="rk-cta" data-avisar>Avise-me com preço de fundador</button>' + (est.logado ? '' : '<button type="button" id="cm-entrar">Já tenho conta</button>') + '</div><a href="planos.html">O que o plano Pro inclui</a></div>';
  const nomes = (L, n) => (n ? (L.map((e) => e.t).join(', ') + (n > L.length ? (L.length ? ' + ' : '') + (n - L.length) + ' no Pro' : '')) : 'nenhuma');

  alvo.innerHTML = '<h1>Carteira do mês</h1><p class="sub">' + mes(R.mes)[0].toUpperCase() + mes(R.mes).slice(1) + ', com as empresas do topo do nosso ranking.</p>'
    + '<div class="cm-qs">' + quadro('Próxima revisão', dmy(D.proxima), 'última em ' + dmy(R.data)) + quadro('Na carteira', R.n, R.n === 1 ? 'empresa' : 'empresas')
    + quadro('Peso de cada uma', R.n ? pc(R.peso) : '—', R.peso_antes == null || pc(R.peso_antes) === pc(R.peso) ? 'partes iguais' : 'antes, ' + pc(R.peso_antes)) + quadro('No CDI', pc(R.cdi), R.cdi ? 'o que sobrou' : 'tudo em ações') + '</div>'
    + '<div class="cm-ms">' + muda('entrou', 'Entraram', R.empresas.filter((e) => e.nova), R.n_entrou) + muda('saiu', 'Saíram', R.saiu, R.n_saiu, true) + '</div>'
    + '<h2 class="cm-t">Todas as empresas</h2><p class="cm-ate">Retorno desde a entrada, com dividendos, até ' + dmy(D.preco_ate) + '.</p><div class="cm-lista"><div class="cm-l cm-cab"><span>Empresa</span><span>Situação</span><span>Na carteira desde</span><span>Retorno</span><span>Nota hoje</span><span>Peso</span></div>'
    + ordem.map(linha).join('') + (fechada && R.n > R.empresas.length ? convite : '')
    + (R.cdi ? '<div class="cm-l cm-cdi"><span class="cm-e"><b>CDI</b><small>o que não coube em ações</small></span><span class="cm-p"><i>Peso</i><b>' + pc(R.cdi) + '</b></span></div>' : '') + '</div>'
    + '<section class="cm-regra"><h2>Como a carteira funciona</h2><ul><li><b>Revisão</b> no último pregão de cada mês, com os preços do fechamento.</li>'
    + '<li><b>Entra</b> quem está no topo do nosso ranking.</li><li><b>Sai</b> quem piorou. Só ter ficado mais cara que o patrimônio não tira a empresa.</li>'
    + '<li><b>Peso</b> igual para todas, no máximo ' + pc(D.teto) + ' em cada. O que sobra fica no CDI.</li></ul></section>'
    + (D.revisoes.length > 1 ? '<section class="cm-regra"><h2>Revisões anteriores</h2><ul class="cm-ant">' + D.revisoes.slice(1).map((r) => '<li><b>' + mes(r.mes) + '</b><span>' + qtd(r.n) + ', ' + pc(r.peso) + ' em cada' + (r.cdi ? ', ' + pc(r.cdi) + ' no CDI' : '') + '</span>'
      + '<span>Entraram: ' + nomes(r.empresas.filter((e) => e.nova), r.n_entrou) + '</span><span>Saíram: ' + nomes(r.saiu, r.n_saiu) + '</span></li>').join('') + '</ul></section>' : '');
  if (window.Conta && window.Conta.pintarAviso) window.Conta.pintarAviso();
  const b = alvo.querySelector('#cm-entrar'); if (b) b.onclick = () => window.Conta.abrirEntrar();
})();
