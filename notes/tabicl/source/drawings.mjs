/* Diagrams for the TabICL post. blue = training rows and features, red = test rows and labels,
   grey = everything else. The three data charts (slope, bysize, speed) are redrawn from numbers in
   the paper: ranks are printed in its appendix, the rest was read from its vector figures. */
import fs from 'node:fs';
import {INK,MUT,LINE,RED,ORG,BLU,t,svg} from '../../../notes-build/diagram-kit.mjs';

const PALE='#e6e1db', SKY='#dfe9f3', ROSE='#f4e1de', HAIR='#e8e1da', GRN='#5d7d2c';
const n1=v=>+v.toFixed(1);
const rect=(x,y,w,h,f,st,r=2)=>`<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" fill="${f}"${st?` stroke="${st}" stroke-width="1.5"`:''}/>`;
const line=(x0,y0,x1,y1,c=LINE,w=1.5,d='')=>`<path d="M${n1(x0)} ${n1(y0)}L${n1(x1)} ${n1(y1)}" stroke="${c}" stroke-width="${w}" fill="none"${d?` stroke-dasharray="${d}"`:''}/>`;
const arrow=(x0,y0,x1,y1,c=LINE,w=1.6)=>{const d=Math.hypot(x1-x0,y1-y0),u=(x1-x0)/d,v=(y1-y0)/d;return line(x0,y0,x1-u*6,y1-v*6,c,w)+`<path d="M${n1(x1)} ${n1(y1)}l${n1(-u*9-v*4.5)} ${n1(-v*9+u*4.5)}l${n1(v*9)} ${n1(-u*9)}z" fill="${c}"/>`};
const dot=(x,y,r,f,st)=>`<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${f}"${st?` stroke="${st}" stroke-width="1.6"`:''}/>`;
const D={};

const grid=(x,y,s=20,r=5,c=4)=>{let h='';for(let j=0;j<r;j++)for(let i=0;i<c;i++)h+=rect(x+i*(s+3),y+j*(s+3),s,s,j===r-1?ROSE:SKY);return h};
const bars=(x,y,w,s=20,r=5)=>{let h='';for(let j=0;j<r;j++)h+=rect(x,y+j*(s+3),w,s,j===r-1?RED:BLU,null,3);return h};
D.squeeze=()=>{let h=t(0,16,'TabPFN: every layer works on the whole grid',{a:'start',w:600})+t(500,16,'TabICL: squeeze each row, then compare rows',{a:'start',w:600});
  [0,150,300].forEach((x,k)=>{h+=grid(x,44);if(k<2)h+=arrow(x+100,100,x+142,100)});
  h+=t(195,190,'rows × columns, layer after layer',{f:MUT})+grid(500,44)+arrow(600,100,642,100)+bars(652,44,34)+arrow(696,100,738,100);
  for(let j=0;j<5;j++)h+=rect(748,44+j*23,34,20,j===4?RED:BLU,null,3);
  for(const [a,b] of [[0,1],[1,2],[0,2],[2,3],[1,3],[0,3]])h+=`<path d="M782 ${54+a*23}C${800+(b-a)*14} ${54+a*23} ${800+(b-a)*14} ${54+b*23} 782 ${54+b*23}" fill="none" stroke="${BLU}" stroke-width="1.4"/>`;
  for(const a of [0,1,2,3])h+=`<path d="M786 ${146}C${860+(3-a)*14} 146 ${860+(3-a)*14} ${54+a*23} 786 ${54+a*23}" fill="none" stroke="${RED}" stroke-width="1.4"/>`;
  return svg(200,'Left: TabPFN keeps a grid of rows and columns through all layers. Right: TabICL turns each row of the grid into a single vector, and only then lets rows attend to each other.',
    h+t(669,190,'one vector per row',{f:MUT})+t(830,190,'the costly part is small',{f:MUT}));};

D.induced=()=>{const L=6,y=i=>50+i*32;let h=t(0,16,'Everybody asks everybody',{a:'start',w:600})+t(500,16,'Through a few messengers',{a:'start',w:600});
  for(let i=0;i<L;i++)for(let j=0;j<L-1;j++)h+=line(130,y(i),320,y(j),i===L-1?'#d9b3ae':'#b9cbe0',1.1);
  const M=[98,162];for(let i=0;i<L-1;i++)for(const m of M)h+=line(560,y(i),700,m,'#b9cbe0',1.3);for(let i=0;i<L;i++)for(const m of M)h+=line(700,m,840,y(i),i===L-1?'#d9b3ae':'#b9cbe0',1.3);
  for(let i=0;i<L;i++){const q=i===L-1,f=q?ROSE:SKY,s=q?RED:BLU;h+=dot(130,y(i),10,f,s)+dot(320,y(i),10,f,s)+dot(560,y(i),10,f,s)+dot(840,y(i),10,f,s)}
  for(const m of M)h+=rect(686,m-14,28,28,'#f3dfc9',ORG,5);
  return svg(262,'Left: every cell attends to every training cell. Right: two messengers first collect from the training cells, then every cell reads from the two messengers. The test cell only reads, it is never collected from.',
    h+t(116,y(5)+5,'test cell',{a:'end',f:RED})+t(546,y(5)+5,'test cell',{a:'end',f:RED})+t(116,y(0)+5,'training cells',{a:'end',f:BLU})+t(546,y(0)+5,'training cells',{a:'end',f:BLU})+
    t(225,250,'n × n questions',{f:MUT})+t(630,250,'1. collect',{f:MUT})+t(770,250,'2. hand out',{f:MUT})+t(700,72,'k messengers',{f:ORG,w:600}));};

D.shapes=()=>{const W=200,H=88;const curve=(ox,f,name,sub)=>{let m=0,v=[];for(let i=0;i<=80;i++){const q=f(-4+i/10);v.push(q);m=Math.max(m,q)}
    return `<path d="M${ox} 130`+v.map((q,i)=>`L${n1(ox+i/80*W)} ${n1(130-q/m*H)}`).join('')+`L${ox+W} 130z" fill="${SKY}" stroke="${BLU}" stroke-width="2"/>`+t(ox+W/2,156,name,{w:600})+t(ox+W/2,177,sub,{f:MUT})};
  const g=x=>Math.exp(-x*x/2);
  return svg(188,'Four shapes a column of numbers can have: symmetric, skewed to one side, with light tails, and with heavy tails.',
    curve(0,g,'Symmetric','skewness near 0')+curve(247,x=>x>-3?(x+3)**1.4*Math.exp(-(x+3)*1.05):0,'Leaning to one side','high skewness')+curve(493,x=>1/(1+Math.exp((Math.abs(x)-2.2)*7)),'Light tails','low kurtosis')+curve(740,x=>1/(1+(x*2.2)**2)**1.25,'Heavy tails','high kurtosis'));};

/* Two rows with the same numbers in a different order, without and with positions. */
D.bags=()=>{const names=['tea','coffee','juice','milk'],P=[['Ann',[5,1,3,2]],['Ben',[1,5,2,3]]],C={1:'#dfe9f3',2:'#b9cfe5',3:'#86add2',5:BLU};
  const chip=(x,y,v,p)=>rect(x-17,y-17,34,34,C[v],null,5)+t(x,y+5.5,v,{w:600,f:v===5?'#fff':INK})+(p?dot(x-16,y-16,9.5,ORG)+t(x-16,y-11.8,p,{s:12,w:700,f:'#fff'}):'');
  const vec=(x,y,q)=>q.map((o,i)=>`<rect x="${x+i*17}" y="${y-13}" width="15" height="26" rx="2" fill="${RED}" opacity="${o}"/>`).join('');
  const same=[.25,.8,.45,1,.3,.6,.9,.2],V=[[same,same],[[.9,.3,1,.4,.2,.75,.3,.6],[.2,.7,.35,.85,1,.25,.6,.95]]];
  const panel=(y0,pos)=>{let h=t(0,y0,pos?'With positions':'Without positions',{a:'start',w:600,s:16});names.forEach((n,i)=>h+=t(96+i*52,y0+28,n,{f:MUT,s:14}));
    P.forEach(([who,v],r)=>{const y=y0+60+r*56;h+=t(0,y+5,who,{a:'start',w:600});v.forEach((q,i)=>h+=chip(96+i*52,y,q));
      h+=arrow(292,y,338,y)+rect(354,y-23,228,46,'#faf7f2','#cfc6bc',23);
      v.map((q,i)=>[q,i+1]).sort((a,b)=>a[0]-b[0]).forEach(([q,i],k)=>h+=chip(394+k*50,y,q,pos?i:0));
      h+=arrow(598,y,644,y)+vec(660,y,V[pos][r])});
    return h+t(824,y0+93,pos?'≠':'=',{s:30,w:600,f:pos?BLU:RED})+t(850,y0+84,pos?'different':'the same',{a:'start',w:600,f:pos?BLU:RED})+t(850,y0+102,pos?'vectors':'vector',{a:'start',w:600,f:pos?BLU:RED})};
  return svg(362,'Ann rates tea 5, coffee 1, juice 3 and milk 2. Ben rates tea 1, coffee 5, juice 2 and milk 3. Without positions, both become the same bag of numbers and get the same vector. With positions, each number keeps the index of its column, and the vectors differ.',
    panel(16,0)+line(0,180,940,180,HAIR,1.4)+panel(212,1)+t(174,170,'the row',{f:MUT,s:14})+t(468,170,'what attention sees: a bag',{f:MUT,s:14})+t(727,170,'the row vector',{f:MUT,s:14}));};

D.rope=()=>{const w=[0,1,2].map(i=>1/100000**(2*i/16)),names=['Pair 1|turns fast','Pair 2|turns slower','Pair 3|hardly turns'],C=[BLU,ORG,'#8d847b'],F=[SKY,'#f3dfc9',PALE];
  let h=t(0,45,'One vector',{a:'start',w:600})+t(0,64,'16 numbers',{a:'start',f:MUT});
  for(let i=0;i<16;i++){const k=i>>1,x=176+i*42+k*6;h+=rect(x,30,38,38,F[k]||'#fff',C[k]||'#cfc6bc',3)+t(x+19,55,`x${'₁₂₃₄₅₆₇₈₉'[i]||'₁'+'₀₁₂₃₄₅₆'[i-9]}`,{f:C[k]||'#a89d92',w:600});if(!(i&1))h+=t(x+40,20,k<3?`pair ${k+1}`:k===7?'pair 8':'',{f:C[k]||'#a89d92',s:14})}
  for(let p=1;p<=7;p++)h+=t(200+(p-1)*112,112,`position ${p}`,{f:MUT});
  names.forEach((s,r)=>{const y=156+r*76;h+=s.split('|').map((l,i)=>t(0,y+(i?14:-5),l,{a:'start',w:i?400:600,f:i?MUT:C[r]})).join('');
    for(let p=1;p<=7;p++){const x=200+(p-1)*112,a=p*w[r];h+=dot(x,y,27,'#fff','#cfc6bc')+line(x,y,x+27,y,'#cfc6bc',1.3,'3 3')+arrow(x,y,x+25*Math.cos(a),y-25*Math.sin(a),C[r],2.4)}});
  return svg(348,'Top: one vector of 16 numbers, cut into 8 pairs of neighbours. Below: dials showing how the first three pairs are turned at positions 1 to 7. The first pair turns by 57 degrees per position, the second by 14, the third by 3.',h);};

D.stages=()=>{const X=v=>250+(Math.log10(v)-3)*(660/Math.log10(700)),y=[58,98,138,196,236];let h='';
  for(const v of [1000,10000,100000,500000])h+=line(X(v),34,X(v),254,HAIR,1.4)+t(X(v),276,v.toLocaleString('en'),{s:14,f:MUT});
  const lab=(i,s,sub)=>t(0,y[i]+5,s,{a:'start',w:600})+t(118,y[i]+5,sub,{a:'start',f:MUT});
  h+=lab(0,'Stage 1','160,000 steps')+lab(1,'Stage 2','2,000 steps')+lab(2,'Stage 3','50 steps')+lab(3,'Benchmark','test of accuracy')+lab(4,'Capacity','test of memory');
  h+=dot(X(1024),y[0],8,BLU)+rect(X(1000),y[1]-8,X(40000)-X(1000),16,BLU,null,4)+rect(X(40000),y[2]-8,X(60000)-X(40000),16,BLU,null,3)+rect(X(1000)-20,y[3]-8,X(100000)-X(1000)+20,16,'#8d847b',null,4)+dot(X(500000),y[4],8,ORG);
  return svg(300,'Table sizes used at each point. Stage 1: 1,024 rows. Stage 2: 1,000 to 40,000. Stage 3: 40,000 to 60,000. The accuracy benchmark goes up to about 100,000 training rows. The memory test uses 500,000.',
    t(X(1000),20,'rows per table',{a:'start',f:MUT})+h+line(0,167,930,167,HAIR,1.4)+t(X(1024)+16,y[0]+5,'82 million tables',{a:'start',f:MUT})+t(X(40000)+10,y[1]+5,'1 million tables',{a:'start',f:MUT})+t(X(60000)+10,y[2]+5,'26,000 tables',{a:'start',f:MUT}));};

D.classes=()=>{const xs=[150,300,450,700],yb=120,yc=214;const nd=(x,y,s,on)=>rect(x-52,y-17,104,34,on?ROSE:'#fff',on?RED:'#a89d92',6)+t(x,y+5.5,s,{w:on?600:400,f:on?RED:INK});let h='';
  xs.forEach((x,i)=>{h+=line(425,45,x,yb-17,i===2?RED:'#a89d92',i===2?2.6:1.3)});
  const cx=[300,430,560,740];cx.forEach((x,i)=>{h+=line(450,yb+17,x,yc-17,i===1?RED:'#a89d92',i===1?2.6:1.3)});
  h+=nd(425,28,'1 to 100',1);xs.forEach((x,i)=>h+=nd(x,yb,['1 to 10','11 to 20','21 to 30','91 to 100'][i],i===2));cx.forEach((x,i)=>h+=nd(x,yc,['class 21','class 22','class 23','class 30'][i],i===1));
  h+=t(575,yb+5,'…')+t(650,yc+5,'…')+t(456,82,'0.8',{f:RED,w:700,a:'start'})+t(424,172,'0.9',{f:RED,w:700,a:'end'});
  return svg(240,'A tree for 100 classes. The first level chooses one of ten groups, the second chooses a class within the group. The probability of class 22 is 0.8 times 0.9, which is 0.72.',
    h+t(806,yb-8,'first: which group?',{a:'start',f:MUT,s:14.5})+t(806,yc-8,'then: which class',{a:'start',f:MUT,s:14.5})+t(806,yc+11,'within the group?',{a:'start',f:MUT,s:14.5})+t(20,yc-8,'P(class 22)',{a:'start',w:600,f:RED})+t(20,yc+13,'= 0.8 × 0.9 = 0.72',{a:'start',w:600,f:RED}));};

/* Average accuracy rank on small (at most 10,000 rows, 116 datasets) and large (53 datasets) tables. Paper, Fig. I.4 and I.5. */
D.slope=()=>{const S=[['TabPFN v2',5.07,11.94,ORG],['TabICL',6.27,8.64,BLU],['ModernNCA',10.31,8.51,0],['CatBoost',10.76,9.68,GRN],['TabR',10.76,6.79,0],['RealMLP',11.14,7.17,0],['TabM',11.34,7.60,0]];
  const Y=v=>48+(v-4.6)*37,x0=290,x1=650;let h=line(x0,34,x0,318,'#cfc6bc')+line(x1,34,x1,318,'#cfc6bc');
  const left={ModernNCA:-9,CatBoost:-9,TabR:8,RealMLP:11,TabM:21},right={TabICL:9,ModernNCA:-7};
  for(const [n,a,b,c] of S){const k=c||'#a89d92',f=c||MUT,w=c?600:400;h+=line(x0,Y(a),x1,Y(b),k,c?3:1.8)+dot(x0,Y(a),c?5.5:4,k)+dot(x1,Y(b),c?5.5:4,k)+t(x0-14,Y(a)+5+(left[n]||0),`${n}  ${a.toFixed(1)}`,{a:'end',f,w})+t(x1+14,Y(b)+5+(right[n]||0),`${b.toFixed(1)}  ${n}`,{a:'start',f,w})}
  return svg(360,'Average accuracy rank on small and on large tables. TabPFN v2 falls from 5.1 to 11.9. TabICL goes from 6.3 to 8.6. TabR, RealMLP, TabM and ModernNCA improve and end up ahead of TabICL on large tables.',
    t(x0,18,'116 small tables',{w:600})+t(x1,18,'53 large tables',{w:600})+h+t(x0,350,'up to 10,000 rows',{f:MUT})+t(x1,350,'more than 10,000 rows',{f:MUT})+t(12,60,'better ↑',{a:'start',f:MUT}));};

/* Paper, Fig. 7: medians and 10% to 90% bands of the fitted rank, read from the vector figure. */
D.bysize=()=>{const N=[740,1000,1700,3000,5500,10000,17000,30000,50000,80000,110000,150000];
  const S={ModernNCA:['#a89d92',[10.73,10.7,10.72,10.68,9.67,8.65,9.33,9.89,8.24,6.9,5.97,4.97]],
    CatBoost:[GRN,[13.82,13.01,11.59,10.06,9.38,8.77,9.69,10.55,9.4,8.05,7.2,6.36],[11.41,11.21,10.48,8.55,8.44,7.09,8.2,8.03,7.67,5.86,4.13,2.32],[16.41,14.93,12.66,11.7,10.4,10.48,11.09,13.41,11.05,10.65,10.97,11.22]],
    'TabPFN v2':[ORG,[5.6,5.29,4.78,4.23,5.1,6.01,7.9,10.04,14.35,18.42,21.23,23.88],[3.88,4.06,4.01,2.99,4.27,4.39,6.41,6.82,12.44,16.42,18.48,20.29],[7.63,6.85,5.67,5.48,6,7.69,9.57,13.05,16.29,20.32,23.52,26.89]],
    TabICL:[BLU,[4.95,5.37,6.18,7,6.62,6.29,7.04,7.84,9.41,10.82,11.8,12.77],[2.82,3.82,5.34,5.62,5.75,4.6,5.77,5.61,7.8,8.67,8.81,8.8],[7.2,6.99,7.06,8.45,7.51,7.96,8.25,10.25,11.1,13.3,15.18,17.11]]};
  const X=v=>60+(Math.log10(v)-Math.log10(740))/(Math.log10(150000)-Math.log10(740))*700,Y=v=>30+v*10.4;let h='';
  for(const r of [1,10,20,30])h+=line(60,Y(r),760,Y(r),HAIR,1.4)+t(48,Y(r)+5,r,{a:'end',s:14,f:MUT});
  for(const v of [1000,10000,100000])h+=line(X(v),Y(30),X(v),Y(30)+6,LINE)+t(X(v),Y(30)+24,v.toLocaleString('en'),{s:14,f:MUT});
  const p=a=>N.map((v,i)=>`${n1(X(v))} ${n1(Y(a[i]))}`);
  for(const [c,m,lo,hi] of Object.values(S))if(lo)h+=`<path d="M${p(lo).join('L')}L${p(hi).reverse().join('L')}z" fill="${c}" opacity=".13"/>`;
  for(const [k,[c,m]] of Object.entries(S))h+=`<path d="M${p(m).join('L')}" fill="none" stroke="${c}" stroke-width="${k==='ModernNCA'?2:3}"/>`+t(772,Y(m[11])+5+({ModernNCA:-4,CatBoost:4}[k]||0),k,{a:'start',f:k==='ModernNCA'?MUT:c,w:600});
  return svg(392,'Rank against table size. TabICL and TabPFN v2 are best up to about 10,000 rows. On the largest tables TabPFN v2 falls to rank 24. TabICL slowly falls to 13, while CatBoost and ModernNCA improve to 6 and 5.',
    t(60,16,'rank among all methods, 1 is best',{a:'start',f:MUT,s:14})+h+t(410,Y(30)+46,'rows in the table',{f:MUT,s:14}));};

/* Paper, Fig. 6: 157 datasets, read from the vector figure. */
const SPEED=JSON.parse(fs.readFileSync(new URL('./speed.json',import.meta.url)));
D.speed=()=>{const X=v=>70+(Math.log10(v)-3.7)/(6.5-3.7)*820,Y=v=>250-Math.log10(v)/Math.log10(12)*220;let h='';
  for(const s of [1,2,5,10])h+=line(70,Y(s),890,Y(s),HAIR,1.4)+t(58,Y(s)+5,`${s}×`,{a:'end',s:14,f:MUT});
  for(const v of [10000,100000,1000000])h+=line(X(v),250,X(v),256,LINE)+t(X(v),274,v.toLocaleString('en'),{s:14,f:MUT});
  for(const [c,s] of SPEED)h+=dot(X(c),Y(s),4.2,BLU).replace('/>',' opacity=".55"/>');
  const f=c=>10**(-.8085+.2569*Math.log10(c));
  return svg(306,'Speed-up of TabICL over TabPFN v2 on 157 datasets. It grows from about 1.5 times at 10,000 cells to about 5 times at a million cells.',
    t(70,16,'how many times faster than TabPFN v2',{a:'start',f:MUT,s:14})+h+line(X(6000),Y(f(6000)),X(2500000),Y(f(2500000)),RED,2,'7 5')+t(480,298,'cells in the table (rows × columns)',{f:MUT,s:14}));};

/* The picture on the Paper notes tab. */
D.card=()=>{let h=grid(14,34,24,5,4)+arrow(132,99,176,99,LINE,2)+bars(188,34,44,24)+arrow(244,99,288,99,LINE,2)+bars(300,34,44,24);
  for(const [a,b] of [[0,1],[1,2],[2,3],[0,2],[1,3],[0,3]])h+=`<path d="M346 ${46+a*27}C${362+(b-a)*13} ${46+a*27} ${362+(b-a)*13} ${46+b*27} 346 ${46+b*27}" fill="none" stroke="${BLU}" stroke-width="1.6"/>`;
  for(const a of [0,1,2,3])h+=`<path d="M348 154C${412+(3-a)*13} 154 ${412+(3-a)*13} ${46+a*27} 348 ${46+a*27}" fill="none" stroke="${RED}" stroke-width="1.6"/>`;
  return `<svg viewBox="0 0 460 210" role="img" aria-label="Each row of a table is squeezed into one vector, and then the rows attend to each other">${h}${t(66,192,'the table',{f:MUT})}${t(210,192,'one vector per row',{f:MUT})}${t(350,192,'compare rows',{f:MUT})}</svg>`;};
export default D;
