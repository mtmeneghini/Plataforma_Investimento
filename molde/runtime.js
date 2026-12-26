// Motor do site: faz o mesmo molde do canvas funcionar no navegador, sem servidor e sem bibliotecas.
// O molde chega pronto em JSON (gerado por design/gerar_site.py): texto, ou [tag, atributos, filhos].
// Suporta o que as telas usam: {{ caminho }}, <sc-for>, <sc-if>, eventos on* e controles de formulario.
(function () {
  'use strict';
  window.SITE = true;

  window.DCLogic = class DCLogic {
    constructor() { this.props = {}; this.state = {}; this._pintar = () => {}; }
    setState(mudanca) {
      const novo = typeof mudanca === 'function' ? mudanca(this.state) : mudanca;
      if (!novo) return;
      const junto = Object.assign({}, this.state, novo);
      if (JSON.stringify(junto) === JSON.stringify(this.state)) return;   // evita repintar sem mudanca
      this.state = junto;
      this._pintar();
    }
  };

  const FURO = /\{\{\s*([\w.$]+)\s*\}\}/g;
  const SO_FURO = /^\{\{\s*([\w.$]+)\s*\}\}$/;
  const SVG = 'http://www.w3.org/2000/svg';
  const ler = (escopo, caminho) => caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), escopo);
  const texto = (v) => (v === undefined || v === null || v === false ? '' : String(v));
  const preencher = (s, escopo) => s.replace(FURO, (_, c) => texto(ler(escopo, c)));

  const colar = (t) => (window.Tela && window.Tela.colar ? window.Tela.colar(t) : t);      // "R$ 10,5 bi" nao se parte em duas linhas

  function montar(no, escopo, saida) {
    if (typeof no === 'string') {
      const t = colar(preencher(no, escopo));
      const ultimo = saida[saida.length - 1];
      if (typeof ultimo === 'string') saida[saida.length - 1] = ultimo + t;
      else if (t !== '') saida.push(t);
      return;
    }
    const [tag, attrs, filhos] = no;
    if (tag === 'sc-for') {
      const lista = ler(escopo, SO_FURO.exec(attrs.list)[1]) || [];
      for (const item of lista) {
        const dentro = Object.create(escopo);
        dentro[attrs.as] = item;
        for (const f of filhos) montar(f, dentro, saida);
      }
      return;
    }
    if (tag === 'sc-nos') {                       // lista de nos prontos (graficos gerados a partir dos dados)
      for (const n of ler(escopo, SO_FURO.exec(attrs.list)[1]) || []) montar(n, {}, saida);
      return;
    }
    if (tag === 'sc-if') {
      if (ler(escopo, SO_FURO.exec(attrs.value)[1])) for (const f of filhos) montar(f, escopo, saida);
      return;
    }
    const v = { tag, attrs: {}, eventos: {}, filhos: [] };
    for (const nome in attrs) {
      if (nome.startsWith('hint-')) continue;
      const bruto = attrs[nome];
      if (typeof bruto === 'function') { v.eventos[nome] = bruto; continue; }      // nos prontos (T.vivos) ja trazem a acao
      const m = SO_FURO.exec(bruto);
      if (nome.startsWith('on')) { if (m) v.eventos[nome] = ler(escopo, m[1]); continue; }
      v.attrs[nome] = m ? ler(escopo, m[1]) : preencher(bruto, escopo);
    }
    for (const f of filhos) montar(f, escopo, v.filhos);
    saida.push(v);
  }

  function atualizar(el, v) {
    const antes = el._attrs || {};
    for (const nome in antes) if (!(nome in v.attrs)) el.removeAttribute(nome);
    for (const nome in v.attrs) {
      const val = v.attrs[nome];
      if (nome === 'value' && (v.tag === 'input' || v.tag === 'select')) continue;
      if (val === undefined || val === null) el.removeAttribute(nome);
      else if (antes[nome] !== val || !el.hasAttribute(nome)) el.setAttribute(nome, String(val));
    }
    el._attrs = v.attrs;
    const eventos = {};
    for (const nome in v.eventos) {
      let alvo = nome;
      if (nome === 'onchange' && v.tag === 'input' && !(v.attrs && v.attrs.type === 'text')) alvo = 'oninput';   // campo de texto: o evento real de mudanca (ao sair do campo ou dar Enter), nao a cada tecla
      eventos[alvo] = v.eventos[nome];
    }
    for (const nome in el._eventos || {}) if (!(nome in eventos)) el[nome] = null;
    for (const nome in eventos) el[nome] = eventos[nome] || null;
    el._eventos = eventos;
    aplicar(el, v.filhos);
    if ('value' in v.attrs && (v.tag === 'input' || v.tag === 'select')) {   // depois das opcoes
      const val = texto(v.attrs.value);
      if (el.value !== val) el.value = val;
    }
  }

  function criar(v, emSvg) {
    if (typeof v === 'string') return document.createTextNode(v);
    const svg = emSvg || v.tag === 'svg';
    const el = svg ? document.createElementNS(SVG, v.tag) : document.createElement(v.tag);
    return el;
  }

  // aproveita os elementos existentes: preserva foco, rolagem e o elemento sob o cursor
  function aplicar(pai, filhos) {
    const emSvg = pai.namespaceURI === SVG;
    for (let i = 0; i < filhos.length; i++) {
      const v = filhos[i];
      let el = pai.childNodes[i];
      const serve = el && (typeof v === 'string' ? el.nodeType === 3 : el.nodeType === 1 && el.localName.toLowerCase() === v.tag.toLowerCase());
      if (!serve) {
        const novo = criar(v, emSvg);
        if (el) pai.replaceChild(novo, el); else pai.appendChild(novo);
        el = novo;
      }
      if (typeof v === 'string') { if (el.nodeValue !== v) el.nodeValue = v; } else atualizar(el, v);
    }
    while (pai.childNodes.length > filhos.length) pai.removeChild(pai.lastChild);
  }

  window.montarPagina = function (molde, Componente) {
    const raiz = document.getElementById('raiz');
    const c = new Componente();
    let pintando = false, pendente = false;
    c._pintar = function () {
      if (pintando) { pendente = true; return; }
      pintando = true;
      do {
        pendente = false;
        const escopo = c.renderVals();
        const saida = [];
        for (const no of molde) montar(no, escopo, saida);
        aplicar(raiz, saida);
      } while (pendente);
      pintando = false;
      document.dispatchEvent(new Event('pi:pintou'));   // o menu lateral marca a aba aberta
    };
    document.addEventListener('mouseup', () => { c.arrastando = null; });
    c._pintar();
    window._componente = c;
    // celular deitado, janela redimensionada ou menu recolhido: refaz os graficos na largura nova
    let larg = document.documentElement.clientWidth + '|' + document.documentElement.className, espera = null;
    window.addEventListener('resize', () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        const nova = document.documentElement.clientWidth + '|' + document.documentElement.className;
        if (nova === larg) return;                      // no celular, a barra do navegador que some so muda a altura
        larg = nova;
        if (window.TELA && window.TELA.refazer) window.TELA.refazer();
        c._pintar();
      }, 120);
    });
  };
})();
