/* Preco teto projetivo: a mesma conta de backend/exportar/metodos.py (funcao projetivo). Mude as duas juntas.
     LPA projetado = LPA de 12 meses x (1 + g/100); DPA projetado = LPA projetado x payout (0 a 1); teto = DPA projetado / (dy/100).
   Sem DOM e sem dependencias: a pagina Meu valuation usa agora e uma secao de criador poderia usar depois, com premissas proprias. */
(function () {
  'use strict';
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
  function projetivo(p) {            // p: {lpa, payout, g, dy, preco}. Devolve {teto, dpa_proj, lpa_proj, margem} ou null
    const lpa = num(p.lpa), po = num(p.payout), g = num(p.g), dy = num(p.dy), preco = num(p.preco);
    if (lpa == null || po == null || g == null || dy == null || dy <= 0 || lpa <= 0 || po < 0) return null;
    const lpaP = lpa * (1 + g / 100), dpaP = lpaP * Math.min(po, 1);
    if (!(lpaP > 0) || !(dpaP > 0)) return null;
    const teto = dpaP / (dy / 100);
    return { teto: teto, dpa_proj: dpaP, lpa_proj: lpaP, margem: preco > 0 ? (1 - preco / teto) * 100 : null };
  }
  window.Metodos = { projetivo: projetivo };
})();
