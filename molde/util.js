// Funcoes de apoio das telas. Nada aqui depende de empresa ou periodo.
window.Tela = window.Tela || {};
(function (T) {
  T.br = (v, d = 1) => {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    const s = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? '−' : '') + s;
  };
  T.sinal = (v, d = 1, suf = '%') => {
    if (v === null || v === undefined || !isFinite(v)) return 'n.a.';
    return (v > 0 && Number(v.toFixed(d)) !== 0 ? '+' : '') + T.br(v, d) + suf;
  };
  T.variacao = (novo, velho) => (novo == null || velho == null || velho <= 0 ? null : (novo / velho - 1) * 100);
  T.cagr = (fim, ini, n) => (fim == null || ini == null || ini <= 0 || fim <= 0 ? null : (Math.pow(fim / ini, 1 / n) - 1) * 100);
  T.mediana = (a) => {
    const b = a.slice().sort((x, y) => x - y), m = b.length >> 1;
    return !b.length ? null : b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  };
  T.media = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  // "03/12/2026" a partir de "2026-12-03"
  T.dmy = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '');
  T.ord = (iso) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000) + 719163;   // = date.toordinal() do Python
  // coluna do arquivo de dados para cada periodo: indice no vetor de cada serie
  T.colunas = (D) => {
    const c = D.periodos.colunas, i = {};
    c.forEach((x, k) => { i[x] = k; });
    return i;
  };
  // ---- medidas da tela e numeros que nao quebram
  T.estreita = () => document.documentElement.clientWidth < 760;
  // largura util do conteudo (sem o menu e as margens da pagina): os graficos sao desenhados nela, para a letra nunca encolher nem ampliar
  T.area = () => {
    const cw = document.documentElement.clientWidth, estreita = cw < 760;
    return Math.min(1800, cw - (estreita ? 0 : document.documentElement.classList.contains('cs-recolhido') ? 60 : 224)) - (estreita ? 32 : 64);
  };
  T.dentro = (w) => Math.max(240, Math.round(w - (T.estreita() ? 34 : 38)));       // espaco dentro de um quadro (margem interna e borda)
  T.colunasDe = (area, min, n) => Math.max(1, Math.min(n, Math.floor((area + 14) / (Math.min(area, min) + 14))));
  // valores em R$ milhoes: escolhe bilhoes ou milhoes pelo tamanho. grana(200333) = "R$ 200,3 bi"
  T.grana = (v) => {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    return s + 'R$ ' + (a >= 999.5 ? T.br(a / 1000, 1) + ' bi' : T.br(a, a < 10 ? 1 : 0) + ' mi');
  };
  // mesma unidade para uma serie inteira: { div, un }. curto(): so o numero, para caber em cima da barra
  T.escalaMi = (vals) => { const m = Math.max(0, ...vals.filter((v) => v != null && isFinite(v)).map(Math.abs)); return m >= 1000 ? { div: 1000, un: 'R$ bilhões' } : { div: 1, un: 'R$ milhões' }; };
  T.curto = (v) => (v == null || !isFinite(v) ? '—' : v === 0 ? '0' : T.br(v, Math.abs(v) >= 9.95 ? 0 : 1));
  // "\u00a0" (espaco que nao quebra) entre o cifrao e o numero e entre o numero e a unidade: "R$ 8.975,6 mi" nunca se parte em duas linhas
  const N1 = /R\$ (?=[−\-+]?[\d—])/g, N2 = /(\d) (?=(?:mi|mil|bi|tri|p\.p\.|a\.a\.|anos?|meses|dias|vezes|pontos|pregões)(?![\wÀ-ú]))/g, N3 = /([▲▼×≈÷]) (?=[+−\d])/g;
  T.colar = (t) => (/\d/.test(t) ? t.replace(N1, 'R$\u00a0').replace(N2, '$1\u00a0').replace(N3, '$1\u00a0') : t);
  T.saiba = (titulo, html) => '<details class="pg-saiba"><summary>' + titulo + '</summary><p>' + html + '</p></details>';
  // "2020–25": rotulo de uma janela de anos fechados
  T.faixa = (anos) => anos[0] + '–' + anos[anos.length - 1].slice(2);
})(window.Tela);
