// Chance de ganhar com a acao (numero grande), chance de pagar 5% ou mais e, por ultimo, o dividendo provavel (regua). Numeros de backend/exportar/chances.py.
// p = [lucro em 1 ano, lucro em 3 anos, so a cotacao subir em 1 ano, dividendo de 5% ou mais], em %; faixa = [minimo, provavel, maximo], em % da cotacao.
// A probabilidade de lucro e do grupo da nota (o que aconteceu com notas assim); a do dividendo e da propria empresa.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const br = (n, d) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (n) => br(n, 1) + '%';
  const SIM = 70, NAO = 20, PERTO = 5;
  // cor pelo que importa: acima, perto ou abaixo da media da bolsa
  const tom = (v, media) => (media == null ? 'bom' : v > media + PERTO ? 'bom' : v < media - PERTO ? 'ruim' : 'meio');
  const selo = (v) => (v >= SIM ? ['bom', 'SIM'] : v <= NAO ? ['ruim', 'NÃO'] : ['meio', 'TALVEZ']);
  const faixaTxt = (f) => (f[2] < 0.05 ? 'quase nada' : pct(f[0]) + ' a ' + pct(f[2]));
  const reais = (v) => 'R$\u00a0' + br(v, 0);

  function regua(f) {
    if (!f) return '<p class="ch-sem">Sem histórico para estimar.</p>';
    const topo = Math.max(10, f[2] * 1.12), x = (v) => (100 * v / topo).toFixed(1) + '%';
    return '<div class="ch-nums"><span>mínimo<b>' + pct(f[0]) + '</b></span><span class="pr">provável<b>' + pct(f[1]) + '</b></span><span>máximo<b>' + pct(f[2]) + '</b></span></div>'
      + '<div class="ch-regua" role="img" aria-label="' + esc('Dividendo provável de ' + pct(f[0]) + ' a ' + pct(f[2]) + ', com ' + pct(f[1]) + ' no meio') + '">'
      + '<i class="ch-fx" style="left:' + x(f[0]) + ';width:' + x(f[2] - f[0]) + '"></i><i class="ch-mk" style="left:' + x(f[1]) + '"></i><u style="left:' + x(5) + '"><em>5%</em></u></div>'
      + '<p class="ch-frase">Com R$\u00a01.000 na ação: entre <b>' + reais(10 * f[0]) + '</b> e <b>' + reais(10 * f[2]) + '</b> em 12 meses.</p>';
  }

  const como = (p, cinco) => '<p>Ganhar com a ação: o que aconteceu com quem comprou, de 2014 a 2026, ações que tinham nota parecida, inclusive as que saíram da bolsa.'
    + (p ? ' Só com a cotação, sem os dividendos, ' + p[2] + '% das compras ganharam em 1 ano.' : '')
    + ' Dividendo: o que a empresa pagou, o lucro atual da empresa e a parte que costuma distribuir; em 6 de cada 10 casos o valor pago ficou entre o mínimo e o máximo.'
    + (cinco ? ' Nos testes, a chance de pagar 5% ou mais errou, em média, 6,5 pontos.' : '') + '</p>';

  // o quadro inteiro. o: { p, faixa, bolsa, fechada, planos (link), simples (aba Análise: sem a chance de pagar 5% e sem o "Como calculamos") }
  function quadro(o) {
    const p = o.p, B = o.bolsa || [], semDado = !p && !o.fechada, vazio = '<p class="ch-sem">Sem histórico para estimar.</p>';
    // um numero grande; sem Pro, o cadeado no lugar (nenhum dado da empresa)
    const num = (v, cls, em, sob) => '<div class="ch-n">' + (em ? '<span>' + em + '</span>' : '')
      + (v == null ? '<strong class="off" role="img" aria-label="disponível no plano Pro">🔒</strong>' : '<strong class="' + cls + '">' + v + '%</strong>') + (v != null && sob ? '<small>' + sob + '</small>' : '') + '</div>';
    const ganho = (i, em) => num(p ? p[i] : null, p && tom(p[i], B[i]), em, 'média da bolsa: ' + B[i] + '%');
    const pro = '<a class="ch-pro" href="' + esc(o.planos || 'planos.html') + '">Ver no plano Pro</a>';
    const lucro = '<section class="ch-b ch-g"><h3>Chance de ganhar dinheiro com a ação <span>cotação + dividendos</span></h3>'
      + (semDado ? vazio : '<div class="ch-dois">' + ganho(0, 'em 1 ano') + ganho(1, 'em 3 anos') + '</div>' + (p ? '' : pro)) + '</section>';
    const s = p && p[3] != null ? selo(p[3]) : null;
    const cinco = '<section class="ch-b"><h3>Chance de pagar 5% ou mais <span>em dividendos</span></h3>'
      + (semDado || !o.faixa || (p && p[3] == null) ? vazio : num(p ? p[3] : null, s && s[0], 'em 12 meses', s && '<em class="ch-selo ' + s[0] + '">' + s[1] + '</em>')) + '</section>';
    return '<div class="ch-q' + (o.simples ? ' simples' : '') + '">' + lucro + (o.simples ? '' : cinco) + '<section class="ch-b ch-d"><h3>Dividendo provável <span>próximos 12 meses</span></h3>' + regua(o.faixa) + '</section>'
      + (o.simples ? '' : '<details class="ch-como"><summary>Como calculamos</summary>' + como(p, true) + '</details>') + '</div>';
  }
  window.Chances = { regua, quadro, como, selo, tom, faixaTxt, pct };

  const st = document.createElement('style');
  st.textContent = '.ch-q{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px;color:#17212F}'
    + '.ch-q.simples{grid-template-columns:minmax(0,1fr);gap:12px;align-content:start}.ch-q.simples .ch-n strong{font-size:44px}'
    + '.ch-b{background:#fff;border:1px solid #E3E8EF;border-radius:14px;padding:16px 18px;min-width:0}.ch-d{grid-column:1/-1}'
    + '.ch-b h3{margin:0 0 12px;font-size:16px;font-weight:700;line-height:1.3}.ch-b h3 span{display:block;font-size:13px;font-weight:500;color:#5C6A7C}'
    + '.ch-dois{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ch-n span{display:block;font-size:15px;font-weight:600;color:#3F4D61}'
    + '.ch-n strong{display:block;font-size:64px;font-weight:800;letter-spacing:-.05em;line-height:1.08;color:#4A5A70}.ch-n strong.bom{color:#1B7F4B}.ch-n strong.ruim{color:#A65A0A}.ch-n strong.off{font-size:40px;line-height:1.7;letter-spacing:0}'
    + '.ch-n small{display:block;margin-top:4px;font-size:13px;color:#5C6A7C}'
    + '.ch-frase{margin:10px 0 0;font-size:14px;line-height:1.5;color:#3F4D61}.ch-frase b{color:#17212F}.ch-sem{margin:0;color:#5C6A7C;font-size:14px}'
    + '.ch-selo{font-style:normal;font-size:13px;font-weight:800;border-radius:999px;padding:4px 12px;color:#fff}.ch-selo.bom{background:#1B7F4B}.ch-selo.meio{background:#5C6A7C}.ch-selo.ruim{background:#A65A0A}'
    + '.ch-regua{position:relative;height:18px;border-radius:9px;background:#EDF0F5;margin:12px 0 26px}.ch-fx{position:absolute;top:0;bottom:0;border-radius:9px;background:#8FD1AE;min-width:6px}'
    + '.ch-mk{position:absolute;top:-4px;bottom:-4px;width:6px;margin-left:-3px;border-radius:3px;background:#1B7F4B}.ch-regua u{position:absolute;top:-4px;bottom:-4px;border-left:2px dashed #5C6A7C;text-decoration:none}'
    + '.ch-regua em{position:absolute;left:0;top:100%;transform:translateX(-50%);font-style:normal;font-size:12px;color:#5C6A7C}'
    + '.ch-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));font-size:12.5px;color:#5C6A7C}.ch-nums span:nth-child(2){text-align:center}.ch-nums span:nth-child(3){text-align:right}'
    + '.ch-nums b{display:block;font-size:17px;color:#17212F}.ch-nums .pr b{font-size:22px;color:#1B7F4B;line-height:1.05}'
    + '.ch-pro{display:inline-block;margin-top:8px;font-size:14px;font-weight:700;color:#fff!important;background:#A87300;border-radius:999px;padding:9px 18px;text-decoration:none}'
    + '.ch-como{grid-column:1/-1;font-size:13px;color:#5C6A7C}.ch-como summary{cursor:pointer;padding:6px 0}.ch-como p{margin:4px 0 0;line-height:1.55;max-width:820px}'
    + '@media (max-width:759px){.ch-q{grid-template-columns:minmax(0,1fr);gap:10px}.ch-b{padding:14px}.ch-n strong{font-size:58px}}';
  document.head.appendChild(st);
})();
