// Politica de dividendos e historico do payout (aba Valuation). Vem de D.politica (curadoria/politica_dividendos.csv) e das series anuais.
(function (T) {
  const br = T.br, esc = T.esc, { MUT } = T.cores;
  const pct = (v) => br(v, v < 0.1 ? 3 : v < 1 ? 1 : 0) + '%';
  const TD = 'padding:8px clamp(3px,1vw,10px);border-bottom:1px solid #E6EAF0;text-align:right;white-space:nowrap', TH = TD + ';font-size:12px;font-weight:600;color:#5C6A7C;white-space:normal';
  const linha = (cel, th) => '<tr>' + cel.map((c, i) => '<' + (th ? 'th' : 'td') + ' style="' + (th ? TH : TD) + (i ? '' : ';text-align:left') + '">' + c + '</' + (th ? 'th' : 'td') + '>').join('') + '</tr>';

  T.politica = function (D) {
    const P = D.politica;
    if (!P) return null;
    const S = D.series, anos = D.periodos.anos, v = (k, i) => (S[k] && S[k].v[i] != null ? S[k].v[i] : null);
    const caixa = P.base !== 'lucro' && P.base !== 'lucro regulatório' && P.base !== 'capital do banco' && !!S.dfc_capex;
    const alem = P.regra || (P.formal === 'não' ? 'A empresa não tem política escrita além do mínimo do estatuto.'
      : P.formal === 'sim' ? 'Tem política aprovada, mas o formulário não traz meta de percentual além do mínimo.' : 'O formulário não traz meta além do mínimo.');
    const linhas = [], variou = (P.minimos || []).length > 0;
    const minimoDe = (a) => (P.minimos || []).reduce((m, x) => (x[0] <= a ? x[1] : m), P.minimo);
    const quando = (x) => x.replace(/^(\d{4})-T(\d)$/, '$2º tri de $1');
    for (let i = anos.length - 1; i >= 0; i--) {
      const lpa = v('lpa_calculado', i), dpa = v('dpa_exercicio', i), ant = v('dpa_exercicio', i - 1), po = v('payout', i);
      if (lpa == null && dpa == null) continue;
      const mud = dpa == null || ant == null ? '—' : ant === 0 && dpa === 0 ? 'igual' : ant === 0 ? 'voltou a pagar' : dpa === 0 ? 'não pagou' : Math.abs(dpa / ant - 1) < 0.02 ? 'igual' : (dpa > ant ? 'subiu ' : 'caiu ') + br(Math.abs(dpa / ant - 1) * 100, 0) + '%';
      const cel = [anos[i], lpa == null ? '—' : 'R$ ' + br(lpa, 2), dpa == null ? '—' : 'R$ ' + br(dpa, 2), lpa != null && lpa <= 0 ? 'prejuízo' : po != null ? br(po, 0) + '%' : '—', mud];
      if (caixa) {
        const fco = v('dfc_fco', i), inv = v('dfc_capex', i), n = v('acoes_circulacao', i), sobra = fco == null || inv == null ? null : fco + inv;
        cel.splice(4, 0, sobra == null || !n || dpa == null ? '—' : sobra <= 0 ? 'não sobrou caixa' : br(dpa * n / sobra * 100, 0) + '%');
      }
      if (variou) cel.splice(1, 0, pct(minimoDe(+anos[i])));
      linhas.push(linha(cel));
    }
    const cab = ['Ano', 'Lucro por ação', 'Dividendo por ação', 'Parte do lucro distribuída', 'Dividendo contra o ano anterior'];
    if (caixa) cab.splice(4, 0, 'Parte do caixa que sobrou*');
    if (variou) cab.splice(1, 0, 'Mínimo do estatuto');
    const vezes = D.proventos && D.proventos.media_pagamentos_5a;
    const bloco = (rot, txt) => '<div><div style="font-size:12px;font-weight:600;color:' + MUT + '">' + rot + '</div><div style="font-size:14.5px;line-height:1.55;margin-top:2px">' + txt + '</div></div>';
    return '<section class="pg-sec"><div class="pg-cab"><h2 class="pg-h2">Política de dividendos</h2><div class="pg-sub">O que a empresa promete distribuir e o que ela de fato distribuiu, ano a ano.</div></div>'
      + '<div class="pg-card" style="padding:18px 20px;display:grid;gap:14px">'
      + bloco('Mínimo do estatuto', 'Pelo menos <b>' + pct(P.minimo) + '</b> do lucro ajustado.')
      + bloco('Além do mínimo', esc(alem))
      + (P.ref ? bloco('Para comparar com o payout', esc(P.ref.replace('Pela política: ', '').replace(/^./, (c) => c.toUpperCase()))) : '')
      + bloco('Sobre o que a regra é calculada', esc(P.base.charAt(0).toUpperCase() + P.base.slice(1)) + '.')
      + (vezes ? bloco('Frequência', 'Nos últimos 5 anos pagou, em média, ' + br(vezes, 1) + ' vez(es) por ano.') : '')
      + ((P.periodos || []).length ? bloco('Como a regra mudou', P.periodos.slice().reverse().map((p) => '<div style="padding:6px 0;border-bottom:1px solid #E6EAF0"><b>'
        + (p[1] === '' ? 'Desde ' + quando(p[0]) : p[0] === p[1] ? quando(p[0]) : 'De ' + quando(p[0]) + ' a ' + quando(p[1])) + '</b>: ' + esc(p[2])
        + ' <span style="font-size:12px;color:' + MUT + '">(' + esc(p[3]) + ')</span></div>').join('')) : '')
      + '<div style="font-size:12px;color:' + MUT + '">Fonte: ' + esc(P.fonte) + '.</div></div>'
      + '<div class="pg-card" style="padding:8px clamp(4px,1.5vw,10px);overflow-x:auto;margin-top:14px"><table style="width:100%;border-collapse:collapse;font-size:clamp(11.5px,3.1vw,13.5px);font-variant-numeric:tabular-nums">' + linha(cab, true) + linhas.join('') + '</table></div>'
      + '<div style="font-size:12px;color:' + MUT + ';margin-top:8px">O dividendo é o do lucro daquele ano, mesmo que pago depois. O mínimo da lei usa o lucro ajustado, que pode ser diferente do lucro da tabela.'
      + (caixa ? ' *Caixa que sobrou = caixa da operação menos o investimento em imobilizado e intangível; a regra da empresa pode usar uma conta um pouco diferente.' : '') + '</div></section>';
  };
})(window.Tela);
