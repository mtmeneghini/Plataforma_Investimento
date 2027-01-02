
class Component extends DCLogic {
  state = { tri: false, todos: false, hov: null, aba: 'sum', ajuste: false, balDet: false, polDiv: false, insDet: false, cper: '1a', chov: null, lchov: null, rcen: 1, rjan: 5, rhov: null, rdes: TELA.TX.rdesIni, ijan: 1, iver: false, vp: this.guardado().vp, vm: this.guardado().vm, vhov: null, vaba: 'pl', vjan: 5, vt: false, med: 'ev_ebit', q: {}, ev: null };
  limpas(vp) {
    const ok = {};
    // uma premissa por empresa. Chaves antigas "_r" sao aproveitadas quando nao havia escolha na principal.
    for (const c of ['roeP', 'roeB', 'roeO', 'plP', 'plB', 'plO', 'po', 'k', 'y']) {
      for (const origem of [c, c + '_r']) {
        if (ok[c] === undefined && vp && typeof vp[origem] === 'number' && isFinite(vp[origem])) ok[c] = vp[origem];
      }
    }
    return ok;
  }
  // Textos do quadro "Quanto vale" quando a empresa nao tem valuation
  semValor() {
    return {
      sv_tit: 'Valor intrínseco indisponível',
      sv_txt_res: 'Sem histórico de proventos registrado para esta empresa: o modelo precisa dele para estimar o payout. Campo vazio é melhor que número errado.',
      sv_txt_val: 'O modelo precisa de ROE e P/L dos últimos exercícios e do patrimônio por ação. Faltam dados para esta empresa.',
      sv_cta: false, sv_btn_txt: '', sv_btn: () => {},
    };
  }

  aposCarregar() {
    const g = this.guardado();
    this.aviso = ''; this.gravado = undefined;
    this.setState((st) => ({ vp: g.vp, vm: Object.assign({}, st.vm, { trava: g.vm.trava !== false }) }));
  }
  // Premissas do usuario, em ordem de prioridade: 1) o que ele mudou neste navegador; 2) o arquivo curadoria/premissas_usuario.json
  // (que o gerador do arquivo de dados traz em valuation.premissas.usuario); 3) os padroes (premissas_tela.csv).
  get dono() { return window.EH_DONO === true; }
  get verPremissas() { const P = window.DADOS.valuation.premissas; return this.dono || !!(P && !P.bloqueado); }   // a aba Valuation so existe com as premissas na pagina: conta do dono (ou o rascunho local, que nao vai ao ar)
  base() {
    const u = TELA.USU;
    if (this.dono) return { vp: {}, vm: {}, em: null, origem: 'padrao' };   // o dono parte dos padroes calculados: o que ele muda sobrescreve cada um deles (e "Restaurar padroes" apaga as sobrescritas)
    if (u && u.v === 1) return { vp: this.limpas(u.vp), vm: u.trava === false ? { trava: false } : {}, em: u.em, origem: 'arquivo' };
    return { vp: {}, vm: {}, em: null, origem: 'padrao' };
  }
  guardado() {
    if (!this.dono) return this.base();                // os demais so veem o padrao do site (o do dono); nada do navegador vale
    try {
      const g = JSON.parse(localStorage.getItem(('pi.premissas.' + TELA.ticker)) || 'null');
      if (g && g.v === 1) return { vp: this.limpas(g.vp), vm: g.trava === false ? { trava: false } : {}, em: g.em, origem: 'navegador' };
    } catch (e) {}
    return this.base();
  }
  guardar(vp, vm) {
    if (!this.dono) return;
    const limpo = this.limpas(vp), trava = (vm || {}).trava !== false, assinatura = JSON.stringify([limpo, trava]);
    if (this.gravado === undefined) { this.gravado = assinatura; const g0 = this.guardado(); this.gravadoEm = g0.em; if (g0.origem === 'navegador') this.pendente = { v: 1, vp: limpo, trava, em: g0.em }; return; }   // ao abrir com premissas suas: manda ao banco tambem o valor e o teto delas
    if (assinatura === this.gravado) return;
    this.gravado = assinatura;
    const b = this.base();
    try {
      if (assinatura === JSON.stringify([b.vp, b.vm.trava !== false])) { localStorage.removeItem(('pi.premissas.' + TELA.ticker)); this.gravadoEm = null; this.pendente = null; if (window.Conta) { window.Conta.removerSalvo(TELA.ticker); this.padraoAgenda({ remover: true }); } }   // igual aos padroes calculados: o dono apagou as sobrescritas
      else { this.gravadoEm = new Date().toISOString(); localStorage.setItem(('pi.premissas.' + TELA.ticker), JSON.stringify({ v: 1, vp: limpo, trava, em: this.gravadoEm })); this.pendente = { v: 1, vp: limpo, trava, em: this.gravadoEm }; this.padraoAgenda({ v: 1, vp: limpo, trava, em: this.gravadoEm }); }   // vai ao banco: valuations_salvos (com os numeros, quando o modelo calcular) e valuation_padrao (o padrao do site)
      this.semGravar = false;
    } catch (e) { this.semGravar = true; }
  }
  // O dono grava no banco (valuation_padrao) a cada mudanca, com uma pequena espera para nao enviar a cada passo do controle; "Restaurar padroes" apaga a linha.
  padraoAgenda(x) {
    clearTimeout(this.padraoTimer);
    this.padraoTimer = setTimeout(() => {
      const C = window.Conta; if (!C) return;
      (x.remover ? C.removerPadrao(TELA.ticker) : C.salvarPadrao(TELA.ticker, x)).then(() => { this.padraoErro = ''; }, (e) => {
        this.padraoErro = 'Não consegui gravar no banco (' + (e && e.message ? e.message : 'sem rede') + '): a mudança ficou só neste navegador.';
        this.setState((st) => ({ premVez: (st.premVez || 0) + 1 }));
      });
    }, 700);
  }
  textoSalvo(vp, vm) {
    if (!this.dono) {
      const u = TELA.USU, n = u && u.v === 1 ? Object.keys(this.limpas(u.vp)).length + (u.trava === false ? 1 : 0) : 0;
      return n ? 'Premissas definidas pela plataforma para esta empresa (' + n + (n > 1 ? ' ajustes' : ' ajuste') + ' sobre o cálculo automático). Você escolhe o cenário; as premissas só o autor do site altera.' : 'Premissas calculadas pela plataforma a partir do histórico da empresa. Você escolhe o cenário; as premissas só o autor do site altera.';
    }
    if (this.padraoErro) return this.padraoErro;
    const n = Object.keys(this.limpas(vp)).length + ((vm || {}).trava === false ? 1 : 0), b = this.base();
    if (this.aviso) return this.aviso;
    if (this.semGravar) return 'Este navegador não deixou salvar as premissas.';
    const dia = (iso) => { const q = iso ? new Date(iso) : null; return q ? q.toLocaleDateString('pt-BR') + ' às ' + q.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null; };
    const escolhas = n + (n > 1 ? ' escolhas suas' : ' escolha sua');
    if (this.guardado().origem === 'navegador') {
      const q = dia(this.gravadoEm);
      return '✓ Seu padrão para esta empresa: ' + escolhas + (q ? ' · última mudança em ' + q : '') + ' · só você vê; “Restaurar padrões” volta ao cálculo automático';
    }
    if (b.origem === 'arquivo') return 'Em uso: premissas do arquivo curadoria/premissas_usuario.json (' + escolhas + (dia(b.em) ? ', salvas em ' + dia(b.em) : '') + '). O que mudar fica salvo neste navegador; “Restaurar padrões” volta a elas.';
    return 'Você está nos padrões calculados. O que você mudar fica como padrão desta empresa na sua conta; só você vê.';
  }
  // Aba Valuation: modelo ROE x patrimonio (tela_modelo.js). Premissas por empresa ficam em s.vp; as que o usuario nao mexeu vem dos padroes.
  valuation(s) {
    const D = TELA.D, W = window.DADOS, TT = window.Tela;
    const f = (v, d) => v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const rs = (v) => v == null || !isFinite(v) ? '—' : 'R$ ' + f(v, 2);
    const pc = (v, d) => v == null || !isFinite(v) ? '—' : f(v, d == null ? 1 : d) + '%';
    const NOMES = ['Pessimista', 'Base', 'Otimista'], CORES = ['#C8721F', '#2670B8', '#14806A'], CINZA = '#8A94A3';
    const out = {};
    const PD = TT.modeloPadrao(W, D), u = s.vp || {};
    const trava = (s.vm || {}).trava !== false;
    out.vReset = () => { const b = this.base(); this.aviso = ''; this.setState({ vp: b.vp, vm: b.vm }); };
    this.guardar(s.vp, s.vm);
    out.vSalvo = this.textoSalvo(s.vp, s.vm);
    out.dono = this.dono; out.naodono = !this.dono;     // so o dono ve os controles de edicao; os demais veem os valores
    out.vTitPrem = this.dono ? 'Suas premissas' : 'Premissas do modelo';
    out.vSubPrem = this.dono ? 'mexa nos controles: o valor, a margem e o gráfico mudam na hora; o que você definir vira o padrão da sua conta' : 'os números que o modelo usa nesta empresa, definidos pela plataforma';
    out.ajustarTxt = this.dono ? 'Ajustar premissas →' : 'Ver premissas →';

    const pega = (chave, padrao) => (u[chave] == null ? padrao : u[chave]);
    const P = { roe: [0, 1, 2].map((i) => pega(['roeP', 'roeB', 'roeO'][i], PD.roe ? PD.roe[i] : null)), pl: [0, 1, 2].map((i) => pega(['plP', 'plB', 'plO'][i], PD.pl ? PD.pl[i] : null)),
      po: pega('po', PD.po), k: pega('k', PD.k), y: pega('y', PD.y), N: PD.N };
    const pronto = !!(PD.roe && PD.pl && PD.po != null && PD.V0 > 0 && PD.L0 != null);
    out.vm_ok = pronto; out.vm_sem = !pronto;
    if (!pronto) {
      this.ultimo = { cen: null };
      out.vAvisos = [{ t: 'Sem dados suficientes para o modelo: faltam ROE, P/L ou patrimônio por ação.' }].concat(PD.aviso.map((t) => ({ t })));
      out.vTemAviso = true;
      return out;
    }

    const M = TT.modelo({ roe: P.roe, pl: P.pl, po: P.po, k: P.k, N: P.N, V0: PD.V0, L0: PD.L0, R0: PD.R0 });
    const base = M[1], teto = base.prov1 > 0 && P.y > 0 ? base.prov1 / (P.y / 100) : null;
    const maximo = base.valor == null ? null : trava && teto != null ? Math.min(base.valor, teto) : base.valor;
    const limite = base.valor == null || maximo == null ? '' : !trava ? 'só o retorno: renda não exigida' : teto != null && teto < base.valor ? 'quem limita é a renda (preço teto)' : 'quem limita é o retorno';
    // estimativa pouco confiavel: crescimento ou valor em escala que o proprio historico da empresa nao sustenta
    const gB = base.g, razao = base.valor != null && D.preco > 0 ? base.valor / D.preco : null;
    const motivos = [];
    if (gB != null && gB > 35) motivos.push('o lucro por ação cresceria ' + f(gB, 0) + '% ao ano no cenário base');
    if (razao != null && razao > 4) motivos.push('o valor seria ' + f(razao, 1) + ' vezes a cotação');
    if (base.valor == null) motivos.push('o cenário base não tem valor positivo');
    const pouco = motivos.length ? 'Estimativa pouco confiável: ' + motivos.join(' e ') + '. Revise o ROE e o P/L em “Ajustar premissas” antes de usar este valor.' : '';
    out.vPouco = pouco; out.vTemPouco = !!pouco;
    this.ultimo = { pouco, cen: M.map((m) => m.valor), L0: PD.L0, V0: PD.V0, roe: P.roe, pl: P.pl, po: P.po, k: P.k, N: P.N, prov1: M.map((m) => m.prov1), g: M.map((m) => m.g), maximo, limite, y: P.y, trava, teto: M.map((m) => (m.prov1 > 0 && P.y > 0 ? m.prov1 / (P.y / 100) : null)) };
    if (this.pendente && window.Conta) {     // premissas mudadas: guarda no banco com o valor e o preco teto que elas geram (cenario base), para a watchlist mostrar o MEU valuation
      const g = this.pendente; this.pendente = null;
      window.Conta.salvarPremissas(TELA.ticker, g, { valor_int: !pouco && base.valor > 0 ? Math.round(base.valor * 100) / 100 : null, preco_teto: teto > 0 ? Math.round(teto * 100) / 100 : null, preco_ref: D.preco > 0 ? D.preco : null, data_ref: (W.mercado && W.mercado.data) || null });
    }

    // ---------- como chegamos nesse valor (cenario escolhido no Resumo/Valuation)
    const cen = s.rcen == null ? 1 : s.rcen, c = M[cen], N = P.N, tot = (c.pvPreco || 0) + (c.pvDiv || 0);
    out.vf = {
      cen: NOMES[cen], cor: CORES[cen], tem: c.valor != null,
      lpa0: rs(PD.L0), vpa0: rs(PD.V0), roe0: pc(PD.R0), pl0: f(D.preco / PD.L0, 1) + 'x',
      lpa5: rs(c.L[N]), vpa5: rs(c.PL[N]), g: pc(c.g), roe: pc(P.roe[cen]),
      plx: f(P.pl[cen], 1) + 'x', preco5: rs(c.preco5),
      divs: rs(c.divs), po: pc(P.po, 0), valor: rs(c.valor), k: pc(P.k), N,
      pvPreco: rs(c.pvPreco), pvDiv: rs(c.pvDiv),
      wp: tot > 0 ? (100 * c.pvPreco / tot).toFixed(1) + '%' : '0%', wd: tot > 0 ? (100 * c.pvDiv / tot).toFixed(1) + '%' : '0%',
      pp: tot > 0 ? f(100 * c.pvPreco / tot, 0) + '%' : '', pd: tot > 0 ? f(100 * c.pvDiv / tot, 0) + '%' : '',
      cenarios: [0, 1, 2].map((i) => ({ t: NOMES[i], on: cen === i, go: () => this.setState({ rcen: i }), bg: cen === i ? '#FFFFFF' : 'transparent', fg: cen === i ? '#17212F' : '#5C6A7C', sombra: cen === i ? '0 1px 3px rgba(23,33,47,.15)' : 'none' })),
    };

    // ---------- premissas editaveis
    const grava = (obj) => this.setState((st) => { const vp = Object.assign({}, st.vp); for (const [ch, v] of Object.entries(obj)) { if (v == null) delete vp[ch]; else vp[ch] = v; } return { vp }; });
    const mudou = (chaves, padroes) => chaves.some((ch, i) => u[ch] != null && Math.abs(u[ch] - padroes[i]) > 1e-9);
    const linha = (chave, nome, cor, val, def, lim, passo, fmt) => {
      const aplica = (v) => { if (!isFinite(v)) return; const x = Math.round(Math.max(lim[0], Math.min(lim[1], v)) / passo) * passo; grava({ [chave]: Math.abs(x - def) < 1e-9 ? null : Math.round(x * 100) / 100 }); };
      const dec = passo >= 1 ? 0 : 1, suf = fmt(val).slice(-1);
      const digita = (ev) => { let x = parseFloat(String(ev.target.value).replace(/[^0-9,.\-]/g, '').replace(',', '.')); if (isFinite(x)) aplica(x); const fim = isFinite(x) ? Math.max(lim[0], Math.min(lim[1], Math.round(x / passo) * passo)) : val; ev.target.value = f(Math.round(fim * 100) / 100, dec); };
      return { nome, cor, txt: fmt(val), edit: f(val, dec), suf, digita, sel: (ev) => ev.target.select(), val: String(val), min: String(lim[0]), max: String(lim[1]), step: String(passo), def: fmt(def), alterado: Math.abs(val - def) > 1e-9,
        set: (ev) => aplica(parseFloat(ev.target.value)), menos: () => aplica(val - passo), mais: () => aplica(val + passo) };
    };
    // historia (barras) com as linhas dos cenarios por cima
    const tira = (vals0, linhasRef, fmt, cap) => {   // cap: teto de exibicao (anos fora da curva nao esmagam a escala; o valor real fica no rotulo e na dica)
      const vals = cap == null ? vals0 : vals0.map((v) => (v == null ? null : Math.min(v, cap)));
      const rot = PD.anos, nums = vals.filter((v) => v != null).concat(linhasRef.map((l) => l.v));
      const lo = Math.min(0, ...nums), hi = Math.max(...nums, 1e-9) * 1.1, y = (v) => (hi - v) / (hi - lo) * 100, z = y(0);
      const cen = linhasRef.filter((l) => !l.ref), bl = cen.length === 1 ? cen[0] : cen.find((l) => l.nome === 'Base');
      const acima = (v) => bl != null && v >= bl.v;
      const un = fmt(0).slice(-1), semUn = (s) => s.replace(/[%x]$/, '');
      return {
        un: un === '%' || un === 'x' ? '(' + un + ')' : '',
        zero: z.toFixed(2) + '%',
        barras: vals.map((v, i) => ({ r: rot[i].slice(2), t: v == null ? '' : fmt(vals0[i]), lab: v != null ? semUn(fmt(vals0[i])) : '', acima: v != null && acima(v), tit: rot[i] + ': ' + (v == null ? 'sem dado' : fmt(vals0[i])), top: (v == null ? z : y(Math.max(v, 0))).toFixed(2) + '%',
          h: v == null ? '0%' : Math.abs(y(v) - z).toFixed(2) + '%', rt: 'calc(' + (v == null ? z : y(Math.max(v, 0))).toFixed(2) + '% - 14px)', cor: v != null && acima(v) ? '#8FA6C6' : '#D6DCE6' })),
        linhas: linhasRef.map((l) => ({ top: y(l.v).toFixed(2) + '%', cor: l.cor, tit: l.nome + ': ' + fmt(l.v), tracejado: l.ref ? 'dotted' : 'dashed' })),
        // barras dos cenarios (valor do ano N), ao lado do passado, na mesma escala
        tem_base: !!bl, baseTop: bl ? y(bl.v).toFixed(2) + '%' : '0%', baseCor: bl ? bl.cor : '#2670B8', baseTxt: bl && bl.nome === 'Base' ? 'Cenário base' : 'Projeção',
        proj: cen.slice().sort((a, b) => (b.nome === 'Base') - (a.nome === 'Base')).map((l, _, a) => ({ nome: a.length === 1 ? 'Projeção' : l.nome, ab: a.length === 1 ? 'Proj.' : l.nome.slice(0, 4) + (l.nome.length > 4 ? '.' : ''), cor: l.cor, t: semUn(fmt(l.v)), tit: l.nome + ': ' + fmt(l.v),
          top: y(Math.max(l.v, 0)).toFixed(2) + '%', h: Math.abs(y(l.v) - z).toFixed(2) + '%', rt: 'calc(' + y(Math.max(l.v, 0)).toFixed(2) + '% - 20px)' })),
        ref: (() => { const r = linhasRef.find((l) => l.ref); return r ? { top: y(r.v).toFixed(2) + '%', txt: r.nome + ' ' + fmt(r.v) } : { top: '0%', txt: '' }; })(),
      };
    };
    const mx = (a) => Math.max(...a.filter((v) => v != null), 0);
    const fp = (v) => pc(v, 1), fx = (v) => f(v, 1) + 'x';
    const cartoes = [];
    {
      const lim = [Math.min(0, Math.floor(Math.min(...P.roe, ...PD.roe) / 5) * 5), Math.max(40, Math.ceil(Math.max(mx(PD.roeH), ...P.roe) * 1.4 / 5) * 5)];
      const L = [0, 1, 2].map((i) => linha(['roeP', 'roeB', 'roeO'][i], NOMES[i], CORES[i], P.roe[i], PD.roe[i], lim, 0.5, fp));
      cartoes.push({ id: 'roe', titulo: 'Quanto o negócio rende', pergunta: 'ROE: lucro de um ano ÷ patrimônio dos acionistas. É o que a empresa ganha sobre o dinheiro que fica nela.',
        nota: 'Padrão: ' + PD.roe.map((x) => f(x, 1) + '%').join(' · ') + ' (25%, último ano e 75% dos últimos 5 anos). O ROE de hoje (' + pc(PD.R0) + ') caminha em linha reta até esse valor no ano 5.', hist: 'ROE de cada ano',
        controles: L, ...tira(PD.roeH, L.map((l, i) => ({ v: P.roe[i], cor: CORES[i], nome: NOMES[i] })), fp),
        alterado: mudou(['roeP', 'roeB', 'roeO'], PD.roe), reset: () => grava({ roeP: null, roeB: null, roeO: null }) });
    }
    {
      const lim = [1, Math.max(25, Math.ceil(Math.max(mx(PD.plH), ...P.pl) * 1.5 / 5) * 5)];
      const L = [0, 1, 2].map((i) => linha(['plP', 'plB', 'plO'][i], NOMES[i], CORES[i], P.pl[i], PD.pl[i], lim, 0.1, fx));
      cartoes.push({ id: 'pl', titulo: 'Quanto o mercado vai pagar pelo lucro', pergunta: 'P/L daqui a 5 anos: quantas vezes o lucro anual o mercado paga pela ação. Se subir, a cotação valoriza sem o lucro mudar.',
        nota: 'Hoje: ' + fx(D.preco / PD.L0) + '. Padrão: ' + PD.pl.map((x) => f(x, 1) + 'x').join(' · ') + ' (25%, último ano e 75% dos fins de ano, últimos 5 anos).', hist: 'P/L no fim de cada ano',
        controles: L, ...tira(PD.plH.map((v) => (v != null && v > 0 ? v : null)), L.map((l, i) => ({ v: P.pl[i], cor: CORES[i], nome: NOMES[i] })).concat([{ v: D.preco / PD.L0, cor: CINZA, nome: 'Hoje', ref: true }]), fx, Math.max(10, Math.ceil(4 * Math.max(...P.pl, D.preco / PD.L0)))),
        alterado: mudou(['plP', 'plB', 'plO'], PD.pl), reset: () => grava({ plP: null, plB: null, plO: null }) });
    }
    {
      const L = [linha('po', 'Todos os cenários', '#5C6A7C', P.po, PD.po, [0, 100], 1, (v) => pc(v, 0))];
      cartoes.push({ id: 'po', titulo: 'Quanto do lucro vira dividendo', pergunta: 'Payout: parte do lucro paga aos acionistas. O resto fica na empresa e faz o patrimônio (e o lucro futuro) crescer.',
        nota: 'Padrão: ' + PD.po + '% (o do último exercício, no máximo 100%). Vale igual nos três cenários.', hist: 'Payout de cada ano',
        controles: L, ...tira(PD.poH.map((v) => (v == null ? null : Math.min(v, 100))), [{ v: P.po, cor: '#5C6A7C', nome: 'Payout' }], (v) => pc(v, 0)),
        alterado: mudou(['po'], [PD.po]), reset: () => grava({ po: null }) });
    }
    {
      const L = [linha('k', 'Retorno exigido', '#17212F', P.k, PD.k, [6, 30], 0.5, fp)];
      cartoes.push({ id: 'k', titulo: 'Retorno que você exige', pergunta: 'Quanto por ano você quer ganhar para aceitar o risco. Quanto maior, menos você paga hoje.',
        nota: 'Padrão: ' + f(PD.k, 1) + '% (juro real das NTN-B + inflação + prêmio de risco, beta 1,0).', hist: '', controles: L, barras: [], linhas: [], zero: '0%',
        alterado: mudou(['k'], [PD.k]), reset: () => grava({ k: null }) });
    }
    {
      const L = [linha('y', 'Dividend yield mínimo', '#17212F', P.y, PD.y, [1, 20], 0.5, fp)];
      const yp = base.prov1 > 0 ? base.prov1 / D.preco * 100 : null;
      cartoes.push({ id: 'y', titulo: 'Renda mínima (opcional)', pergunta: 'Dividend yield mínimo no próximo ano. Ligado, o preço máximo de compra nunca passa de: provento do ano ÷ esse yield.',
        nota: 'Cenário base: yield projetado de ' + pc(yp) + ' sobre a cotação. Preço teto pela renda = provento do 1º ano (' + rs(base.prov1) + ') ÷ ' + pc(P.y) + (teto != null ? ' = ' + rs(teto) : '') + '. ' + (trava ? 'Ligado: o preço máximo de compra é o menor entre o valor intrínseco (' + rs(base.valor) + ') e esse teto: ' + rs(maximo) + (limite ? ', porque ' + limite.replace('quem limita é', 'quem limita é').replace('quem limita é a renda (preço teto)','a renda é quem limita') .replace('quem limita é o retorno','o retorno é quem limita') : '') + '.' : 'Desligado: o preço máximo de compra é o próprio valor intrínseco (' + rs(base.valor) + ').'), hist: '', controles: L, barras: [], linhas: [], zero: '0%',
        trava: { on: trava, go: () => this.setState((st) => ({ vm: Object.assign({}, st.vm, { trava: !trava }) })), txt: trava ? 'Exigindo renda mínima' : 'Renda mínima desligada', bg: trava ? '#2670B8' : '#FFFFFF', fg: trava ? '#FFFFFF' : '#5C6A7C' },
        alterado: mudou(['y'], [PD.y]), reset: () => grava({ y: null }) });
    }
    {   // linguagem simples: titulo em pergunta e uma frase com os numeros do cenario base
      const n1 = (v) => f(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1), ult = PD.anos[PD.anos.length - 1];
      const ultimo = (a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };
      const rU = ultimo(PD.roeH);
      const TX2 = {
        roe: ['Quanto a empresa rende (ROE)', 'Para cada R$ 100 que os sócios têm na empresa, ela gera R$ ' + n1(P.roe[1]) + ' de lucro por ano no cenário base' + (rU != null ? '. Em ' + ult + ' foram R$ ' + n1(rU) + '.' : '.')],
        pl: ['Quanto o mercado paga pelo lucro (P/L)', 'Daqui a ' + N + ' anos, no cenário base, o mercado pagaria R$ ' + n1(P.pl[1]) + ' por cada R$ 1 de lucro por ação. Hoje paga R$ ' + n1(D.preco / PD.L0) + '.'],
        po: ['Quanto do lucro vira dividendo', 'De cada R$ 100 de lucro, R$ ' + n1(P.po) + ' são pagos aos acionistas e o resto fica na empresa para ela crescer.' + (window.DADOS.politica && window.DADOS.politica.ref ? ' ' + window.DADOS.politica.ref : '')],
        k: ['Retorno que você exige', 'Você quer ganhar ' + f(P.k, 1) + '% ao ano. Quanto maior a exigência, menos você aceita pagar hoje.'],
        y: ['Renda mínima (opcional)', trava ? 'Exigindo ao menos ' + f(P.y, 1) + '% ao ano em dividendos: o preço máximo de compra é ' + rs(maximo) + '.' : 'Desligada: o preço máximo de compra é o próprio valor intrínseco, ' + rs(base.valor) + '.'],
      };
      cartoes.forEach((c) => { const t = TX2[c.id]; if (t) { c.titulo = t[0]; c.frase = t[1]; } c.projTit = 'Em ' + N + ' anos'; });
    }
    out.vc = cartoes.map((x) => Object.assign({ tem_hist: x.barras.length > 0, sem_hist: x.barras.length === 0, tem_ref: !!(x.ref && x.ref.txt), proj: x.proj || [], ref: x.ref || { top: '0%', txt: '' }, tem_trava: !!x.trava, trava: x.trava || { txt: '', go: () => {}, bg: '#fff', fg: '#000' } }, x, { alterado: this.dono && x.alterado }));
    out.vmaxTxt = rs(maximo);

    // ---------- lucro por acao: realizado e projetado
    {
      const S = W.series, col = TT.colunas(W), id = 'lpa_calculado';
      const hAnos = PD.anos, hVals = hAnos.map((a) => { const v = S[id].v[col[a]]; return v == null || !isFinite(v) ? null : v; });
      const nh = hAnos.length, nc = nh + 1 + N;                             // anos + 12 meses + N projetados
      const X = (i) => (i + 0.5) / nc;
      const todos = hVals.concat([PD.L0]).concat(...M.map((m) => m.L.slice(1))).filter((v) => v != null);
      const lo = Math.min(0, ...todos), hi = Math.max(...todos) * 1.1, Y = (v) => (hi - v) / (hi - lo) * 100;
      const passoG = (() => { const cru = (hi - lo) / 5, e = Math.pow(10, Math.floor(Math.log10(cru))); for (const m of [1, 2, 2.5, 5, 10]) if (m * e >= cru) return m * e; return 10 * e; })();
      const grade = []; for (let v = Math.ceil(lo / passoG - 1e-9) * passoG; v <= hi + 1e-9; v += passoG) grade.push({ t: Y(v).toFixed(2) + '%', r: 'R$ ' + f(Math.abs(v) < passoG / 1000 ? 0 : v, passoG < 1 ? 2 : passoG < 10 ? 1 : 0) });
      const pts = hVals.map((v, i) => (v == null ? null : [X(i) * 1000, Y(v) * 3])).concat([[X(nh) * 1000, Y(PD.L0) * 3]]);
      const dotsR = pts.map((p, i) => (p ? { l: (p[0] / 10).toFixed(2) + '%', t: (p[1] / 3).toFixed(2) + '%', tit: (i < nh ? hAnos[i] : '12 meses') + ': ' + rs(i < nh ? hVals[i] : PD.L0) } : null)).filter((x) => x);
      const caminho = (arr) => { let d = '', run = []; for (const q of arr.concat([null])) { if (q) run.push(q); else { d += TT.suave(run); run = []; } } return d; };
      const proj = M.map((m, ci) => {
        const pp = [[X(nh) * 1000, Y(PD.L0) * 3]].concat(m.L.slice(1).map((v, t) => [X(nh + 1 + t) * 1000, Y(v) * 3]));
        return { d: TT.suave(pp), cor: CORES[ci], nome: NOMES[ci], dots: m.L.slice(1).map((v, t) => ({ l: (X(nh + 1 + t) * 100).toFixed(2) + '%', t: Y(v).toFixed(2) + '%', tit: NOMES[ci] + ', daqui a ' + (t + 1) + (t ? ' anos: ' : ' ano: ') + rs(v), cor: CORES[ci] })), fim: Y(m.L[N]), v: m.L[N] };
      });
      const ord = proj.map((p, i) => ({ i, y: p.fim })).sort((a, b) => a.y - b.y);
      for (let volta = 0; volta < 30; volta++) for (let i = 1; i < ord.length; i++) { const falta = 8 - (ord[i].y - ord[i - 1].y); if (falta > 0.01) { ord[i - 1].y -= falta / 2; ord[i].y += falta / 2; } }
      const rotulos = ord.map((o) => ({ t: Math.max(2, Math.min(98, o.y)).toFixed(2) + '%', txt: NOMES[o.i] + ' ' + rs(proj[o.i].v), cor: CORES[o.i] }));
      out.vl = { grade, zero: lo < 0 ? Y(0).toFixed(2) + '%' : null, linhaR: caminho(pts), linhasC: proj.map((p, i) => ({ d: p.d, cor: p.cor, off: i * 4 })), dotsR, dotsC: [].concat(...proj.map((p) => p.dots)), rotulos,
        leg: [{ cor: '#17212F', n: 'Realizado em 12 meses', v: rs(PD.L0) }].concat(proj.map((p) => ({ cor: p.cor, n: p.nome + ', daqui a ' + N + ' anos', v: rs(p.v) })).reverse()),
        x: hAnos.map((a, i) => ({ l: (X(i) * 100).toFixed(2) + '%', t: a.slice(2), forte: false })).concat([{ l: (X(nh) * 100).toFixed(2) + '%', t: '12m', forte: true }]).concat(Array.from({ length: N }, (_, t) => ({ l: (X(nh + 1 + t) * 100).toFixed(2) + '%', t: TT.estreita() && t !== 2 && t !== N - 1 ? '' : '+' + (t + 1), forte: false }))),        // celular: so +3 e +5, para nao encostar nos 10 anos
        faixa: 'left:' + ((nh + 0.5) / nc * 100).toFixed(2) + '%;right:0' };
    }

    // ---------- avisos
    const av = PD.aviso.slice(); if (pouco) av.unshift(pouco);
    M.forEach((m, i) => { if (m.g != null && m.g > 25) av.push('Cenário ' + NOMES[i].toLowerCase() + ': o lucro por ação cresce ' + f(m.g, 0) + '% ao ano nos 5 anos. É muito alto: revise o ROE.'); });
    M.forEach((m, i) => { if (m.valor == null) av.push('Cenário ' + NOMES[i].toLowerCase() + ' sem valor: com essas premissas o resultado não é positivo.'); });
    if (P.po >= 100) av.push('Com payout de 100% a empresa não retém lucro e o patrimônio não cresce: o lucro projetado fica estável.');
    out.vAvisos = av.map((t) => ({ t })); out.vTemAviso = av.length > 0;
    out.vNotaModelo = 'Modelo: lucro do ano = ROE × patrimônio médio por ação do ano (o ROE parte do ROE dos 12 meses e vai em linha reta até o ROE do cenário no ano ' + N + '); patrimônio = patrimônio anterior + lucro retido; dividendo = payout × lucro; preço em ' + N + ' anos = P/L de saída × lucro do ano ' + N + '. Valor hoje = dividendos + preço futuro, trazidos a valor presente pelo retorno exigido. Padrões da própria empresa: base = último exercício; pessimista e otimista = 25% e 75% dos últimos 5 exercícios, para ROE e P/L; o payout é o do último exercício, igual nos três cenários' + '. Recompras, emissões e eventos fora do lucro não entram no modelo.';
    return out;
  }
  // Opcao Anual | Trimestral (uma escolha so para a pagina) e a aba Preco e saude
  trimestral(s) {
    const T = window.Tela, Q = TELA.QT, tri = !!(s.vt && Q), det = ['res', 'bal', 'cx', 'div'].includes(s.aba);
    const acoes = this.acoesTri = this.acoesTri || {
      vt: (v) => this.setState({ vt: v === '1', lchov: null }),
      med: (v) => this.setState({ med: v }),
      ev: (v) => this.setState({ ev: v || null }),
      tri: (x) => { const [id, i] = x.split('|'); this.setState((st) => ({ q: Object.assign({}, st.q, { [id]: +i }) })); },
    };
    const seg = () => Q && det ? T.vivos('<div class="ps-barra">' + T.seg('vt', tri ? '1' : '0', [['0', 'Anual'], ['1', T.anoVisao(window.DADOS)]]) + '</div>', acoes) : [];
    const nos = (html) => T.vivos(html, acoes), out = { v_anual: !tri, v_anual_div: !(tri && Q.temDiv) };
    out.sg_lc = seg(); out.sg_cx = seg(); out.sg_bal = seg(); out.sg_div = Q && Q.temDiv ? seg() : [];
    out.cx_anual = !tri && s.aba === 'cx' && TELA.R.caixa_anual ? nos('<div class="ps-grade tres">' + TELA.R.caixa_anual.map((o) => T.cartaoTri(Object.assign({}, o, { sel: s.q[o.id] }))).join('') + '</div>') : [];
    out.q_cx = tri && s.aba === 'cx' ? nos(Q.cx(s.q)) : []; out.q_bal = tri && s.aba === 'bal' ? nos(Q.bal(s.q)) : []; out.q_div = tri && s.aba === 'div' && Q.temDiv ? nos(Q.div(s.q)) : [];
    const R = TELA.RES.nao[0];
    out.res_nao = !Q ? TELA.RES.nao : [[R[0], R[1], [R[2][0], ...seg(), ...(tri ? nos(Q.res(s.q)) : R[2].slice(1))]]];
    out.v_pol = s.polDiv; out.pol_nos = s.polDiv && TELA.POL ? nos(TELA.POL) : [];
    out.alternaPol = () => this.setState({ polDiv: !this.state.polDiv }); out.rotuloPol = s.polDiv ? 'Fechar a política de dividendos ▴' : 'Ver a política de dividendos e o histórico ano a ano ▾';
    out.ps_nos = s.aba === 'pre' && TELA.PS ? nos(TELA.PS()) : [];
    return out;
  }
  // o placar do Resumo, os pares de graficos de cada aba e o abre e fecha das tabelas
  uma(s) {
    const T = window.Tela, D = window.DADOS, out = {};
    const acoes = this.acoesUma = this.acoesUma || { aba: (a) => this.setState({ aba: a, hov: null }) };
    out.placar_nos = s.aba === 'sum' ? T.vivos(T.placar(D), acoes) : [];
    for (const a of ['res', 'bal', 'cx', 'div']) out['pr_' + a] = s.aba === a ? T.vivos(T.pares(D, a), acoes) : [];
    for (const k of ['res', 'bal', 'cx', 'mkt']) {
      const aberta = !!(s.tab || {})[k];
      out['tem_' + k] = !!TELA.TB[k];
      out['tab_' + k] = aberta && !!TELA.TB[k];
      out['alt_' + k] = () => this.setState({ tab: Object.assign({}, this.state.tab, { [k]: !aberta }), tsel: this.state.tsel });
      out['rot_' + k] = k === 'mkt' ? (aberta ? 'Fechar os múltiplos ▴' : 'Ver os múltiplos ano a ano ▾') : (aberta ? 'Fechar a tabela ▴' : 'Ver a tabela completa, ano a ano ▾');
    }
    out.v_ins = !!s.vins; out.alternaQuem = () => this.setState({ vins: !this.state.vins });
    out.rotuloQuem = s.vins ? 'Fechar ▴' : 'Quem é de dentro está comprando ou vendendo? ▾';
    return out;
  }
  lucroCotacao(s) {
    return { lc: window.Tela.lucroCotacao(window.DADOS, { hov: s.lchov, tri: s.vt }, {
      mover: (i) => this.setState({ lchov: i }),
      sair: () => this.setState({ lchov: null }),
    }) };
  }
  cotacaoTopo(s) {
    return { cot: window.Tela.cotacao(window.DADOS, { per: s.cper, hov: s.chov }, {
      escolher: (p) => this.setState({ cper: p, chov: null }),
      mover: (i) => this.setState({ chov: i }),
      sair: () => this.setState({ chov: null }),
    }) };
  }
  resumo(s) {
    const R = TELA.R;
    const U = this.ultimo, tri = s.tri ? '1' : '0', out = {};
    const f = (v, d) => v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const rs = (v) => v == null || !isFinite(v) ? '—' : 'R$ ' + f(v, 2);
    const T_dmy = window.Tela.dmy;
    const NOMES = ['pessimista', 'base', 'otimista'];
    const cen = s.rcen == null ? 1 : s.rcen, jan = s.rjan == null ? 5 : s.rjan, desde = s.rdes || TELA.TX.rdesIni;
    const opc = (campo, atual, lista) => lista.map(([v, t]) => ({ t, on: atual === v, go: () => this.setState({ [campo]: v }),
      bg: atual === v ? '#FFFFFF' : 'transparent', fg: atual === v ? '#17212F' : '#5C6A7C', sombra: atual === v ? '0 1px 3px rgba(23,33,47,.15)' : 'none' }));
    out.rlegenda = s.tri ? 'trimestres isolados, ' + TELA.TX.triIni + ' a ' + TELA.TX.triFim : 'exercícios de ' + TELA.TX.todosAnos + ' e 12 meses até o ' + TELA.TX.tri;
    out.rlegenda2 = s.tri ? 'o ' + TELA.TX.tri + ', trimestre isolado' : '12 meses até o ' + TELA.TX.tri;

    // ---------- valor x preco
    const valor = U && U.cen && !U.pouco ? U.cen[cen] : null;
    const margem = valor > 0 ? (1 - R.preco / valor) * 100 : null;
    const dif = margem == null ? '' : f(Math.abs(margem), 1) + '%';
    const topo = Math.max(R.preco, valor || 0);
    const pv = valor > 0 ? 100 * valor / topo : 0, pp = valor > 0 ? 100 * R.preco / topo : 0, pmin = Math.min(pv, pp);
    const prov1 = U && U.prov1 ? U.prov1[cen] : null, dy = prov1 > 0 && R.preco > 0 ? prov1 / R.preco * 100 : null;
    const pc = (x) => x.toFixed(2) + '%';
    // preco teto pela renda: provento do 1o ano do cenario / yield exigido; o texto so aparece com a renda minima ligada
    const teto = U && U.teto && !U.pouco ? U.teto[cen] : null, temTeto = valor > 0 && teto > 0;
    const margT = temTeto ? (1 - R.preco / teto) * 100 : null;
    const difT = margT == null ? '' : f(Math.abs(margT), 1) + '%', yEx = U && U.y != null ? f(U.y, 1) + '%' : '—';
    out.rh = {
      tetoTxt: temTeto && !(U && U.trava === false), tetoBare: f(teto, 2),
      preco_num: f(R.preco, 2), dataFech: 'Fechamento de ' + T_dmy(window.DADOS.mercado.data), corValor: valor >= R.preco ? '#17855F' : '#C0392B', corTeto: teto >= R.preco ? '#17855F' : '#C0392B',
      tetoSub: !temTeto ? '' : 'DY exigido ' + yEx + ' · ' + (margT >= 0.05 ? 'margem de segurança ' + difT : margT <= -0.05 ? 'cotação ' + difT + ' acima do teto' : 'cotação no teto'),
      cenario: NOMES[cen], valor: rs(valor), valor_num: f(valor, 2), preco: rs(R.preco), tem: valor > 0, sem: !(valor > 0), semTxt: U && U.pouco ? U.pouco : 'Valor intrínseco indisponível: faltam ROE, P/L ou patrimônio por ação, ou a estimativa não é confiável.' + (this.verPremissas ? ' Veja a aba Valuation.' : ''),
      frase: margem == null ? 'sem valor calculável' : Math.abs(margem) < 0.05 ? 'no valor' : margem > 0 ? dif + ' abaixo desse valor' : dif + ' acima desse valor',
      margem: margem == null ? '—' : (margem >= 0.05 ? '+' : margem <= -0.05 ? '−' : '') + dif,
      cor: margem == null ? '#5C6A7C' : margem >= 0 ? '#0E6B55' : '#9A5712',
      wv: pc(pv), wp: pc(pp),
      // barras: o trecho entre cotacao e valor aparece no mais comprido (verde = folga; laranja = pago acima do valor)
      fv: valor > R.preco ? 'left:' + pc(pp) + ';width:' + pc(pv - pp) + ';background:#8FD9C3' : 'display:none',
      fp: R.preco > valor ? 'left:' + pc(pv) + ';width:' + pc(pp - pv) + ';background:#F0C28F' : 'display:none',
      marca: pc(pmin),
      badgePos: pmin < 55 ? 'left:' + pc(pmin) : 'right:0',
      badge: margem == null ? '' : margem >= 0.05 ? 'Margem de segurança ' + dif : margem <= -0.05 ? 'Sem margem de segurança · cotação ' + dif + ' acima do valor' : 'Cotação no valor',
      badgeCor: margem == null ? '#5C6A7C' : margem >= 0.05 ? '#2E8B6E' : margem <= -0.05 ? '#C8721F' : '#5C6A7C',
      precoDentro: pp >= 30, precoFora: pp < 30,
      dy: dy == null ? '—' : f(dy, 1) + '%', dyRs: prov1 > 0 ? rs(prov1) + ' por ação em 12 meses' : 'sem provento projetado',
      data: 'Cotação de ' + T_dmy(window.DADOS.mercado.data),
      maximo: U ? rs(U.maximo) : '—', limite: U ? U.limite : '',
      teto: U && U.maximo > 0 ? rs(U.maximo) : '—',
      tetoFrase: U && U.maximo > 0 && R.preco > 0 ? (R.preco <= U.maximo ? 'cotação ' + f((1 - R.preco / U.maximo) * 100, 1) + '% abaixo do teto' : 'cotação ' + f((R.preco / U.maximo - 1) * 100, 1) + '% acima do teto') : '',
      tetoCor: U && U.maximo > 0 && R.preco <= U.maximo ? '#0E6B55' : '#B45F06',
      premissas: U && U.cen && U.roe ? 'Cenário ' + NOMES[cen] + ': ROE de ' + f(U.roe[cen], 1) + '% sobre o patrimônio, distribuindo ' + f(U.po, 0) + '% do lucro, P/L de ' + f(U.pl[cen], 1) + 'x em ' + U.N + ' anos e retorno desejado de ' + f(U.k, 1) + '% ao ano' + '.' : '',
      cenarios: opc('rcen', cen, [[0, 'Pessimista'], [1, 'Base'], [2, 'Otimista']]),
      ajustar: () => this.setState({ aba: 'pre', ajuste: true }),
    };
    // quadro "Quanto vale" no desenho da home: frase do veredito, barras com rotulo e R$, folga, preco teto e dividendos
    {
      const est = margem == null ? 'no' : margem >= 0.05 ? 'ab' : margem <= -0.05 ? 'ac' : 'no';
      const gL = Math.min(pv, pp), gW = Math.abs(pv - pp);
      Object.assign(out.rh, {
        est, chip: est === 'ab' ? 'Abaixo do valor' : est === 'ac' ? 'Acima do valor' : 'No valor',
        vA: 'Está ', vB: est === 'no' ? 'no valor' : dif + (est === 'ab' ? ' abaixo' : ' acima'), vC: est === 'no' ? '' : ' do valor',
        temGap: est !== 'no', gapNoPreco: est === 'ab', gapNoValor: est === 'ac',
        gapL: pc(gL), gapW: pc(gW), gapCentro: pc(window.innerWidth < 760 ? Math.min(72, Math.max(28, gL + gW / 2)) : Math.min(80, Math.max(20, gL + gW / 2))),
        gapTA: est === 'ab' ? 'Folga de ' : '', gapTB: valor > 0 ? rs(Math.abs(valor - R.preco)) : '', gapTC: est === 'ac' ? ' acima do valor' : '',
        qvCorV: est === 'ab' ? '#0E6B55' : est === 'ac' ? '#9A5712' : '#17212F', qvCorT: teto >= R.preco ? '#0E6B55' : '#9A5712',
        dataN: T_dmy(window.DADOS.mercado.data),
        tetoNovo: temTeto ? 'Máximo para pagar e ainda receber ' + (U && U.y != null ? yEx + ' ao ano em dividendos. ' : 'uma boa renda em dividendos. ')
          + (margT >= 0.05 ? 'Cotação ' + difT + ' abaixo do teto.' : margT <= -0.05 ? 'Cotação ' + difT + ' acima do teto.' : 'Cotação no teto.') : '',
        badgeCurto: margem == null ? 'Sem estimativa' : est === 'no' ? 'No valor' : dif + (est === 'ab' ? ' abaixo do valor' : ' acima do valor'),
        dyNovo: 'ao ano · ' + (prov1 > 0 ? rs(prov1) + ' por ação nos próximos 12 meses' : 'sem provento projetado'),
      });
    }

    // ---------- cotacao com a faixa DfMA (zona de cada pregao pela distancia a media de 200 pregoes)
    out.rp = window.Tela.faixaDfma(window.DADOS, { jan, hov: s.rhov }, {
      escolher: (a) => this.setState({ rjan: a, rhov: null }),
      mover: (i) => this.setState({ rhov: i }),
      sair: () => this.setState({ rhov: null }),
    });

    // ---------- blocos prontos
    out.rl = Object.assign({ opcoes: opc('rdes', desde, TELA.TX.desdeOpcoes.map((a) => [a, a])) }, R.desde[desde]);
    out.rb = R.balanco;
    out.bal_sinais = window.Tela.vivos(R.sinais, {});
    out.v_baldet = s.balDet; out.alternaBal = () => this.setState({ balDet: !this.state.balDet });
    out.rotuloBal = s.balDet ? 'Fechar a composição do balanço ▴' : 'Ver a composição completa do balanço ▾';
    out.rcx = R.caixa[tri];
    out.rcfrase = R.frase_caixa;
    return out;
  }
  acionista(s) {
    const A = TELA.A;
    const jan = s.ijan || 1, aberta = !!s.iver;
    const D = A.div, J = A.ins ? A.ins.janelas[jan] : null;
    return {
      ins_nos: J ? window.Tela.vivos(J.quadro, {}) : [], v_insdet: s.insDet, alternaIns: () => this.setState({ insDet: !this.state.insDet }),
      rotuloIns: s.insDet ? 'Fechar o detalhe ▴' : 'Ver a linha do tempo, os anos anteriores e cada negociação ▾',
      dv: D ? Object.assign({}, D, { po: D.po, colunas: D.colunas }, (() => {
        const m = s.dymv === 'pagamento' ? D.dymPg : D.dymCom;
        return { dym: m ? Object.assign({}, m, { tem: true, botoes: [['data_com', 'Data-com'], ['pagamento', 'Pagamento']].map(([v, t]) => { const on = (s.dymv || 'data_com') === v;
          return { t, on, go: () => this.setState({ dymv: v }), bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#17212F' : '#5C6A7C' }; }) }) : { tem: false } };
      })()) : {},
      ins: !A.ins ? {} : Object.assign({}, J, {
        ultima: A.ins.ultima, periodos: A.ins.periodos, fora: A.ins.fora, ref: A.ins.ref, desde: A.ins.desde, aberta,
        opcoes: [[1, '12 meses'], [2, '2 anos'], [5, '5 anos']].map(([v, t]) => ({ t, on: jan === v, go: () => this.setState({ ijan: v }),
          bg: jan === v ? '#FFFFFF' : 'transparent', fg: jan === v ? '#17212F' : '#5C6A7C' })),
        abre: () => this.setState({ iver: !aberta }),
        botao: aberta ? 'Esconder as negociações' : 'Ver cada negociação (' + J.tabela.length + ')',
      }),
    };
  }
  tabelas(s, TB, ANOS, TRIS, fmt) {
    const out = {}, pal = ['#2670B8', '#C8721F', '#0E9A78', '#C23B5A', '#8A5CC2', '#6B7A90', '#A58B00', '#D1569A', '#2D9CDB', '#7F6A4F'];
    const MUT = '#5C6A7C', BOM = '#0E6B55', RUIM = '#A83428', INK = '#17212F';
    const sz = (v, d) => { const r = Math.round(v * Math.pow(10, d)) / Math.pow(10, d); return r === 0 ? 0 : r; };   // evita "-0"
    const sg = (v) => (v > 0 ? '+' : v < 0 ? '−' : '');
    const colA = ANOS.length + 1, nq = 4, q0 = TRIS.length - nq;     // anos + 12m; ultimos 4 trimestres
    const iA = ANOS.length - 1, iT = TRIS.length - 1;                  // ultimo ano fechado; ultimo trimestre
    const HIST = (window.DADOS.trimestral || {}).rot, TRIS8 = TRIS, q8 = q0;
    for (const [chave, cfg] of Object.entries(TB)) {
      const hist = !!HIST && s.tjan && s.tjan[chave] === 'hist', TRIS = hist ? HIST : TRIS8, q0 = hist ? 0 : q8, iT = TRIS.length - 1;
      const modoPadrao = 'valor';                                              // as tabelas abrem no nivel: em variacao %, um salto achata as outras linhas
      const modo = (s.tmod && s.tmod[chave]) || modoPadrao;                  // 'var': variacao desde o inicio da janela (% em R$ e multiplos; p.p. em margens e taxas); 'valor': o nivel de cada linha
      const sel = (s.tsel && s.tsel[chave]) || cfg.padrao, jan = s.tjan && s.tjan[chave] != null ? s.tjan[chave] : 5;
      const linhas = cfg.linhas.map((l) => Object.assign({}, l, hist ? { t: l.h, mt: l.mh } : {}));
      const av = (l, v) => v == null ? null : l.sai ? Math.abs(v) : v;
      const num = (v, l) => v == null ? '—' : l.un === 'mi' || l.un === 'mi_acoes' ? fmt(sz(v, 0), 0) : l.un === 'pct' ? fmt(sz(v, 1), 1) + '%' : l.un === 'x' ? fmt(sz(v, 2), 2) + 'x' : fmt(sz(v, 2), 2);
      // variacao: valores em % (base = valor absoluto do inicio); margens e taxas em p.p.; vezes em x. Cor pelo sentido bom da linha
      const delta = (v0, b0, l) => {
        const v = av(l, v0), b = av(l, b0);
        if (v == null || b == null) return { t: '—', fg: MUT };
        let d, t;
        if (l.kind === 'pct') { d = v - b; t = sz(d, 1) === 0 ? '0,0 p.p.' : sg(d) + fmt(Math.abs(sz(d, 1)), 1) + ' p.p.'; }
        else if (l.kind === 'x') { d = v - b; t = sz(d, 2) === 0 ? '0,00x' : sg(d) + fmt(Math.abs(sz(d, 2)), 2) + 'x'; }
        else if (b === 0) return { t: '—', fg: MUT };
        else if (v * b < 0) { d = v - b; t = v > 0 ? 'virou +' : 'virou −'; }
        else { d = (v - b) / Math.abs(b) * 100; const m = Math.abs(d); t = sz(d, 1) === 0 ? '0,0%' : m >= 1000 ? 'n.s.' : sg(d) + fmt(sz(m, m < 10 ? 1 : 0), m < 10 ? 1 : 0) + '%'; }
        const nulo = sz(d, 1) === 0;
        const fg = nulo || l.bom === 0 ? MUT : ((d > 0) === (l.bom > 0)) ? BOM : RUIM;
        return { t: (nulo ? '' : d > 0 ? '▲ ' : '▼ ') + t, fg };
      };
      // ---------------------------------------------------------------- grafico
      const tri = jan === 'tri' || hist, i0 = hist ? Math.max(modo === 'var' ? nq : 0, window.DADOS.trimestral.primeiro || 0) : q0;      // todos os trimestres: comeca no primeiro balanco
      const s0 = jan === 0 ? 0 : ANOS.length - 1 - jan;
      const idx = tri ? Array.from({ length: hist ? TRIS.length - i0 : nq }, (_, i) => i0 + i) : Array.from({ length: colA - s0 }, (_, i) => s0 + i);
      const rotX = idx.map((i) => tri ? TRIS[i] : (i === colA - 1 ? '12m' : ANOS[i]));
      const rotAnt = (i) => tri ? TRIS[i - nq] : (i === colA - 1 ? ANOS[iA] : ANOS[i - 1]);
      const valAnt = (l, i) => tri ? (l.t ? l.t[i - nq] : null) : (i > 0 ? l.a[i - 1] : null);
      linhas.forEach((l, n) => {
        l.on = sel.includes(l.id);
        l.cor = l.on ? pal[sel.indexOf(l.id) % pal.length] : '#C4CBD6';
        let serie = null;
        const emR = (v) => av(l, v);
        if (modo === 'valor') {
          l.painel = l.kind === 'val' ? (l.un === 'mi' || l.un === 'mi_acoes' ? 'vmi' : 'vrs') : l.kind;
          serie = tri ? (l.t ? idx.map((i) => emR(l.t[i])) : null) : l.a.slice(s0, colA).map(emR);
        } else {
          l.painel = l.kind === 'val' ? 'val' : l.kind === 'x' ? 'vx' : 'vpp';
          const mov = (v, b) => (v == null || b == null) ? null : l.kind === 'pct' ? v - b : (b !== 0 ? (v - b) / Math.abs(b) * 100 : null);   // pct: pontos percentuais
          if (tri) serie = l.t ? idx.map((i) => mov(emR(l.t[i]), emR(l.t[i - nq]))) : null;
          else { const vs = l.a.slice(s0, colA).map(emR), b = vs.find((y) => y != null); serie = b == null ? null : vs.map((v) => mov(v, b)); }
        }
        l.serie = serie && serie.filter((v) => v != null).length >= 2 ? serie : null;
      });
      const estreita = window.innerWidth < 760, W = window.Tela.dentro(window.Tela.area());
      const ml = 62, mr = estreita ? 12 : 290, mt = 30, PH = estreita ? 200 : 220, GAP = 40;
      const leg = [], tits = [], grade = [], vlin = [], curvas = [], pontos = [], rotulos = [];
      const X = (i) => ml + i * (W - ml - mr) / Math.max(1, idx.length - 1);
      const contra = tri ? 'contra um ano antes' : 'desde ' + rotX[0];
      const TIT = { val: 'Variação em %, ' + contra, vx: 'Múltiplos: variação em %, ' + contra, vpp: estreita ? 'Margens: pontos, ' + contra : 'Margens e taxas: variação em pontos percentuais, ' + contra,
        pct: 'Margens e taxas, em %', vmi: 'Valores em R$ milhões', vrs: 'Valores por ação, em R$', x: 'Múltiplos, em vezes' };
      let y0 = 0, nPain = 0;
      for (const kind of ['val', 'vx', 'vpp', 'vmi', 'vrs', 'pct', 'x']) {
        const ls = linhas.filter((l) => l.on && l.painel === kind && l.serie);
        if (!ls.length) continue;
        nPain++;
        const top = y0 + mt, bot = top + PH;
        tits.push({ x: ml, y: y0 + 14, t: TIT[kind] });
        const todos = ls.flatMap((l) => l.serie.filter((v) => v != null));
        let lo = Math.min(...todos), hi = Math.max(...todos);
        const nivelR = kind === 'vmi' || kind === 'vrs', varR = kind === 'val' || kind === 'vx' || kind === 'vpp';
        if (varR || nivelR) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
        const pad = Math.max((hi - lo) * 0.1, kind === 'val' || kind === 'vx' || kind === 'vmi' ? 1 : kind === 'pct' ? 1 : kind === 'vpp' ? 0.5 : kind === 'vrs' ? 0.01 : 0.1); lo -= pad; hi += pad;
        const alvo = (hi - lo) / 5, mag = Math.pow(10, Math.floor(Math.log10(alvo))), st = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= alvo) || alvo;
        const Y = (v) => top + PH * (1 - (v - lo) / (hi - lo));
        const fy = (v) => kind === 'val' || kind === 'vx' ? (sz(v, 0) === 0 ? '0%' : sg(v) + fmt(Math.abs(sz(v, 0)), 0) + '%') : kind === 'vpp' ? (sz(v, 1) === 0 ? '0 p.p.' : sg(v) + fmt(Math.abs(sz(v, st < 1 ? 1 : 0)), st < 1 ? 1 : 0) + ' p.p.') : kind === 'vmi' ? fmt(sz(v, 0), 0) : kind === 'vrs' ? fmt(sz(v, st < 1 ? 2 : 0), st < 1 ? 2 : 0) : kind === 'pct' ? fmt(sz(v, st < 1 ? 1 : 0), st < 1 ? 1 : 0) + '%' : fmt(sz(v, 1), 1) + 'x';
        for (let g0 = Math.ceil(lo / st) * st; g0 <= hi + 1e-9; g0 += st) grade.push({ y: Y(g0).toFixed(1), ty: (Y(g0) + 4).toFixed(1), t: fy(g0), cor: (varR || nivelR) && Math.abs(g0) < st / 100 ? '#8E9AAC' : '#EDF0F5' });
        idx.forEach((_, i) => vlin.push({ x: X(i).toFixed(1), y1: top, y2: bot }));
        const fins = [];
        for (const l of ls) {
          let d = '', pen = false;
          l.serie.forEach((v, i) => {
            if (v == null) { pen = false; return; }
            d += (pen ? ' L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true;
            const real = tri ? (l.t ? l.t[idx[i]] : null) : l.a[idx[i]], ant = valAnt(l, idx[i]);
            let t = l.nome + ' · ' + rotX[i] + ': ';
            if (varR) t += num(real, l) + (l.un === 'mi' ? ' mi' : '') + ' · ' + fy(v) + (l.sai ? ' (valor absoluto)' : '') + (tri ? ' contra ' + rotAnt(idx[i]) : ' desde ' + rotX[0]);
            else { t += num(real, l); if (ant != null && real != null) t += ' · ' + delta(real, ant, l).t + ' contra ' + rotAnt(idx[i]); }
            const solto = l.serie[i - 1] == null && l.serie[i + 1] == null;
            pontos.push({ x: X(i).toFixed(1), y: Y(v).toFixed(1), r: solto ? 3 : 9, f: solto ? l.cor : 'transparent', t });
          });
          curvas.push({ d, cor: l.cor });
          let u = l.serie.length - 1; while (l.serie[u] == null) u--;
          const fim = varR ? fy(l.serie[u]) : num(tri ? (l.t ? l.t[idx[u]] : null) : l.a[idx[u]], l);
          fins.push({ y: Y(l.serie[u]), cor: l.cor, nome: l.nome, fim, t: (l.nome.length > 27 ? l.nome.slice(0, 26) + '…' : l.nome) + ' ' + fim });
        }
        fins.sort((a, b) => a.y - b.y); for (let i = 1; i < fins.length; i++) if (fins[i].y - fins[i - 1].y < 17) fins[i].y = fins[i - 1].y + 17;
        if (estreita) fins.forEach((r) => leg.push({ cor: r.cor, n: r.nome, v: r.fim }));
        else fins.forEach((r) => rotulos.push({ x: (W - mr + 10).toFixed(1), y: (r.y + 4).toFixed(1), cor: r.cor, t: r.t }));
        y0 = bot + GAP;
      }
      const vh = nPain ? y0 - GAP + 34 : 120, yeixo = vh - 10;
      const mk = (v, t) => ({ t, go: () => { this.setState({ tjan: Object.assign({}, s.tjan || {}, { [chave]: v }) }); requestAnimationFrame(() => document.querySelectorAll('.tb-rola').forEach((e) => { e.scrollLeft = v === 'hist' ? e.scrollWidth : 0; })); }, on: jan === v, bg: jan === v ? '#17212F' : '#fff', fg: jan === v ? '#fff' : '#5C6A7C', bc: jan === v ? '#17212F' : '#D5DCE6' });
      const mm = (v, t) => ({ t, go: () => this.setState({ tmod: Object.assign({}, s.tmod || {}, { [chave]: v }) }), on: modo === v, bg: modo === v ? '#2670B8' : '#fff', fg: modo === v ? '#fff' : '#5C6A7C', bc: modo === v ? '#2670B8' : '#D5DCE6' });
      // ---------------------------------------------------------------- tabela (acompanha a janela do grafico)
      const sa = hist ? colA : tri ? iA - 1 : s0, qi = hist ? window.DADOS.trimestral.primeiro || 0 : tri ? 0 : q0;                      // primeira coluna anual e primeiro trimestre mostrados
      const aIdx = Array.from({ length: colA - sa }, (_, i) => sa + i), qIdx = Array.from({ length: TRIS.length - qi }, (_, i) => qi + i);
      // coluna do tamanho do maior numero da tabela (banco e Petrobras passam de R$ 1 trilhao: 7 digitos em R$ milhoes)
      const maior = Math.max(...linhas.map((l) => Math.max(...l.a.concat(l.t || []).map((v) => (v == null ? 0 : num(v, l).length)))));
      const CW = Math.max(74, Math.round(maior * 7.4) + 12), VW = estreita ? 92 : 104;
      let nomeW = estreita ? 150 : 360;
      const cabe = estreita || hist ? 0 : window.Tela.area() - 2 * VW - 14 - CW * (colA - sa) - 4;      // no computador a coluna dos nomes cede espaco para os 12 meses aparecerem inteiros
      if (cabe >= 280 && cabe < 360) nomeW = cabe;
      const rola = hist && document.querySelector('.tb-rola');                // tabela longa: a coluna dos nomes fecha a conta para nenhuma coluna aparecer cortada (nem o sinal de menos)
      if (rola && !estreita) { const r = (rola.clientWidth - nomeW) % CW; nomeW += r && nomeW - (CW - r) >= (nomeW > 200 ? 300 : 130) ? r - CW : r; }
      // no celular o periodo mais recente vem primeiro, com a variacao ao lado: 12m, 2025, 2025 x 2024, 2024... e depois os trimestres
      const nA = aIdx.length, nQ = qIdx.length;
      const ordem = estreita ? [2 + nA, 1 + nA, 0].concat(Array.from({ length: nA - 2 }, (_, k) => nA - k), [3 + nA]).concat(nQ ? [3 + nA + nQ, 1].concat(Array.from({ length: nQ - 1 }, (_, k) => 2 + nA + nQ - k)) : []) : null;
      const arruma = (v) => (ordem ? ordem.map((i) => v[i]) : v);
      const cab = [], cols = ['minmax(' + nomeW + 'px,1fr)', VW + 'px', VW + 'px', '14px'];
      cab.push({ t: ANOS[iA] + ' × ' + ANOS[iA - 1], bg: 'transparent' }); cab.push({ t: TRIS[iT] + ' × ' + TRIS[iT - nq], bg: 'transparent' }); cab.push({ t: '', bg: 'transparent' });
      aIdx.forEach((i) => { cab.push({ t: i === colA - 1 ? '12m' : ANOS[i], bg: i >= colA - 2 ? '#F1F6FC' : 'transparent' }); cols.push(CW + 'px'); });
      cab.push({ t: '', bg: 'transparent' }); cols.push('14px');
      qIdx.forEach((i) => { cab.push({ t: TRIS[i], bg: 'transparent' }); cols.push(CW + 'px'); });
      const lin = [], porques = []; let grp = null;
      const anota = (t) => { if (t && !porques.includes(t)) porques.push(t); return t || ''; };      // motivo do campo vazio: dica na celula e lista embaixo da tabela
      linhas.forEach((l) => {
        if (l.gk !== grp) { grp = l.gk; const gr = cfg.grupos[l.gk]; lin.push({ grupo: true, dado: false, nome: gr.nome, gbg: gr.calc ? '#EAF3FC' : '#F7F9FB' }); }
        const d1 = delta(l.a[iA], l.a[iA - 1], l), d2 = l.t ? delta(l.t[iT], l.t[iT - nq], l) : { t: '—', fg: MUT };
        const cels = [{ t: d1.t, bg: 'transparent', w: 700, fg: d1.fg }, { t: d2.t, bg: 'transparent', w: 700, fg: d2.fg }, { t: '', bg: 'transparent', w: 400, fg: INK }];
        const pe = l.est === 'sub' ? 700 : 400;
        aIdx.forEach((i) => cels.push({ t: num(l.a[i], l), mot: anota(l.ma[i]), bg: i >= colA - 2 ? '#F1F6FC' : 'transparent', w: i === colA - 2 ? 700 : pe, fg: INK }));
        cels.push({ t: '', bg: 'transparent', w: 400, fg: INK });
        qIdx.forEach((i) => cels.push({ t: l.t ? num(l.t[i], l) : '—', mot: l.t ? anota(l.mt[i]) : 'Este número só é calculado para o ano fechado e para os últimos 12 meses.', bg: 'transparent', w: pe, fg: INK }));
        lin.push({ grupo: false, dado: true, nome: l.nome, cam: l.cam, cels: arruma(cels), cor: l.cor, fundo: l.on ? l.cor : '#fff', on: !!l.on, pad: (l.est === 'filho' || l.est === 'memo' ? 30 : 14) + 'px', peso: pe, ital: l.est === 'memo' ? 'italic' : 'normal',
          dica: l.on && !l.serie ? 'Sem pontos suficientes nesta janela' : 'Mostrar no gráfico',
          go: () => this.setState({ tsel: Object.assign({}, s.tsel || {}, { [chave]: l.on ? sel.filter((y) => y !== l.id) : sel.concat([l.id]) }) }) });
      });
      const semCurva = linhas.filter((l) => l.on && !l.serie).map((l) => l.nome);
      out['tb_' + chave] = { janelas: [mk(3, '3 anos'), mk(5, '5 anos'), mk(0, 'Desde ' + TELA.TX.ano0), mk('tri', 'Últimos trimestres')].concat(HIST ? [mk('hist', 'Todos os trimestres')] : []), modos: [mm('var', 'Variação %'), mm('valor', 'Valor')],
        dica: modo === 'valor' ? (tri ? 'cada ponto: o valor do trimestre' : 'cada ponto: o valor do exercício (anos fechados e 12 meses)') : tri ? 'cada ponto: o trimestre; valores contra o mesmo trimestre do ano anterior' : '0% = início da janela (anos fechados e 12 meses)',
        grade, vlin, tits, eixo: idx.map((i, k) => ({ x: X(k).toFixed(1), t: !hist ? (!estreita || idx.length <= 7 ? rotX[k] : (idx.length - 1 - k) % 2 ? '' : String(rotX[k]).replace(/^20(?=\d\d$)/, '')) : TRIS[i][0] === '1' ? (estreita ? TRIS[i].slice(2) : '20' + TRIS[i].slice(2)) : '' })), curvas, pontos, rotulos, xfim: W - mr, leg, leg_tem: leg.length > 0, vazio: !nPain, vb: '0 0 ' + W + ' ' + vh, vh, yeixo,
        cab: arruma(cab), cols: [cols[0]].concat(arruma(cols.slice(1))).join(' '), larg: nomeW + 2 * VW + 14 + CW * (aIdx.length + qIdx.length) + 14, linhas: lin,
        nota: (porques.length ? 'Campos com “—”: ' + porques.join(' ') + ' ' : '') + (hist && window.Tela.avisoPadrao(window.DADOS.trimestral) ? window.Tela.avisoPadrao(window.DADOS.trimestral) + ' ' : '') + cfg.nota + ' ' + (modo === 'valor' ? 'Em “Valor”, cada linha mostra o nível do período (R$ milhões e valores por ação em painéis separados);' : 'Valores em R$ mostram a variação % desde o início da janela, sobre o valor absoluto do início;') + ' linhas só de saídas (custos, despesas, capex) trazem o sinal da CVM na tabela e a variação do valor absoluto (custo que cresce = positivo, em vermelho). Margens e taxas mostram o nível em %; múltiplos, vezes. '
          + (modo === 'var' && chave === 'ind' ? 'No gráfico em “Variação %”, margens e taxas mostram a variação em pontos percentuais e múltiplos, a variação %. ' : '') + 'Colunas de variação: valores em %, margens em pontos percentuais; verde = melhorou, vermelho = piorou, cinza = sem sentido de melhor ou pior. ' + (semCurva.length ? 'Sem curva nesta janela: ' + semCurva.join('; ') + '. ' : '') + 'R, C, RC: camada do dado (R reportado, C calculado, RC reportado pela companhia, não auditado). ' + cfg.fonte };
    }
    return out;
  }
  renderVals() {
    if (this.state.aba === 'val') { this.state.aba = 'pre'; this.state.ajuste = true; }       // endereco antigo da aba Valuation
    if (this.state.aba === 'dem' || this.state.aba === 'ind') this.state.aba = 'res';          // enderecos antigos de Demonstracoes e Indicadores
    const G = TELA.G;
    const KP = TELA.KP;
    const PER = TELA.PER, ANOS = PER.anos, ROT_T = PER.trimestres, ROT_A = ANOS.map((a) => a.slice(2)).concat(['12m']), nA = ANOS.length, nT = ROT_T.length;
    const s = this.state;
    const fmt = (v, d) => v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const longo = (v, g) => v == null ? '—' : g.un === 'bi' ? 'R$ ' + fmt(v * 1000, 1) + ' mi' : g.un === 'rs' ? 'R$ ' + fmt(v, g.dec) : g.un === 'pct' ? fmt(v, g.dec) + '%' : g.un === 'x' ? fmt(v, g.dec) + 'x' : fmt(v, 1) + ' mi';
    const barra = (v, g) => fmt(v, Math.max(0, Math.abs(v) >= 99.5 ? 0 : Math.abs(v) >= 9.95 ? Math.min(g.dec, 1) : g.dec));
    const unidade = { bi: 'R$ bi', rs: 'R$', pct: '%', x: 'vezes', mi: 'milhões' };
    const out = {
      todos: s.todos, alternaTodos: () => this.setState({ todos: !s.todos }),
      rotuloTodos: s.todos ? 'Mostrar menos números' : 'Mostrar todos os valores',
      legendaPeriodo: s.tri ? 'trimestres isolados, ' + TELA.TX.triIni + ' a ' + TELA.TX.triFim : 'anos de ' + TELA.TX.todosAnos + ' e 12 meses até o ' + TELA.TX.tri,
    };
    const chave = (campo, valor) => ({ on: s[campo] === valor, go: () => this.setState({ [campo]: valor, hov: null }),
      bg: s[campo] === valor ? '#17212F' : 'transparent', fg: s[campo] === valor ? '#FFFFFF' : '#5C6A7C' });
    out.tem_caixa = !!(TELA.R.caixa['0'] && TELA.R.caixa['0'].length); out.tem_val = !!TELA.D; out.sem_val = !out.tem_val; out.ver_prem = this.verPremissas; Object.assign(out, this.semValor()); out.tem_div = !!TELA.A.div; out.sem_div = !TELA.A.div;
    out.tem_ins = !!TELA.A.ins; out.sem_ins = !TELA.A.ins;
    out.TX = Object.assign({}, TELA.TX, out.tem_caixa ? { nBal: '5.', nDiv: '6.', nIns: '7.' } : { nBal: '4.', nDiv: '5.', nIns: '6.' });      // sem a secao Fluxo de caixa a contagem anda uma casa
    out.N = TELA.N; out.res_nao = TELA.RES.nao;

    for (const a of ["sum","pre","res","bal","cx","div"]) {
      const on = s.aba === a;
      out['a_' + a] = { on, go: () => this.setState({ aba: a }), fundo: on ? '#E9EDF3' : 'transparent', cor: on ? '#17212F' : '#5C6A7C' };
      out['v_' + a] = on;
    }
    // ajuste das premissas: dentro da aba Analise, so para quem as recebeu (conta do dono), e fechado ate pedir
    out.tem_ajuste = s.aba === 'pre' && this.verPremissas; out.v_val = out.tem_ajuste && s.ajuste;
    out.alternaAjuste = () => this.setState({ ajuste: !this.state.ajuste });
    out.rotuloAjuste = s.ajuste ? 'Fechar o ajuste de premissas ▴' : 'Ajustar premissas ▾';

    for (const g of G || []) {
      const tri = s.tri && !g.anual;
      const rot = tri ? ROT_T : (g.rot || ROT_A);
      const dados = g.s.map((x) => tri ? x.t : x.a);
      let idx = rot.map((r, i) => i).filter((i) => rot[i] !== '');
      const n = idx.length;
      const tem = (i) => dados.some((d) => d[i] != null);
      let ult = idx[n - 1]; while (ult > 0 && !tem(ult)) ult--;
      const H = 190, folga = 18;
      let max = 0, min = 0;
      for (const i of idx) {
        if (g.modo === 'pilha') {
          let p = 0, q = 0; for (const d of dados) { const v = d[i] || 0; if (v > 0) p += v; else q += v; }
          max = Math.max(max, p); min = Math.min(min, q);
        } else for (const d of dados) if (d[i] != null) { max = Math.max(max, d[i]); min = Math.min(min, d[i]); }
      }
      let med = null;
      if (g.med) {
        const base = dados[0].slice(nA - 5, nA).filter((v) => v != null).sort((a, b) => a - b);
        if (base.length === 5) med = base[2];
      }
      const area = H - folga - (min < 0 ? folga : 2);
      const esc = (max - min) > 0 ? area / (max - min) : 0;
      const zero = folga + max * esc;
      const hov = s.hov && s.hov.g === g.id && s.hov.tri === tri && s.hov.i < rot.length && rot[s.hov.i] !== '' ? s.hov.i : ult;
      const unica = g.s.length === 1;
      let iMax = null, iMin = null;
      if (unica) for (const i of idx) { const v = dados[0][i]; if (v == null) continue; if (iMax == null || v > dados[0][iMax]) iMax = i; if (iMin == null || v < dados[0][iMin]) iMin = i; }
      const cols = idx.map((i) => {
        const segs = [];
        const claro = !tri && (rot[i] === '12m' || rot[i] === 'hoje') ? 0.55 : 1;
        let topo = zero, base = zero, total = null;
        dados.forEach((d, k) => {
          const v = d[i]; if (v == null) return;
          total = (total || 0) + v;
          const h = Math.abs(v) * esc, cima = v >= 0;
          const cor = unica && v < 0 ? '#B23A30' : g.s[k].c;
          const r = cima ? '4px 4px 0 0' : '0 0 4px 4px';
          if (g.modo === 'lado') {
            const w = 84 / g.s.length;
            segs.push({ l: (8 + k * w) + '%', w: 'calc(' + w + '% - 2px)', t: (cima ? zero - h : zero) + 'px', h: h + 'px', c: cor, r, o: claro });
          } else if (v !== 0) {
            const y = cima ? topo - h : base;
            if (cima) topo -= h; else base += h;
            segs.push({ l: '14%', w: '72%', t: y + 'px', h: Math.max(1, h - (g.modo === 'pilha' ? 2 : 0)) + 'px', c: cor, r: g.modo === 'pilha' && k < dados.length - 1 ? '0' : r, o: claro });
          }
        });
        let rotulo = '', rt = '0px';
        if (g.modo !== 'lado' && total != null) {
          const mostrar = true;                                        // todos os valores em cima das barras: ninguem precisa tocar para ler
          if (mostrar) {
            rotulo = barra(total, g);
            rt = total >= 0 ? Math.max(0, zero - Math.max(0, total) * esc - 18) + 'px' : Math.min(H - 14, zero - total * esc + 1) + 'px';
          }
        }
        if (total == null) { rotulo = '—'; rt = (zero - 18) + 'px'; }
        return { segs, rotulo, rt, fundo: i === hov ? '#F1F5FA' : 'transparent',
          titulo: rot[i] + ': ' + g.s.map((x, k) => (x.n ? x.n + ' ' : '') + longo(dados[k][i], g)).join(' · '),
          sobre: () => this.setState({ hov: { g: g.id, i, tri } }) };
      });
      const nomeP = (i) => tri ? rot[i] : rot[i] === '12m' ? (g.saldo ? 'em ' + TELA.TX.dataBalanco : PER.rotulo_12m) : rot[i] === 'hoje' ? 'hoje' : ANOS[i];
      const chips = [];
      const chip = (t, v) => { const x = g.neutro ? 0 : v; chips.push({ t, f: x > 0 ? '#E3F5EB' : x < 0 ? '#FBE9E5' : '#E9EDF3', c: x > 0 ? '#0E6B55' : x < 0 ? '#A83428' : '#374151' }); };
      if (unica && g.delta) {
        const d = dados[0], dif = (a, b, nome) => {
          if (d[a] == null || d[b] == null) return;
          if (g.delta === 'pp') chip(nome + ' ' + (d[a] - d[b] >= 0 ? '+' : '') + fmt(d[a] - d[b], 1) + ' p.p.', d[a] - d[b]);
          else if (d[b] > 0) { const v = (d[a] / d[b] - 1) * 100; chip(nome + ' ' + (v >= 0 ? '+' : '') + fmt(v, 1) + '%', v); }
        };
        if (tri) dif(nT - 1, nT - 5, ROT_T[nT - 1] + ' × ' + ROT_T[nT - 5]);
        else {
          dif(nA - 1, nA - 2, ANOS[nA - 1] + ' × ' + ANOS[nA - 2]);
          if (g.delta === 'pct' && !g.sem5 && d[nA - 1] > 0 && d[nA - 6] > 0) { const v = (Math.pow(d[nA - 1] / d[nA - 6], 1 / 5) - 1) * 100; chip('5 anos ' + (v >= 0 ? '+' : '') + fmt(v, 1) + '% a.a.', v); }
        }
      }
      if (med != null) chips.push({ t: 'linha tracejada: normal de 5 anos, ' + longo(med, g), f: '#E9EDF3', c: '#374151' });
      const camada = g.cam;
      out['g_' + g.id] = {
        tag: (g.un === 'rs' ? 'em R$' : g.un === 'pct' ? 'em %' : unidade[g.un]) + (s.tri && g.anual ? ' · só anual' : ''),
        unica, valor: unica ? longo(dados[0][hov], g) : '',
        legenda: unica ? [] : g.s.map((x, k) => ({ n: x.n, c: x.c, v: longo(dados[k][hov], g) })),
        quando: nomeP(hov), chips, cols, zero: zero + 'px',
        temMed: med != null, medTop: med == null ? '0px' : (zero - med * esc) + 'px',
        eixo: idx.map((i) => ({ t: rot[i] })), nota: g.nota,
      };
    }

    for (const [k, c] of Object.entries(KP)) {
      const vals = c.v;
      const mx = Math.max(...vals.map((v) => Math.abs(v || 0)));
      const f = (v) => v == null ? '—' : c.un === 'bimcap' ? 'R$ ' + fmt(v, 1) + ' bi' : c.un === 'pct' ? fmt(v, 1) + '%' : fmt(v, c.dec) + 'x';
      // historico menor que os 6 exercicios: o rotulo diz o primeiro ano que tem dado (ano sem dado fica vazio, nunca zero)
      const prim = vals.slice(0, 6).findIndex((v) => v != null), hojeRot = c.rot[6] === 'hoje';
      const foot = prim === 0 ? (hojeRot ? TELA.TX.j5Fim : TELA.TX.j5Anos)
        : prim < 0 ? (hojeRot ? 'sem fechamento de ano com dado; só hoje' : 'sem exercício com dado; só 12 meses')
          : (hojeRot ? 'fim de ano ' + c.rot[prim] + '–' + c.rot[5].slice(2) + ' e hoje' : c.rot[prim] + ' a ' + c.rot[5] + ' e 12 meses');
      const desde = prim > 0 ? ' · dados desde ' + c.rot[prim] : '';
      out['k_' + k] = {
        rotulo: c.rotulo,
        v: f(vals[6]),
        spark: vals.map((v, i) => ({ h: Math.max(2, Math.round(40 * Math.abs(v || 0) / mx)) + 'px', c: v < 0 ? '#14806A' : i === 6 ? '#C8721F' : '#93A6C1', t: c.rot[i] + ': ' + f(v) })),
        nota: c.med ? 'normal de 5 anos: ' + f(c.med[0]) + desde : '',
        foot: foot,
      };
    }
    Object.assign(out, this.tabelas(s, TELA.TB, ANOS, ROT_T, fmt));
    if (TELA.D) Object.assign(out, this.valuation(s)); else this.ultimo = null;
    Object.assign(out, this.cotacaoTopo(s));
    Object.assign(out, this.lucroCotacao(s));
    Object.assign(out, this.resumo(s));
    Object.assign(out, this.acionista(s));
    Object.assign(out, this.trimestral(s));
    Object.assign(out, this.uma(s));
    return out;
  }
}



montarPagina(ARVORE, Component);
