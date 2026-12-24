/* Diagrams for the TabPFN post, redrawn from the talk.
   blue = features and training rows, red = the target or what is predicted, grey = everything else. */
import {INK,MUT,LINE,RED,BLU,t,svg} from '../../../notes-build/diagram-kit.mjs';

const PALE='#e6e1db', SKY='#dfe9f3', ROSE='#f4e1de';
const box=(x,y,w,h,s,o={})=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r??5}" fill="${o.fill||PALE}" stroke="${o.st||'none'}" stroke-width="${o.sw||1.6}"${o.dash?' stroke-dasharray="5 4"':''}/>`+
  s.split('|').map((l,i,a)=>t(x+w/2,y+h/2+5.5-(a.length-1)*9+i*18,l,{w:o.w||400,f:o.f||INK,s:o.s})).join('');
/* arrow from (x0,y0) to (x1,y1), stopping "gap" short of the end */
const arrow=(x0,y0,x1,y1,o={})=>{const d=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/d,uy=(y1-y0)/d,g=o.gap||0,s=o.start||0,ax=x1-ux*g,ay=y1-uy*g,c=o.c||LINE;
  const head=(px,py,vx,vy)=>`<path d="M${(px).toFixed(1)} ${(py).toFixed(1)}l${(-vx*9-vy*4.5).toFixed(1)} ${(-vy*9+vx*4.5).toFixed(1)}l${(vy*9).toFixed(1)} ${(-vx*9).toFixed(1)}z" fill="${c}"/>`;
  return `<path d="M${(x0+ux*s).toFixed(1)} ${(y0+uy*s).toFixed(1)}L${(ax-ux*6).toFixed(1)} ${(ay-uy*6).toFixed(1)}" stroke="${c}" stroke-width="${o.w||1.6}" fill="none"${o.dash?' stroke-dasharray="4 4"':''}/>`+head(ax,ay,ux,uy)+(o.both?head(x0+ux*s,y0+uy*s,-ux,-uy):'')};
const node=(x,y,s='',o={})=>`<circle cx="${x}" cy="${y}" r="${o.r||17}" fill="${o.fill||'#fff'}" stroke="${o.st||LINE}" stroke-width="1.8"/>`+(s?t(x,y+5.5,s,{w:600,f:o.f||INK,s:o.s||15.5,i:o.i}):'');
const D={};

D.icl=()=>{const pair=(x,a,b,w)=>box(x,0,w,38,`${a} → ${b}`,{fill:SKY});
  const rowOf=(y,label,ps,q,note)=>`<g transform="translate(0 ${y})">`+label.split('|').map((l,i,a)=>t(0,24+(i-(a.length-1)/2)*18,l,{a:'start',w:600})).join('')+
    ps.map(([a,b],i)=>pair(130+i*168,a,b,152)).join('')+box(634,0,130,38,`${q} → ?`,{fill:'#fff',st:RED,f:RED,w:600})+arrow(770,19,812,19)+box(812,0,128,38,note,{fill:ROSE,f:RED,w:600})+'</g>';
  return svg(178,'Top: Hund to dog, Katze to cat, Vogel to bird, then Pferd to a question mark, answered with horse. Bottom: three labelled rows of a table, then a row without a label, answered with a distribution over y.',
    `<path d="M130 26V18H618V26" fill="none" stroke="${LINE}"/>`+t(374,12,'context: examples of the task',{f:MUT})+t(699,12,'query',{f:MUT})+t(876,12,'answer',{f:MUT})+
    rowOf(38,'Language|model',[['Hund','dog'],['Katze','cat'],['Vogel','bird']],'Pferd','horse')+
    rowOf(118,'TabPFN',[['x₁','y₁'],['x₂','y₂'],['x₃','y₃']],'x₄','p(y₄)'));};

D.graphs=()=>{const g=(ox,nodes,edges)=>edges.map(([a,b])=>arrow(ox+nodes[a][0],nodes[a][1],ox+nodes[b][0],nodes[b][1],{start:16,gap:17})).join('')+nodes.map(([x,y])=>node(ox+x,y,'',{r:15,st:BLU})).join('');
  return svg(296,'Three causal graphs of growing size. The prior gives simpler graphs a higher probability.',
    g(60,[[60,190],[34,120],[0,48],[80,48]],[[0,1],[1,2],[1,3]])+
    g(360,[[30,190],[120,190],[0,120],[80,120],[160,120],[80,48]],[[0,2],[1,3],[1,4],[2,5],[3,5]])+
    g(660,[[50,190],[140,190],[0,130],[95,130],[190,130],[0,70],[95,70],[190,70],[95,18]],[[0,2],[0,3],[1,3],[1,4],[2,5],[2,6],[3,6],[4,6],[4,7],[5,8],[6,8],[7,8]])+
    `<path d="M20 226H920L20 250z" fill="${BLU}"/><path d="M20 282H920V258z" fill="#8d847b"/>`+t(34,241,'more likely under the prior',{a:'start',f:'#fff',w:600,s:14})+t(906,277,'more complex',{a:'end',f:'#fff',w:600,s:14}));};

const table=(x,y,rows,o={})=>{const w=o.w||62,h=o.h||32;return ['x₁','x₂','y'].map((c,i)=>t(x+i*w+w/2,y-10,c,{w:600,f:i===2?RED:BLU})).join('')+
  rows.map((r,j)=>r.map((v,i)=>`<rect x="${x+i*w}" y="${y+j*h}" width="${w}" height="${h}" fill="${i===2?(v==='?'?'#fff':ROSE):SKY}" stroke="#fff" stroke-width="2"/>`+(v==='?'?`<rect x="${x+i*w+2}" y="${y+j*h+2}" width="${w-4}" height="${h-4}" fill="none" stroke="${RED}" stroke-width="1.6" stroke-dasharray="4 3"/>`:'')+t(x+i*w+w/2,y+j*h+h/2+5,v,{f:v==='?'?RED:INK,w:v==='?'?700:400})).join('')).join('');};
const small=(ox,oy)=>{const n={e1:[40,170],e2:[130,170],y:[0,95],a:[85,95],b:[170,95],x2:[85,20]};const E=[['e1','y'],['e2','a'],['e2','b'],['y','x2'],['a','x2']];
  return `<g transform="translate(${ox} ${oy})">`+E.map(([p,q])=>arrow(...n[p],...n[q],{start:18,gap:19})).join('')+node(...n.e1,'ε₁',{fill:PALE})+node(...n.e2,'ε₂',{fill:PALE})+node(...n.y,'y',{fill:ROSE,st:RED,f:RED})+node(...n.a,'x₁',{fill:SKY,st:BLU,f:BLU})+node(...n.b)+node(...n.x2,'x₂',{fill:SKY,st:BLU,f:BLU})+'</g>';};
D.readoff=()=>svg(236,'Noise enters at the two root nodes, flows through the graph, and the values at the nodes marked x1, x2 and y become one row of the table. Repeating it n times gives the table.',
  small(70,28)+t(160,232,'noise goes in at the roots',{f:MUT})+arrow(300,110,470,110,{w:2})+t(385,92,'one pass = one row')+t(385,134,'repeat n times',{f:MUT})+
  table(500,46,[['1.2','6.1','3.0'],['8.9','9.1','3.1'],['1.0','2.9','6.7'],['33.3','2.2','?']],{w:78,h:36})+
  `<path d="M746 48h8v106h-8" fill="none" stroke="${LINE}"/>`+t(764,96,'labels stay visible:',{a:'start'})+t(764,115,'the context',{a:'start',w:600,f:BLU})+t(764,172,'label hidden:',{a:'start'})+t(764,191,'to be predicted',{a:'start',w:600,f:RED}));

D.messy=()=>{const W=230,H=160,Y0=196,X=(o,v)=>o+v*W,Y=v=>Y0-v*H,F=(x,a,b)=>1-(1-x**a)**b;
  const frame=(o,s)=>`<path d="M${o} ${Y0-H}V${Y0}H${o+W}" fill="none" stroke="${LINE}" stroke-width="1.4"/>`+t(o,18,s,{a:'start',w:600});
  const curve=(o,a,b,c)=>{let d='';for(let i=0;i<=60;i++){const x=i/60;d+=(i?'L':'M')+X(o,x).toFixed(1)+' '+Y(F(x,a,b)).toFixed(1)}return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.4"/>`};
  const steps=[0,.18,.33,.61,.8,1],o2=350,o3=700;let st='';for(let i=0;i<5;i++){st+=`<path d="M${X(o2,steps[i])} ${Y(i/4.4)}H${X(o2,steps[i+1])}" stroke="${RED}" stroke-width="3"/>`}
  const miss=new Set([3,9,16,18]);let cells='';for(let j=0;j<5;j++)for(let i=0;i<5;i++){const k=j*5+i,m=miss.has(k);cells+=`<rect x="${o3+i*46}" y="${36+j*32}" width="44" height="30" fill="${m?'#fff':SKY}" stroke="${m?RED:'none'}" stroke-dasharray="4 3"/>`}
  return svg(236,'Left: three curves that bend a feature between 0 and 1. Middle: a staircase that rounds a feature into five buckets. Right: a table with single cells removed at random.',
    frame(0,'Warp')+curve(0,.5,.5,BLU)+curve(0,5,1,RED)+curve(0,2,5,'#8d847b')+t(115,222,'feature before',{f:MUT,s:14})+
    frame(o2,'Round into buckets')+st+t(o2+115,222,'feature before',{f:MUT,s:14})+t(o3,18,'Remove values at random',{a:'start',w:600})+cells+t(o3+115,222,'each cell on its own',{f:MUT,s:14}));};

D.bins=()=>{const N=12,phi=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI);const inv=p=>{let a=-5,b=5;for(let i=0;i<60;i++){const m=(a+b)/2;let s=0;for(let k=0;k<200;k++){const x=-6+(m+6)*(k+.5)/200;s+=phi(x)*(m+6)/200}s<p?a=m:b=m}return(a+b)/2};
  const B=[-2.9,...Array.from({length:N-1},(_,i)=>inv((i+1)/N)),2.9];const X=(o,v)=>o+(v+3)*(400/6),Y=(v,s)=>206-v*s;
  let l='',r='';for(let i=0;i<N;i++){const h=1/N/(B[i+1]-B[i]);l+=`<rect x="${X(10,B[i])}" y="${Y(h,390)}" width="${X(10,B[i+1])-X(10,B[i])-1}" height="${206-Y(h,390)}" fill="${SKY}" stroke="${BLU}"/>`}
  const p=[.015,.05,.17,.21,.09,.03,.03,.05,.12,.15,.065,.02],tot=p.reduce((a,b)=>a+b),o=520;
  for(let i=1;i<N-1;i++){const h=p[i]/tot/(B[i+1]-B[i]);r+=`<rect x="${X(o,B[i])}" y="${Y(h,190)}" width="${X(o,B[i+1])-X(o,B[i])-1}" height="${206-Y(h,190)}" fill="${ROSE}" stroke="${RED}"/>`}
  const tail=(b,dir,w)=>{let d=`M${X(o,b)} 206V${Y(w,190)}`;for(let k=0;k<=30;k++){const z=k/30*1.6;d+=`L${(X(o,b+dir*z)).toFixed(1)} ${Y(w*Math.exp(-z*z/(2*.36)),190).toFixed(1)}`}return `<path d="${d}V206z" fill="${ROSE}" stroke="${RED}"/>`};
  return svg(252,'Left: twelve bins under a bell-shaped target, narrow in the middle and wide at the edges, each holding the same share. Right: a prediction as bars over the same bins, with two peaks and a smooth half-normal tail on each side.',
    t(10,18,'The bins: each holds the same share of the synthetic targets',{a:'start',w:600})+l+`<path d="M10 206H410" stroke="${LINE}"/>`+t(210,236,'target, standardised',{f:MUT,s:14})+
    t(o,18,'A prediction: one probability per bin',{a:'start',w:600})+r+tail(B[1],-1,.06)+tail(B[N-1],1,.08)+`<path d="M${o} 206H${o+400}" stroke="${LINE}"/>`+t(o+200,236,'target, standardised',{f:MUT,s:14}));};

D.oneway=()=>{const y=[40,88,136],T=[206,254];const train=y.map((v,i)=>box(330,v-17,170,34,`training row ${i+1}`,{fill:SKY})).join(''),test=T.map((v,i)=>box(330,v-17,170,34,`test row ${i+1}`,{fill:ROSE})).join('');
  const arc=(a,b,x,dx,c,both)=>`<path d="M${x} ${a}C${x+dx} ${a} ${x+dx} ${b} ${x+(dx>0?8:-8)} ${b}" fill="none" stroke="${c}" stroke-width="1.7"/>`+`<path d="M${x} ${b}l${dx>0?10:-10} -4.5v9z" fill="${c}"/>`+(both?`<path d="M${x} ${a}l${dx>0?10:-10} -4.5v9z" fill="${c}"/>`:'');
  return svg(286,'Training rows attend to each other in both directions. Each test row attends to all training rows. No training row attends to a test row, and test rows do not attend to each other.',
    train+test+arc(40,88,326,-34,BLU,1)+arc(88,136,326,-34,BLU,1)+arc(40,136,326,-78,BLU,1)+
    [40,88,136].map((v,i)=>arc(206,v,504,44+i*-8+16,RED)).join('')+[40,88,136].map((v,i)=>arc(254,v,504,96+i*-10,RED)).join('')+
    t(236,84,'training rows see|'.split('|')[0],{a:'end',f:BLU,w:600})+t(236,103,'each other',{a:'end',f:BLU,w:600})+
    t(604,176,'test rows see the training rows,',{a:'start',f:RED,w:600})+t(604,196,'and nothing else',{a:'start',f:RED,w:600})+t(604,40,'nothing here depends on the test rows,',{a:'start',f:MUT})+t(604,59,'so it can be computed once and kept',{a:'start',f:MUT}));};

D.heads=()=>{const H=6,cell=(x,y,f,st,o=1)=>`<rect x="${x}" y="${y}" width="34" height="34" rx="4" fill="${f}" stroke="${st}" stroke-width="1.6" opacity="${o}"/>`;
  const panel=(ox,title,c,first)=>{let s=t(ox,18,title,{a:'start',w:600,f:c})+t(ox,68,'keys, values',{a:'start'})+t(ox,168,'queries',{a:'start'});for(let i=0;i<H;i++){const x=ox+110+i*46,on=!first||i===0;s+=cell(x,45,on?SKY:'#fff',on?BLU:'#cfc6bc',on?1:.8)+cell(x,145,first?ROSE:SKY,first?RED:BLU)+arrow(x+17,145,(first?ox+110:x)+17,81,{c:first?RED:BLU,gap:1})}return s};
  return svg(226,'Left: between training rows, each of six heads uses its own keys and values. Right: from test rows, all six heads use the keys and values of the first head, and only those are kept in memory.',
    panel(0,'Training row to training row',BLU,0)+panel(500,'Test row to training row',RED,1)+t(110,206,'six heads, six sets of keys and values',{a:'start',f:MUT})+t(610,206,'six heads, one set: only this one is stored',{a:'start',f:MUT}));};

D.sizes=()=>{const a=.95,b=8,X=v=>40+(v-1)*(860/159);let d='',m=0;const f=v=>{const z=Math.max((v-1)/159,.0025);return z**(a-1)*(1-z)**(b-1)};const M=f(1);
  for(let v=1;v<=160;v++)d+=(v===1?'M':'L')+X(v).toFixed(1)+' '+(186-f(v)/M*150).toFixed(1);const mean=1+159*a/(a+b);
  return svg(236,'The number of features per synthetic table. Most tables have few features; the average is about 18 and the maximum 160.',
    `<path d="${d}V186H40z" fill="${SKY}" stroke="${BLU}" stroke-width="2"/><path d="M40 186H905" stroke="${LINE}"/>`+[1,40,80,120,160].map(v=>t(X(v),208,v,{s:14,f:MUT})).join('')+t(470,230,'features per synthetic table',{s:14,f:MUT})+
    `<path d="M${X(mean)} 26V186" stroke="${RED}" stroke-dasharray="5 4" stroke-width="1.6"/>`+t(X(mean)+10,38,`average: about ${Math.round(mean)} features`,{a:'start',f:RED,w:600}));};

/* The picture on the Paper notes tab. */
D.card=()=>`<svg viewBox="0 0 460 210" role="img" aria-label="A small causal graph produces a made-up table with one label hidden">${small(26,14)}${arrow(222,104,268,104,{w:2})}${table(282,42,[['1.2','6.1','3.0'],['8.9','9.1','3.1'],['1.0','2.9','6.7'],['33.3','2.2','?']],{w:58,h:34})}</svg>`;
export default D;
