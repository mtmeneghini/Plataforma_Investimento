// Nosso ranking, pela nota. Dados em window.NOTA (dados/_nota.js); o anel e as quatro respostas (Sim, Em parte, Não) vêm de molde/nota_barra.js; os critérios ficam na aba Análise de cada empresa. Sem pontos nem cortes na tela.
(async function () {
  const N = window.NOTA, alvo = document.getElementById('ranking');
  let est = {};
  try { est = window.Conta ? await window.Conta.pronto : {}; } catch (e) { est = {}; }
  let fechado = (N.fechadas || []).length > 0;              // sem Pro, o arquivo publico so traz as abertas
  if (fechado && est.pro) {
    const m = await window.Conta.indiceValuation().catch(() => null);
    const L = m ? Object.keys(m).map((t) => m[t].nota).filter((l) => l && l.ok.length === N.criterios.length) : [];
    if (L.length) {
      N.linhas = L.sort((a, b) => b.n - a.n || (a.v.vol == null ? 999 : a.v.vol) - (b.v.vol == null ? 999 : b.v.vol) || a.t.localeCompare(b.t));
      fechado = false;
    }
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const br = (n, d) => (n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const dmy = (s) => s.split('-').reverse().join('/');
  const setores = [...new Set(N.linhas.map((l) => l.setor).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
  const f = { nota: 'todas', setor: '', pouco: false, ordem: 'nota' };
  const FX = N.faixas || {}, fx = (l) => FX[l.t] || null, C = window.Chances;
  // ordem alternativa; no empate (ou sem dado) vale a ordem da nota
  const CHAVE = { div: (l) => (fx(l) ? fx(l)[1] : -1) };
  const FILTRO = { todas: () => true, lista: (l) => l.lista };
  // as quatro respostas: no celular, a marca e o nome curto; no computador, Sim, Em parte ou Não embaixo da pergunta
  const respostas = (l) => '<span class="rk-rs">' + window.Nota.BLOCOS.map(([id, pergunta, curto]) => {
    const r = window.Nota.resposta(N.criterios, l.ok, id);
    return '<span class="rk-r ' + r + '" role="img" aria-label="' + pergunta + ' ' + window.Nota.RESP[r] + '"><i class="nt-m">' + window.Nota.MARCA[r] + '</i><span class="cel">' + curto + '</span><span class="nt-r ' + r + ' pc">' + window.Nota.RESP[r] + '</span></span>';
  }).join('') + '</span>';
  const provavel = (l) => '<span class="rk-p"><i>Dividendo provável: </i>' + (fx(l) ? '<b>' + C.faixaTxt(fx(l)) + '</b>' : '—') + '</span>';
  alvo.innerHTML = '<h1>Nosso ranking</h1><nav class="rk-vistas" aria-label="Tipo de ranking"><a href="ranking.html" aria-current="page">Melhores notas</a><a href="vencedoras.html">Vencem o Ibovespa</a>' + ((window.CONTA_CFG || {}).carteira ? '' : '<a href="carteira.html">Minha carteira</a>') + '</nav><p class="sub">Uma nota de 0 a 100 para cada empresa. No topo do ranking ficam as maiores notas que passam em tudo o que é essencial.</p>'
    + '<div class="rk-barra"><div class="rk-chips" role="group" aria-label="Filtrar o ranking"></div><button type="button" class="rk-filtrar" aria-expanded="false" aria-controls="rk-filtros">Filtrar</button>'
    + '<div class="rk-filtros" id="rk-filtros"><label>Setor<select id="rk-setor"><option value="">Todos</option>' + setores.map((s) => '<option>' + esc(s) + '</option>').join('') + '</select></label>'
    + '<label>Ordem<select id="rk-ordem"><option value="nota">Maior nota</option><option value="div">Maior dividendo provável</option></select></label>'
    + '<label class="rk-marca"><input type="checkbox" id="rk-pouco"> Mostrar pouco negociadas</label></div></div>'
    + '<p class="rk-leg"><span class="sim"><i class="nt-m">✓</i>sim</span><span class="meio"><i class="nt-m">◐</i>em parte</span><span><i class="nt-m">✕</i>não</span></p>'
    + '<div class="rk-lista"></div>'
    + '<details class="rk-hist"><summary>O que a nota mostrou desde 2014</summary><table><thead><tr><th>Nota</th><th>Ganho total em 1 ano</th><th>Ganho total em 3 anos</th></tr></thead><tbody>'
    + N.historico.map((h) => '<tr><th>' + h.faixa + '</th><td><b>' + h.g1 + '%</b><small>' + h.p1 + '% perderam</small></td><td><b>' + h.g3 + '%</b><small>' + h.p3 + '% perderam</small></td></tr>').join('')
    + '</tbody></table><p>Preços até ' + dmy(N.data) + '. Na simulação desde abril de 2014, a carteira compra no fim de cada mês as empresas do topo do ranking, no máximo 12,5% em cada, e vende as que pioraram. O que sobra fica no CDI (em média, ' + N.carteira.no_cdi + '%). Com 0,3% de custo por operação, rendeu ' + br(N.carteira.lista, 1) + '% ao ano, contra ' + br(N.carteira.cdi, 1) + '% do CDI e ' + br(N.carteira.ibov, 1) + '% do Ibovespa, com queda de até ' + N.carteira.queda + '%.</p></details>';
  const chips = alvo.querySelector('.rk-chips'), lista = alvo.querySelector('.rk-lista');
  if (fechado) alvo.querySelector('.rk-barra').hidden = true;
  const cabecalho = '<div class="rk-l rk-cab"><span></span><span>Nota</span><span>Empresa</span><span class="rk-rs">' + window.Nota.BLOCOS.map(([, pergunta]) => '<span class="rk-r">' + pergunta + '</span>').join('') + '</span><span class="rk-p">Dividendo provável</span></div>';
  const linha = (l) => '<a class="rk-l' + (l.lista ? ' na' : '') + '" href="empresa/' + encodeURIComponent(l.t) + '.html#pre"><span class="rk-pos">' + (l.pos || '—') + '</span><span class="rk-nota">' + window.Nota.anel(l.n) + '</span><span class="rk-emp"><b>' + esc(l.t) + '</b><small>' + esc(l.nome) + '</small></span>'
    + respostas(l) + provavel(l) + '</a>';
  // linha trancada: só a posição é de verdade; nome, nota e pontos são enfeite (nenhum dado dessas empresas está no arquivo público)
  const borrada = (pos) => {
    const s = (k) => (pos * 37 + k * 53) % 101 / 100;              // número fixo por posição, para o enfeite não mudar a cada visita
    return '<div class="rk-l rk-tr"><span class="rk-pos">' + pos + '</span><span class="rk-nota"><i class="rk-anel"></i></span><span class="rk-emp"><u style="width:' + Math.round(44 + 26 * s(1)) + 'px"></u>'
      + '<u class="fraco" style="width:' + Math.round(90 + 80 * s(2)) + 'px"></u></span>'
      + '<span class="rk-rs">' + window.Nota.BLOCOS.map((b, j) => '<span class="rk-r"><u style="width:' + Math.round(34 + 20 * s(3 + j)) + 'px"></u></span>').join('') + '</span>'
      + '<span class="rk-p"><u style="width:' + Math.round(60 + 26 * s(16)) + 'px"></u></span></div>';
  };
  // sem Pro: as posições até a última aberta, as abertas inteiras nos seus lugares e o convite logo depois da décima
  const janela = () => {
    const abertas = new Map(N.linhas.filter((l) => l.pos).map((l) => [l.pos, l]));
    const ate = Math.min(N.negociadas, Math.max(10, ...abertas.keys()) + 1);
    const linhas = Array.from({ length: ate }, (_, i) => (abertas.has(i + 1) ? linha(abertas.get(i + 1)) : borrada(i + 1)));
    linhas.splice(10, 0, '<div class="rk-cad"><strong>🔒 Quem mais está no topo?</strong><p>' + N.negociadas + ' empresas no nosso ranking e ' + N.na_lista + ' no topo, atualizado todo dia útil.</p>'
      + '<div><button type="button" class="rk-cta" data-avisar>Avise-me com preço de fundador</button>'
      + (est.logado ? '' : '<button type="button" id="rk-entrar">Já tenho conta</button>') + '</div><a href="planos.html">O que o plano Pro inclui</a></div>');
    return cabecalho + linhas.join('') + '<a class="rk-mais" href="planos.html">🔒 Mais ' + (N.negociadas - ate) + ' empresas no plano Pro</a>';
  };
  function desenha() {
    const base = N.linhas.filter((l) => (f.pouco || l.liq) && (!f.setor || l.setor === f.setor));
    chips.innerHTML = [['todas', 'Todas'], ['lista', 'Topo']].map(([k, r]) => '<button type="button" data-f="' + k + '" aria-pressed="' + (f.nota === k) + '">' + r + '<span>' + base.filter(FILTRO[k]).length + '</span></button>').join('');
    const L = base.filter(FILTRO[fechado ? 'lista' : f.nota]);
    if (CHAVE[f.ordem]) L.sort((a, b) => CHAVE[f.ordem](b) - CHAVE[f.ordem](a));
    lista.innerHTML = fechado ? janela()
      : cabecalho + (L.length ? L.map(linha).join('') : '<div class="rk-vazio">Nenhuma empresa com este filtro. Volte para "Todas" ou escolha outro setor.</div>');
    if (window.Conta && window.Conta.pintarAviso) window.Conta.pintarAviso();
    const b = lista.querySelector('#rk-entrar'); if (b) b.onclick = () => window.Conta.abrirEntrar();
  }
  chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { f.nota = b.dataset.f; desenha(); } });
  alvo.querySelector('.rk-filtrar').addEventListener('click', (e) => { const b = e.currentTarget, abre = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', abre); alvo.querySelector('.rk-barra').classList.toggle('aberta', abre); });
  alvo.querySelector('#rk-setor').addEventListener('change', (e) => { f.setor = e.target.value; desenha(); });
  alvo.querySelector('#rk-ordem').addEventListener('change', (e) => { f.ordem = e.target.value; desenha(); });
  alvo.querySelector('#rk-pouco').addEventListener('change', (e) => { f.pouco = e.target.checked; desenha(); });
  desenha();
})();
