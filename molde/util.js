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
  // "2020–25": rotulo de uma janela de anos fechados
  T.faixa = (anos) => anos[0] + '–' + anos[anos.length - 1].slice(2);
})(window.Tela);
