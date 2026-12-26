/* Vencedoras: lista das acoes por % de janelas em que superaram o Ibovespa (dados/_vencedoras.js). */
(()=>{
const D=window.VENCEDORAS,N=D.meses.length,el=document.getElementById('vencedoras');
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mes=m=>MES[+m.slice(5)-1]+'/'+m.slice(0,4);
const dia=d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
const num=(v,c)=>v.toLocaleString('pt-BR',{minimumFractionDigits:c||0,maximumFractionDigits:c||0});
const sinal=(v,c)=>(v>0?'+':'')+num(v,c);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const ORD={p1:'Venceu (1 ano)',med:'Acima do Ibovespa',p3:'3 anos',p5:'5 anos'};
const POS=new Map(D.linhas.map((r,i)=>[r.t,i+1]));                 // posicao no ranking de 1 ano, mesmo com outra ordem ou filtro
let ordem='p1',setor='';

function faixa(r){                                                  // um retangulo por janela: verde = venceu o Ibovespa
  let p='';for(let i=0;i<N;i++)if(r.w[i]==='1'){let j=i;while(r.w[j+1]==='1')j++;p+=`M${i} 0h${j-i+1}v10h-${j-i+1}z`;i=j}
  return `<svg class="ve-faixa" data-t="${r.t}" viewBox="0 0 ${N} 10" preserveAspectRatio="none" role="img" aria-label="${r.t}: venceu ${r.v1} de ${N} janelas"><rect width="${N}" height="10" fill="#E3E8EF"/><path d="${p}" fill="#1B7F4B"/></svg>`;
}
function anos(){                                                    // marca as janelas que terminam em dezembro
  return D.meses.map((m,i)=>m.slice(5)==='12'?`<span style="left:${(i+.5)/N*100}%">${m.slice(2,4)}</span>`:'').join('');
}
function linha(r){
  const pos=POS.get(r.t);
  return `<div class="ve-l"><span class="ve-pos">${pos}º</span>`
    +`<span class="ve-emp"><a href="empresa/${r.t}.html" data-pos="${pos}">${r.t}</a><small>${esc(r.nome)}</small></span>`
    +`<span class="ve-p"><b>${num(r.p1)}%</b><small>${r.v1} de ${N}</small></span>`
    +faixa(r)
    +`<span class="ve-n"><span class="ve-rot">Acima do Ibovespa</span>${sinal(r.med,1)} p.p.</span>`
    +`<span class="ve-n"><span class="ve-rot">3 anos</span>${num(r.p3)}%</span>`
    +`<span class="ve-n"><span class="ve-rot">5 anos</span>${num(r.p5)}%</span></div>`;
}
function lista(){
  const L=D.linhas.filter(r=>!setor||r.setor===setor).sort((a,b)=>b[ordem]-a[ordem]||POS.get(a.t)-POS.get(b.t));
  const bt=k=>`<button type="button" data-o="${k}"${k===ordem?' class="on"':''}>${ORD[k]}</button>`;
  document.getElementById('ve-lista').innerHTML=
    `<div class="ve-l ve-cab"><span>#</span><span>Empresa</span><span class="ve-n">${bt('p1')}</span>`
    +`<span class="ve-eixo"><span>Janelas de 1 ano, pelo ano em que terminam</span><div class="ve-anos">${anos()}</div></span>`
    +`<span class="ve-n">${bt('med')}</span><span class="ve-n">${bt('p3')}</span><span class="ve-n">${bt('p5')}</span></div>`
    +L.map(linha).join('');
}
const setores=[...new Set(D.linhas.map(r=>r.setor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
const curtas=D.fora.filter(r=>r.motivo==='curta'),saltos=D.fora.filter(r=>r.motivo==='salto'),buracos=D.fora.filter(r=>r.motivo==='buraco');
const t=D.teste;
el.innerHTML=`<h1>Ações vencedoras</h1>
<p class="sub">Quem rendeu mais que o <b>Ibovespa</b> mais vezes nos últimos 10 anos (${mes(D.de)} a ${mes(D.ate)}). Contamos todas as janelas de 1 ano, andando de mês em mês: são ${N}. O retorno inclui os proventos reinvestidos.</p>
<div class="ve-aviso"><b>Isto é histórico, não previsão nem recomendação.</b> Testamos: o quarto das ações que mais venceu nos primeiros 5 anos venceu, em média, <b>${t.melhor}%</b> das janelas de 1 ano dos 5 anos seguintes; o quarto que menos venceu, <b>${t.pior}%</b>.</div>
<div class="ve-barra"><label>Setor<select id="ve-setor"><option value="">Todos os setores</option>${setores.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label>
<div class="ve-leg"><span><i></i>venceu o Ibovespa</span><span><i class="nao"></i>perdeu do Ibovespa</span></div></div>
<div class="ve-lista" id="ve-lista"></div>
<details class="ve-como"><summary>Como ler</summary><ul>
<li><b>Venceu (1 ano):</b> parte das ${N} janelas de 12 meses em que a ação rendeu mais que o Ibovespa. A primeira vai até ${mes(D.meses[0])} e a última até ${mes(D.ate)}. Vencer o Ibovespa não quer dizer ganhar dinheiro: se o índice caiu 20% e a ação caiu 5%, ela venceu.</li>
<li><b>Acima do Ibovespa:</b> na janela do meio (mediana), quantos pontos a ação rendeu acima do índice. Desempata a ordem.</li>
<li><b>3 anos e 5 anos:</b> a mesma conta com janelas maiores (${D.n3} e ${D.n5}). Elas se sobrepõem muito, então servem para ver constância, não como provas separadas.</li>
<li><b>Retorno:</b> preço ajustado por desdobramentos, mais proventos (JCP já sem imposto de renda) reinvestidos na data ex. Sem custos de corretagem.</li>
<li><b>Só entram ações com 10 anos de cotação</b> (${D.linhas.length} no ranking). Ficam de fora ${curtas.length} com história mais curta: ${curtas.map(r=>r.t).join(', ')}.</li>
${saltos.length?`<li><b>Fora até conferirmos um salto de preço</b> que não sabemos explicar: ${saltos.map(r=>`${r.t} (${dia(r.desde)})`).join(', ')}.</li>`:''}
${buracos.length?`<li><b>Fora por falta de cotação</b> em algum mês do período: ${buracos.map(r=>`${r.t} (${mes(r.desde)})`).join(', ')}.</li>`:''}
<li><b>Só aparecem empresas que estão na plataforma hoje.</b> Quem saiu da bolsa ou encolheu demais não está aqui, o que deixa o passado mais bonito do que foi.</li>
<li>Fontes: B3 (cotações), CVM (proventos) e Yahoo Finance (Ibovespa).</li></ul></details>`;
lista();
el.addEventListener('change',e=>{if(e.target.id==='ve-setor'){setor=e.target.value;lista()}});
el.addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(b){ordem=b.dataset.o;lista()}});

const dica=document.createElement('div');dica.className='ve-dica';dica.hidden=true;document.body.appendChild(dica);
const POR=new Map(D.linhas.map(r=>[r.t,r]));
function mostra(e){
  const s=e.target.closest&&e.target.closest('.ve-faixa');
  if(!s){dica.hidden=true;return}
  const c=s.getBoundingClientRect(),i=Math.max(0,Math.min(N-1,Math.floor((e.clientX-c.left)/c.width*N))),r=POR.get(s.dataset.t);
  dica.innerHTML=`<b>12 meses até ${mes(D.meses[i])}</b><br>${r.t}: ${sinal(r.r[i])}%<br>Ibovespa: ${sinal(D.ibov[i],1)}%<br>${r.w[i]==='1'?'Venceu o Ibovespa':'Perdeu do Ibovespa'}`;
  dica.hidden=false;
  dica.style.left=Math.max(8,Math.min(e.clientX+12,document.documentElement.clientWidth-dica.offsetWidth-8))+'px';
  dica.style.top=Math.max(8,e.clientY-dica.offsetHeight-12)+'px';
}
el.addEventListener('pointermove',mostra);el.addEventListener('pointerdown',mostra);
el.addEventListener('pointerleave',()=>dica.hidden=true);addEventListener('scroll',()=>dica.hidden=true,{passive:true});
})();
