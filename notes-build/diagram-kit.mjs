/* Small helpers for drawing diagrams as SVG strings, so that every post shares one look.
   Text sizes are for a canvas 940 wide. Colours follow the site.
   t: text. chip: a labelled token on a timeline. axis, band, vline, row: parts of a timeline.
   svg: the frame, with a description for screen readers. */
export const K={dis:['#e6e1db','#8d847b'],none:['#dfecd6','#6fae5b'],sex:['#f7dadd','#e2808d'],life:['#dae2f3','#7391d0']};
export const INK='#2a2320',MUT='#6f645c',LINE='#5b524b',RED='#7a1f1f',ORG='#b4530f',BLU='#1f5f99';
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
export const t=(x,y,s,o={})=>`<text x="${x}" y="${y}" text-anchor="${o.a||'middle'}" font-size="${o.s||15}" font-weight="${o.w||400}" fill="${o.f||INK}"${o.i?' font-style="italic"':''}>${esc(s)}</text>`;
export const wd=s=>Math.max(...s.map(x=>x.length*7.3))+22;
/* chip: tx = tick position on the line, cx = chip centre, y = chip top, L = axis y */
export function chip({tx,cx=tx,y,L,text,k='dis',ring,dash,below,w}){
  const ls=text.split('|'),W=w||wd(ls),h=ls.length*18+10,[f,tk]=K[k];
  const st=ring==='out'?ORG:ring==='read'?BLU:dash?LINE:'none';
  const tf=ring==='out'?ORG:ring==='read'?BLU:INK, yb=below?y:y+h;
  return `<path d="M${cx} ${yb}L${tx} ${below?L+11:L-11}" stroke="${LINE}" stroke-dasharray="2 3" fill="none"/>`+
    `<rect x="${cx-W/2}" y="${y}" width="${W}" height="${h}" rx="5" fill="${dash?'#fff':f}" stroke="${st}" stroke-width="${ring?2.2:1.4}"${dash?' stroke-dasharray="5 4"':''}/>`+
    ls.map((s,i)=>t(cx,y+20+i*18,s,{f:tf,w:ring?600:400})).join('')+
    (below===2?'':`<rect x="${tx-4.5}" y="${L-10}" width="9" height="20" rx="1.5" fill="${dash?'#fff':tk}" stroke="${ring?st:dash?tk:'none'}" stroke-width="2"/>`);
}
export const axis=(x0,x1,y)=>`<path d="M${x0} ${y}H${x1}" stroke="${LINE}" stroke-width="1.6"/><path d="M${x1} ${y-5}l9 5l-9 5z" fill="${LINE}"/>`;
export const band=(x0,x1,y0,y1,f)=>`<rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="${f}"/>`;
export const vline=(x,y0,y1)=>`<path d="M${x} ${y0}V${y1}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
export const svg=(h,label,b)=>`<svg viewBox="0 0 940 ${h}" role="img" aria-label="${esc(label)}">${b}</svg>`;
export const row=(y,s)=>s.split('|').map((x,i,a)=>t(0,y+5+(i-(a.length-1)/2)*18,x,{a:'start',w:600})).join('');

