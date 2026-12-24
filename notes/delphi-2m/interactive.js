/* The two interactive figures of the Delphi-2M post: the race between clocks, and the loss. */
{
const $=i=>document.getElementById(i), q=s=>document.querySelector(s);
const C=[["No event",.20],["Hypertension",.04],["Diabetes",.01]], L=.25, MAX=20, MED=Math.LN2/L;
const RED="#7a1f1f", GREY="#80756c", HAIR="#e8e1da";
const f1=x=>x<19.95?x.toFixed(1):Math.round(x).toLocaleString("en"), pc=p=>p.toFixed(p<9.95&&p>0?1:0)+"%";
/* ---------- figure: the race ---------- */
let last,win,sum,n,hist;
const first=()=>{last=[3.1,1.4,11.5];win=[[0,1,0],[0,0,0]];sum=1.4;n=1;hist=Array(11).fill(0);hist[0]=1};
const run=m=>{for(let i=0;i<m;i++){last=C.map(c=>-Math.log(1-Math.random())/c[1]);const t=Math.min(...last);
  win[t<MED?0:1][last.indexOf(t)]++;sum+=t;n++;hist[Math.min(10,Math.floor(t/2))]++}};
function lanes(){
  const s=q("#w-race .lanes"),W=s.clientWidth||600,x0=112,x1=W-14,X=v=>x0+(x1-x0)*v/MAX,m=Math.min(...last);let h="";
  for(let v=0;v<=MAX;v+=5)h+='<line x1="'+X(v)+'" x2="'+X(v)+'" y1="16" y2="148" stroke="'+HAIR+'"/><text x="'+X(v)+'" y="167" text-anchor="middle">'+v+'</text>';
  h+='<text x="0" y="167">Wait (years)</text><line x1="'+X(Math.min(m,MAX))+'" x2="'+X(Math.min(m,MAX))+'" y1="14" y2="148" stroke="'+RED+'" stroke-dasharray="4 4"/>';
  C.forEach((c,i)=>{const y=36+i*44,t=last[i],w=t===m,off=t>MAX,x=X(Math.min(t,MAX)),col=w?RED:GREY,end=x>x0+(x1-x0)*.6;
    h+='<text class="n" x="0" y="'+(y-1)+'">'+c[0]+'</text><text x="0" y="'+(y+16)+'">'+c[1].toFixed(2)+' per year</text>'
      +'<line x1="'+x0+'" x2="'+x+'" y1="'+y+'" y2="'+y+'" stroke="'+col+'" stroke-width="2"/>'
      +(off?'<path d="M'+(x-7)+' '+(y-6)+'L'+(x+1)+' '+y+'L'+(x-7)+' '+(y+6)+'" fill="none" stroke="'+col+'" stroke-width="2"/>':'<circle cx="'+x+'" cy="'+y+'" r="6.5" fill="'+col+'" stroke="#fff" stroke-width="2"/>')
      +'<text class="'+(w?"r":"")+'" x="'+(end?x-12:x+12)+'" y="'+(end?y-9:y+5)+'" text-anchor="'+(end?"end":"start")+'">'+(w?"rings first, ":"")+(off?"at ":"")+f1(t)+' y</text>'});
  s.innerHTML=h;
}
function bars(){
  const row=(lab,k,tot,th)=>'<div class="b"><span>'+lab+'</span><i><u style="width:'+(tot?100*k/tot:0)+'%"></u><s style="left:calc('+100*th+'% - 1px)"></s></i><em>'+(tot?pc(100*k/tot):"–")+'</em></div>';
  const a=win[0],b=win[1],na=a[0]+a[1]+a[2],nb=b[0]+b[1]+b[2],split=$("rs").checked,num=x=>x.toLocaleString("en");
  $("r-n").textContent="Which clock rings first, "+num(n)+" race"+(n===1?"":"s");
  $("r-bars").innerHTML=split?
    '<h6>First ring within '+MED.toFixed(1)+' years ('+num(na)+')</h6>'+C.map((c,i)=>row(c[0],a[i],na,c[1]/L)).join("")+'<h6>First ring later than that ('+num(nb)+')</h6>'+C.map((c,i)=>row(c[0],b[i],nb,c[1]/L)).join("")
    :C.map((c,i)=>row(c[0],a[i]+b[i],n,c[1]/L)).join("");
}
function histo(){
  const s=q("#w-race .hist"),W=s.clientWidth||280,H=104,bw=W/11,th=i=>i<10?Math.exp(-L*2*i)-Math.exp(-L*2*(i+1)):Math.exp(-5);
  const top=Math.max(th(0),...hist.map(v=>v/n)),y=v=>H-(H-8)*v/top;let h="";
  hist.forEach((v,i)=>{const p=v/n;h+='<rect x="'+(i*bw+1)+'" y="'+y(p)+'" width="'+(bw-2)+'" height="'+(H-y(p))+'" fill="'+RED+'"/><rect x="'+(i*bw+1)+'" y="'+y(th(i))+'" width="'+(bw-2)+'" height="'+(H-y(th(i)))+'" fill="none" stroke="#2a2320" stroke-opacity=".55" stroke-width="1.3"/>'});
  [0,4,8,12,16].forEach(v=>h+='<text x="'+(v/2*bw+1)+'" y="'+(H+17)+'">'+v+'</text>');h+='<text x="'+W+'" y="'+(H+17)+'" text-anchor="end">20+ y</text>';
  s.innerHTML=h;
  $("r-avg").innerHTML="Average <b>"+(sum/n).toFixed(1)+" years</b>. Formula: 1/Λ = 4.";
}
const show=()=>{lanes();bars();histo()};
[["r1",1],["r100",100],["r1000",1000]].forEach(([i,m])=>$(i).addEventListener("click",()=>{run(m);show()}));
$("r0").addEventListener("click",()=>{first();show()});
$("rs").addEventListener("change",bars);
first();show();
/* ---------- figure: the loss ---------- */
const T=2, CE=-Math.log(.04), TL=c=>-Math.log(L*c)+L*c*T;
function loss(){
  const e=+$("lk").value,c=2**e,s=q("#w-loss .curve"),W=s.clientWidth||600,H=230,x0=40,x1=W-16,y0=14,y1=H-34,X=v=>x0+(x1-x0)*(v+3)/6,Y=v=>y1-(y1-y0)*v/4;let h="";
  for(let v=0;v<=4;v++)h+='<line x1="'+x0+'" x2="'+x1+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="'+HAIR+'"/><text x="'+(x0-10)+'" y="'+(Y(v)+5)+'" text-anchor="end">'+v+'</text>';
  [-3,-2,-1,0,1,2,3].forEach(v=>h+='<text x="'+X(v)+'" y="'+(y1+22)+'" text-anchor="middle">×'+(v<0?"1/"+2**-v:2**v)+'</text>');
  let d="";for(let v=-3;v<=3.001;v+=.1)d+=(d?"L":"M")+X(v).toFixed(1)+" "+Y(TL(2**v)).toFixed(1);
  h+='<path d="'+d+'" fill="none" stroke="'+RED+'" stroke-width="2.4"/><line x1="'+x0+'" x2="'+x1+'" y1="'+Y(CE)+'" y2="'+Y(CE)+'" stroke="#1f5f99" stroke-width="2.4"/>'
    +'<line x1="'+X(e)+'" x2="'+X(e)+'" y1="'+y0+'" y2="'+y1+'" stroke="#2a2320" stroke-dasharray="4 4"/>'
    +'<circle cx="'+X(e)+'" cy="'+Y(TL(c))+'" r="6" fill="'+RED+'" stroke="#fff" stroke-width="2"/><circle cx="'+X(e)+'" cy="'+Y(CE)+'" r="6" fill="#1f5f99" stroke="#fff" stroke-width="2"/>'
    +'<text class="r" x="'+X(1)+'" y="'+(Y(TL(2))+24)+'" text-anchor="middle">timing loss</text><text class="bl" x="'+X(0.6)+'" y="'+(Y(CE)-9)+'">cross-entropy</text>';
  s.innerHTML=h;
  $("l-k").textContent=c.toFixed(2);$("lk").setAttribute("aria-valuetext",c.toFixed(2));
  $("l-out").innerHTML=[["Shares","80 / 16 / 4%"],["Average wait",f1(1/(L*c))+" years"],["Cross-entropy",CE.toFixed(2)],["Timing loss",TL(c).toFixed(2)],["Sum",(CE+TL(c)).toFixed(2)]].map(([a,b])=>"<div><dt>"+a+"</dt><dd>"+b+"</dd></div>").join("");
}
$("lk").addEventListener("input",loss);loss();
const ro=new ResizeObserver(()=>{lanes();histo();loss()});ro.observe(q("#w-race"));ro.observe(q("#w-loss"));
}
