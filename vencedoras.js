/* Vencedoras: quem ganhou do Ibovespa mais vezes (dados/_vencedoras.js).
   Cada barra e uma compra feita num mes e vendida 1, 3 ou 5 anos depois. A linha do meio e o Ibovespa: para cima ganhou, para baixo perdeu. */
(()=>{
const D=window.VENCEDORAS,el=document.getElementById('vencedoras');
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mes=m=>MES[+m.slice(5)-1]+'/'+m.slice(0,4);
const dia=d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
const num=(v,c)=>v.toLocaleString('pt-BR',{minimumFractionDigits:c||0,maximumFractionDigits:c||0});
const sinal=v=>(v>0?'+':v<0?'−':'')+num(Math.abs(v));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const PRAZO={1:'1 ano',3:'3 anos',5:'5 anos'};
const TETO={1:60,3:40,5:30};                       // pontos ao ano que enchem a barra; acima disso ela para na borda (mesma escala para todas)
const POR=new Map(D.linhas.map(r=>[r.t,r]));
let prazo=1,ordem='vezes',setor='',aberta='',sel=0,POS=new Map();

const total=()=>D.meses.length-12*prazo;           // quantas compras cabem no periodo
const compra=i=>D.meses[i];                        // mes da compra da barra i
const venda=i=>D.meses[i+12*prazo];
function excesso(r,i){                             // pontos ao ano acima (+) ou abaixo (-) do Ibovespa
  const a=x=>(Math.pow(Math.max(0,1+x/100),1/prazo)-1)*100,e=a(r['r'+prazo][i])-a(D.ibov[prazo][i]);
  return r['w'+prazo][i]==='1'?Math.max(e,.5):Math.min(e,-.5);
}
function barras(r,largura){
  const n=total(),teto=TETO[prazo];let sobe='',desce='';
  for(let i=0;i<n;i++){
    const e=excesso(r,i),h=Math.max(2,Math.min(Math.abs(e),teto)/teto*49).toFixed(1);
    if(e>0)sobe+=`M${i} 50v-${h}h${largura}v${h}z`;else desce+=`M${i} 50v${h}h${largura}v-${h}z`;
  }
  return `<path class="sobe" d="${sobe}"/><path class="desce" d="${desce}"/><line class="ibov" x1="0" x2="${n}" y1="50" y2="50"/>`;
}
function ordenar(){
  const p='p'+prazo,m='med'+prazo;
  const L=D.linhas.slice().sort(ordem==='vezes'?(a,b)=>b[p]-a[p]||b[m]-a[m]:(a,b)=>b[m]-a[m]||b[p]-a[p]);
  POS=new Map(L.map((r,i)=>[r.t,i+1]));            // a posicao nao muda com o filtro de setor
  return L.filter(r=>!setor||r.setor===setor);
}
function vantagem(r){
  const m=r['med'+prazo];
  return `<span class="ve-v ${m>=0?'bom':'ruim'}"><b>${m>=0?'+':'−'}${num(Math.abs(m),1)}%</b><small>ao ano a ${m>=0?'mais':'menos'}</small></span>`;
}
function linha(r){
  const ab=r.t===aberta,n=total(),v=r['w'+prazo].split('1').length-1;
  return `<div class="ve-item${ab?' aberta':''}" data-t="${r.t}">`
    +`<button type="button" class="ve-l" aria-expanded="${ab}">`
    +`<span class="ve-pos">${POS.get(r.t)}º</span>`
    +`<span class="ve-emp"><b>${r.t}</b><small>${esc(r.nome)}</small></span>`
    +`<span class="ve-p"><b>${num(r['p'+prazo])}%</b><small>das vezes</small></span>`
    +`<svg class="ve-mini" viewBox="0 0 ${n} 100" preserveAspectRatio="none" role="img" aria-label="Ganhou do Ibovespa em ${v} de ${n} compras">${barras(r,1)}</svg>`
    +vantagem(r)
    +`<span class="ve-seta" aria-hidden="true"></span></button>`
    +(ab?detalhe(r):'')+`</div>`;
}
function detalhe(r){
  const n=total(),teto=TETO[prazo],v=r['w'+prazo].split('1').length-1;
  const anos=D.meses.slice(0,n).map((m,i)=>m.slice(5)==='01'?`<span style="left:${(i+.5)/n*100}%">${m.slice(0,4)}</span>`:'').join('');
  return `<div class="ve-det">`
    +`<p class="ve-frase"><b>${r.t}</b> ganhou do Ibovespa em <b>${v}</b> das ${n} compras, vendendo ${PRAZO[prazo]} depois.</p>`
    +`<div class="ve-quadro"><div class="ve-escala" aria-hidden="true"><span style="top:1%">+${teto}%</span><span style="top:50%">Ibovespa</span><span style="top:99%">−${teto}%</span></div>`
    +`<div class="ve-area"><svg class="ve-grande" viewBox="0 0 ${n} 100" preserveAspectRatio="none" tabindex="0" role="slider" aria-label="Escolha o mês da compra com as setas" aria-valuemin="1" aria-valuemax="${n}">`
    +`<rect class="marca" x="0" y="0" width="1" height="100"/>${barras(r,.78)}</svg><div class="ve-anos">${anos}</div></div></div>`
    +`<div class="ve-ler" aria-live="polite"></div>`
    +`<a class="ve-ir" href="empresa/${r.t}.html">Ver a página de ${r.t}</a></div>`;
}
function ler(i){                                    // o quadro abaixo do grafico grande: uma compra
  const d=el.querySelector('.ve-det');if(!d)return;
  const r=POR.get(aberta),n=total();sel=Math.max(0,Math.min(n-1,i));
  const g=r['w'+prazo][sel]==='1',ac=r['r'+prazo][sel],ib=Math.round(D.ibov[prazo][sel]);
  d.querySelector('.marca').setAttribute('x',sel);
  const s=d.querySelector('.ve-grande');s.setAttribute('aria-valuenow',sel+1);s.setAttribute('aria-valuetext',`${mes(compra(sel))}: ${g?'ganhou':'perdeu'}`);
  d.querySelector('.ve-ler').innerHTML=
    `<span class="ve-quando">Comprou em <b>${mes(compra(sel))}</b>, vendeu em <b>${mes(venda(sel))}</b></span>`
    +`<span class="ve-num"><small>${r.t}</small><b class="${ac>=0?'':'ruim'}">${sinal(ac)}%</b></span>`
    +`<span class="ve-num"><small>Ibovespa</small><b class="${ib>=0?'':'ruim'}">${sinal(ib)}%</b></span>`
    +`<span class="ve-res ${g?'bom':'ruim'}">${g?'Ganhou':'Perdeu'}</span>`;
}
function lista(){
  const L=ordenar();
  const n=total();
  document.getElementById('ve-lista').innerHTML=
    `<div class="ve-l ve-cab" aria-hidden="true"><span></span><span>Empresa</span><span class="ve-p">Ganhou</span>`
    +`<span class="ve-eixo"><span>compras de ${mes(compra(0))}</span><span>até ${mes(compra(n-1))}</span></span><span class="ve-v">Vantagem típica</span><span></span></div>`
    +(L.length?L.map(linha).join(''):'<p class="ve-vazio">Nenhuma empresa deste setor tem 10 anos de cotação. Escolha outro setor.</p>');
  el.querySelector('#ve-prazo-txt').textContent=PRAZO[prazo];
  ler(n-1);
}
const setores=[...new Set(D.linhas.map(r=>r.setor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
const curtas=D.fora.filter(r=>r.motivo==='curta'),saltos=D.fora.filter(r=>r.motivo==='salto'),buracos=D.fora.filter(r=>r.motivo==='buraco');
const t=D.teste;
el.innerHTML=`<h1>Nosso ranking</h1>
<nav class="rk-vistas" aria-label="Tipo de ranking"><a href="ranking.html">Melhores notas</a><a href="vencedoras.html" aria-current="page">Vencem o Ibovespa</a>${(window.CONTA_CFG||{}).carteira?'':'<a href="carteira.html">Minha carteira</a>'}</nav>
<h2 class="ve-perg">Quantas vezes cada ação ganhou do Ibovespa?</h2>
<p class="ve-explica">Simulamos uma compra em cada mês dos últimos 10 anos, vendida <b id="ve-prazo-txt">1 ano</b> depois. Cada barra é uma compra. Toque em uma ação para ver mês a mês.</p>
<ul class="ve-leg"><li><i class="sobe"></i>ação rendeu mais</li><li><i class="desce"></i>rendeu menos</li><li><i class="ibov"></i>Ibovespa</li></ul>
<div class="ve-barra">
<fieldset class="ve-prazo"><legend>Vender depois de</legend>${[1,3,5].map(a=>`<label><input type="radio" name="ve-prazo" value="${a}"${a===1?' checked':''}><span>${PRAZO[a]}</span></label>`).join('')}</fieldset>
<label class="ve-sel">Ordenar por<select id="ve-ordem"><option value="vezes">Mais vezes</option><option value="vantagem">Maior vantagem</option></select></label>
<label class="ve-sel">Setor<select id="ve-setor"><option value="">Todos os setores</option>${setores.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label>
</div>
<div class="ve-lista" id="ve-lista"></div>
<details class="ve-como"><summary>Como calculamos</summary><ul>
<li><b>Ganhou:</b> parte das compras em que a ação rendeu mais que o Ibovespa no mesmo período. Vencer o índice não quer dizer ganhar dinheiro: se ele caiu 20% e a ação caiu 5%, ela venceu.</li>
<li><b>Vantagem típica:</b> na compra do meio (mediana), quanto a ação rendeu por ano acima ou abaixo do índice.</li>
<li><b>Barras:</b> todas as ações usam a mesma escala; o que passa dela para na borda do gráfico.</li>
<li><b>3 e 5 anos:</b> as janelas se sobrepõem muito, então mostram constância, não provas separadas.</li>
<li><b>Retorno:</b> preço ajustado por desdobramentos, mais proventos (JCP já sem imposto de renda) reinvestidos na data ex. Sem custos de corretagem.</li>
<li><b>Só entram ações com 10 anos de cotação</b> (${D.linhas.length} no ranking). Ficam de fora ${curtas.length} com história mais curta: ${curtas.map(r=>r.t).join(', ')}.</li>
${saltos.length?`<li><b>Fora até conferirmos um salto de preço</b> que não sabemos explicar: ${saltos.map(r=>`${r.t} (${dia(r.desde)})`).join(', ')}.</li>`:''}
${buracos.length?`<li><b>Fora por falta de cotação</b> em algum mês do período: ${buracos.map(r=>`${r.t} (${mes(r.desde)})`).join(', ')}.</li>`:''}
<li>Fontes: B3 (cotações), CVM (proventos) e Yahoo Finance (Ibovespa).</li></ul></details>`;
lista();
el.addEventListener('change',e=>{
  if(e.target.name==='ve-prazo')prazo=+e.target.value;
  else if(e.target.id==='ve-ordem'){ordem=e.target.value;aberta=''}
  else if(e.target.id==='ve-setor'){setor=e.target.value;aberta=''}
  else return;
  lista();
});
el.addEventListener('click',e=>{
  const b=e.target.closest('button.ve-l');if(!b)return;
  const t=b.parentNode.dataset.t,antes=b.getBoundingClientRect().top;
  aberta=aberta===t?'':t;
  el.querySelectorAll('.ve-item').forEach(i=>{const a=i.dataset.t===aberta,x=i.querySelector('.ve-det');
    i.classList.toggle('aberta',a);i.firstChild.setAttribute('aria-expanded',a);
    if(x)x.remove();if(a)i.insertAdjacentHTML('beforeend',detalhe(POR.get(t)))});
  ler(total()-1);
  scrollBy(0,b.getBoundingClientRect().top-antes);                    // a linha tocada fica no lugar quando outra, acima dela, fecha
});
function toque(e){
  const s=e.target.closest&&e.target.closest('.ve-grande');if(!s)return;
  const c=s.getBoundingClientRect();ler(Math.floor((e.clientX-c.left)/c.width*total()));
}
el.addEventListener('pointermove',toque);el.addEventListener('pointerdown',toque);
el.addEventListener('keydown',e=>{
  if(!e.target.classList||!e.target.classList.contains('ve-grande'))return;
  const passo={ArrowLeft:-1,ArrowRight:1,Home:-999,End:999}[e.key];if(passo){e.preventDefault();ler(sel+passo)}
});
})();
