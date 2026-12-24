/* Diagrams for the Delphi-2M post, redrawn from the talk in one visual vocabulary:
   grey = diagnosis, green = "no event", pink = sex, blue = lifestyle or test,
   orange outline = the outcome, blue outline = where the rate is read, dashed = sampled. */
import {K,INK,MUT,LINE,RED,ORG,BLU,esc,t,chip,axis,band,vline,svg,row} from '../../../notes-build/diagram-kit.mjs';

const D={};
D.idea=()=>svg(300,'Top: the words of a sentence on a line, next word unknown. Bottom: diagnoses with ages on a line, next diagnosis and its age unknown.',
  row(88,'Text')+axis(130,900,88)+
  [['The',210],['patient',320],['was',430],['admitted',540],['with',650]].map(([s,x])=>chip({tx:x,y:20,L:88,text:s})).join('')+
  chip({tx:790,y:20,L:88,text:'next word?',ring:'out',dash:1})+
  row(258,'Health|history')+axis(130,900,258)+
  chip({tx:140,y:190,L:258,text:'Male|0 y',k:'sex',cx:152,w:62})+
  chip({tx:205,y:134,L:258,text:'Chickenpox|2 y'})+chip({tx:236,y:190,L:258,text:'Dermatitis|3 y',cx:262})+
  chip({tx:330,cx:372,y:190,L:258,text:'No event|5 y',k:'none'})+chip({tx:450,cx:466,y:190,L:258,text:'No event|10 y',k:'none'})+
  chip({tx:610,cx:586,y:134,L:258,text:'Migraine|20 y'})+chip({tx:634,cx:660,y:190,L:258,text:'Lactose int.|21 y'})+
  chip({tx:800,y:190,L:258,text:'next diagnosis?|at what age?',ring:'out',dash:1}));

D.noevent=()=>{ // illustrative risk curve, with and without extra tokens
  const X=(a,o)=>o+(a-20)*(390/40), Y=r=>222-r*165, R=a=>.06+.94*Math.exp((a-60)/13);
  const panel=(o,title,tok)=>{let c='';for(let a=20;a<=60;a++)c+=(a===20?'M':'L')+X(a,o).toFixed(1)+' '+Y(R(a)).toFixed(1);
    let s='';tok.forEach((a,i)=>{const e=tok[i+1]??60;s+=(i?'V':`M${X(a,o)} `)+Y(R(a)).toFixed(1)+`H${X(e,o).toFixed(1)}`});
    return t(o,22,title,{a:'start',w:600})+`<path d="${c}" fill="none" stroke="#b9afa5" stroke-width="2.4"/>`+
    `<path d="${s}" fill="none" stroke="${RED}" stroke-width="2.4"/>`+axis(o,o+396,238)+
    tok.map((a,i)=>`<rect x="${X(a,o)-4.5}" y="228" width="9" height="20" rx="1.5" fill="${i?K.none[1]:K.dis[1]}"/>`).join('')+
    [20,30,40,50,60].map(a=>t(X(a,o),268,a,{s:14,f:MUT})).join('')};
  return svg(296,'Two panels of risk against age. Without extra tokens the model rate stays flat for forty years while the true risk rises. With no event tokens the model rate follows the true risk in steps.',
    panel(8,'Diagnosis at 20, then nothing',[20])+panel(512,'Same person, with “no event” tokens',[20,24,31,35,42,46,53,57])+
    t(182,100,'true risk',{f:MUT})+`<path d="M212 104L266 149" stroke="#b9afa5"/>`+t(318,192,'model’s rate',{f:RED,w:600})+
    t(203,291,'age',{s:14,f:MUT})+t(707,291,'age',{s:14,f:MUT}));};

D.mask=()=>svg(262,'Four tokens on a line: no event at 58.0, heart attack and hypertension both at 60.2, type 2 diabetes at 63.5. The two at 60.2 cannot attend to each other. Both are predicted from the record at 58.0.',
  t(395,20,'both predicted from records before 60.2',{f:'#3f7a2c',w:600})+
  `<path d="M190 66V36H600V66M385 36V66" fill="none" stroke="#3f7a2c" stroke-width="2"/><path d="M185 60l5 10l5-10z" fill="#3f7a2c"/>`+
  axis(60,890,172)+chip({tx:190,y:72,L:172,text:'No event|58.0',k:'none'})+
  chip({tx:488,cx:385,y:72,L:172,text:'I21 heart attack|60.2',w:142})+chip({tx:502,cx:600,y:72,L:172,text:'I10 hypertension|60.2',w:142})+
  `<path d="M464 95H521" stroke="${RED}" stroke-width="2.4"/><path d="M466 90l-9 5l9 5zM519 90l9 5l-9 5z" fill="${RED}"/>`+t(492,86,'✕',{f:RED,w:700,s:17})+
  `<g opacity=".5">`+chip({tx:810,y:72,L:172,text:'E11 type 2 diabetes|63.5'})+`</g>`+
  t(495,204,'same age: neither may attend to the other',{f:RED})+t(810,204,'later: hidden by the usual mask',{f:MUT})+
  `<path d="M190 226H495M190 220v12M495 220v12" stroke="${LINE}" fill="none"/>`+t(342,250,'wait for both = 60.2 − 58.0 = 2.2 years'));

D.output=()=>{const B=(x,y,w,s,f='#fff',st='#a89d92',o={})=>`<rect x="${x}" y="${y}" width="${w}" height="50" rx="5" fill="${f}" stroke="${st}" stroke-width="1.5"/>`+s.split('|').map((l,i,a)=>t(x+w/2,y+30-(a.length-1)*9+i*18,l,{w:o.w||400,f:o.f||INK})).join('');
  const A=(x0,x1,y)=>`<path d="M${x0} ${y}H${x1-7}" stroke="${LINE}" stroke-width="1.5"/><path d="M${x1-8} ${y-5}l8 5l-8 5z" fill="${LINE}"/>`;
  return svg(228,'A token enters as its row of the embedding matrix E, age encoding is added, twelve transformer blocks give a final state h, and h times the same matrix E gives one logit per token. Softmax gives which token, exponentials summed give when.',
  `<path d="M184 62V26H584V62" fill="none" stroke="${BLU}" stroke-width="1.6" stroke-dasharray="5 4"/>`+t(384,18,'the same matrix E, one row per token',{f:BLU,w:600})+
  B(0,64,96,'token j','#f0ebe5')+A(96,122,89)+B(122,64,124,'E: take|its row','#dfe9f3',BLU)+A(246,272,89)+B(272,64,104,'+ age|encoding')+A(376,402,89)+B(402,64,96,'12 blocks|→ state h')+A(498,524,89)+
  B(524,64,120,'E: h · row|for each token','#dfe9f3',BLU)+A(644,670,89)+B(670,64,96,'one logit|per token')+
  `<path d="M766 89H786V44H806M786 89V154H806" fill="none" stroke="${LINE}" stroke-width="1.5"/>`+
  B(806,18,134,'softmax:|which token',"#fff",RED,{f:RED,w:600})+B(806,130,134,'exp, then sum:|when',"#fff",RED,{f:RED,w:600})+
  t(0,206,'Two readings of the same numbers. There is no second output layer for time.',{a:'start',f:MUT}));};

D.nextevent=()=>svg(300,'Case: no event 66.0, hypertension 69.5, dementia 72.1, Alzheimer’s 72.4; the rate is read at 72.1. Control: no event 61.0, diabetes 67.3, no event 71.2, knee arthrosis 74.8; the rate is read at a random record, 71.2.',
  band(640,868,4,296,'#e9f0f7')+t(754,20,'age bracket 70 to 75',{f:BLU})+
  row(110,'Case')+axis(120,910,110)+chip({tx:425,y:34,L:110,text:'No event|66.0',k:'none'})+chip({tx:605,cx:560,y:34,L:110,text:'I10 hypertension|69.5'})+
  chip({tx:738,cx:708,y:34,L:110,text:'F03 dementia|72.1',ring:'read'})+chip({tx:754,cx:846,y:34,L:110,text:'G30 Alzheimer’s|72.4',ring:'out'})+t(700,141,'rate for G30 read here',{f:BLU,w:600})+
  row(240,'Control|(never G30)')+axis(120,910,240)+chip({tx:180,y:164,L:240,text:'No event|61.0',k:'none'})+chip({tx:492,y:164,L:240,text:'E11 diabetes|67.3'})+
  chip({tx:694,y:164,L:240,text:'No event|71.2',k:'none',ring:'read'})+chip({tx:859,cx:836,y:164,L:240,text:'M17 knee arthrosis|74.8'})+t(694,271,'random record in the bracket',{f:BLU,w:600}));

D.gap=()=>svg(172,'The same case with a ten-year gap: the rate is read at a no event token at age 59.8, 12.6 years before the diagnosis at 72.4.',
  row(100,'Same case')+axis(120,910,100)+chip({tx:200,y:24,L:100,text:'No event|59.8',k:'none',ring:'read'})+chip({tx:488,cx:470,y:24,L:100,text:'No event|66.0',k:'none'})+
  chip({tx:650,cx:598,y:24,L:100,text:'I10 hypertension|69.5'})+chip({tx:768,cx:740,y:24,L:100,text:'F03 dementia|72.1'})+chip({tx:784,cx:866,y:24,L:100,text:'G30 Alzheimer’s|72.4',ring:'out',w:122})+
  `<path d="M206 134H778" stroke="${LINE}"/><path d="M208 129l-8 5l8 5zM776 129l8 5l-8 5z" fill="${LINE}"/>`+t(492,158,'12.6 years: at least 10, but it varies by person'));

D.uk=()=>svg(300,'Everyone’s rate is read on 1 July 2020. The next year is skipped. People first diagnosed between July 2021 and July 2022 are cases, everyone else is a control.',
  band(546,700,24,296,'#efeae4')+band(700,856,24,296,'#e9f0f7')+t(623,16,'skipped year',{f:MUT})+t(778,16,'outcome window',{f:BLU,w:600})+t(536,16,'cut-off 1 Jul 2020',{a:'end',w:600})+vline(546,4,296)+
  row(112,'Case')+axis(120,910,112)+chip({tx:225,y:36,L:112,text:'I10 hypertension|Sep 2017'})+chip({tx:400,y:36,L:112,text:'No event|May 2019',k:'none'})+chip({tx:546,y:36,L:112,text:'No event at cut-off|1 Jul 2020',k:'none',ring:'read'})+
  chip({tx:766,y:36,L:112,text:'G30 Alzheimer’s|Dec 2021',ring:'out'})+t(540,143,'rate for G30 read here',{f:BLU,w:600,a:'end'})+
  row(240,'Control')+axis(120,910,240)+chip({tx:190,y:164,L:240,text:'E11 diabetes|Apr 2017'})+chip({tx:350,y:164,L:240,text:'No event|Dec 2018',k:'none'})+chip({tx:546,y:164,L:240,text:'No event at cut-off|1 Jul 2020',k:'none',ring:'read'})+t(778,271,'no G30 here: control',{f:BLU,w:600}));

D.recruit=()=>svg(172,'At the recruitment visit a blood sample is taken and Delphi’s rate is read from earlier records. A diagnosis within five years counts as a case.',
  band(500,800,22,166,'#e9f0f7')+t(650,16,'5-year outcome window',{f:BLU,w:600})+t(490,16,'recruitment visit (2006 to 2010)',{a:'end',w:600})+vline(500,4,166)+
  row(112,'Example')+axis(120,910,112)+chip({tx:200,y:36,L:112,text:'I10 hypertension|−6.5 y'})+chip({tx:325,y:36,L:112,text:'No event|−4 y',k:'none'})+chip({tx:490,cx:430,y:36,L:112,text:'Delphi’s rate|read here',k:'none',ring:'read'})+
  chip({tx:510,cx:590,y:36,L:112,text:'Blood sample:|biomarkers, PRS',k:'life'})+chip({tx:692,cx:742,y:36,L:112,text:'E11 type 2 diabetes|+3.2 y',ring:'out',w:150})+
  [['−5',200+75],['5',800]].map(([s,x])=>t(x,148,s,{s:14,f:MUT})).join('')+t(870,148,'years',{s:14,f:MUT}));

D.future=()=>{const X=a=>140+(a-40)*18.6;return svg(258,'Real records up to 60 are the input. The model samples diabetes, a no event token, a heart attack and death. The same person’s observed future had diabetes and COPD.',
  t(X(60)-14,16,'real records (input)',{a:'end',w:600})+t(X(60)+14,16,'simulated',{a:'start',w:600})+vline(X(60),4,248)+row(110,'Example')+axis(130,914,110)+
  chip({tx:X(45),cx:X(45)-14,y:42,L:110,text:'I10 hypertension'})+chip({tx:X(51),y:42,L:110,text:'Smoking: high',k:'life',cx:X(51)+22})+chip({tx:X(60),y:42,L:110,text:'No event at 60',k:'none',ring:'read'})+
  chip({tx:X(64.5),cx:629,y:42,L:110,text:'E11 diabetes',dash:1,w:92})+chip({tx:X(69.5),cx:719,y:42,L:110,text:'No event',k:'none',dash:1,w:76})+chip({tx:X(74.5),cx:820,y:42,L:110,text:'I21 heart attack',dash:1,w:112})+chip({tx:X(78.5),cx:909,y:42,L:110,text:'Death',dash:1,w:50})+
  [40,50,60,70,80].map(a=>t(X(a)+(a===60?-14:0),142,a,{s:14,f:MUT})).join('')+
  t(X(60)-14,206,'observed (same person)',{a:'end',w:600})+chip({tx:X(67),y:186,L:110,text:'E11 diabetes',below:1})+chip({tx:X(73.5),y:186,L:110,text:'J44 COPD',below:1}));};

D.riskset=()=>{const X=(a,o)=>o+(a-66)*(370/14);const P=[['A','diagnosed at 72.4',72.4],['B','never diagnosed',0],['C','diagnosed at 77',77]];
  const panel=(o,title,read,no)=>t(o,20,title,{a:'start',w:600})+P.map(([n,s,d],i)=>{const y=78+i*62;const off=no&&i===2;
    return `<g${off?' opacity=".38"':''}>`+t(o,y-18,`Person ${n}, ${s}`,{a:'start',s:14,f:MUT})+`<path d="M${o} ${y}H${o+(d?X(d,0):382)}" stroke="${LINE}" stroke-width="1.6"/>`+
      (d?`<circle cx="${X(d,o)}" cy="${y}" r="7" fill="#fff" stroke="${ORG}" stroke-width="2.4"/>`:'')+
      (read[i]?`<rect x="${X(read[i],o)-5}" y="${y-10}" width="10" height="20" rx="2" fill="${i?'#dfe9f3':BLU}" stroke="${BLU}" stroke-width="2"/>`:'')+'</g>'+(off?t(o+390,y+20,'never used as a control',{a:'end',s:14,f:RED,w:600}):'')}).join('');
  return svg(280,'Left, the paper: the case is read just before diagnosis, a never-diagnosed control at a random record, and a person diagnosed later is left out. Right, a risk set: all three are read at the same age, and the later case counts as a control.',
    panel(4,'In the paper',[72.1,70.6,0],1)+panel(520,'Risk set: everyone still undiagnosed at 72.4',[70.4,70.4,70.4])+
    t(X(70.4,520),228,'all read at the same age',{s:14,f:BLU,w:600})+
    `<rect x="6" y="250" width="10" height="16" rx="2" fill="${BLU}"/>`+t(24,263,'case, rate read here',{a:'start',s:14,f:MUT})+`<rect x="170" y="250" width="10" height="16" rx="2" fill="#dfe9f3" stroke="${BLU}" stroke-width="2"/>`+t(188,263,'control, rate read here',{a:'start',s:14,f:MUT})+`<circle cx="356" cy="258" r="6.5" fill="#fff" stroke="${ORG}" stroke-width="2.4"/>`+t(370,263,'diagnosis',{a:'start',s:14,f:MUT}));};
/* The picture on the Paper notes tab. */
D.card=()=>`<svg viewBox="0 0 460 210" role="img" aria-label="Three clocks racing; hypertension rings first after 1.4 years"><g font-family="inherit" font-size="16" fill="#6f645c">
      <path d="M190 12V176" stroke="#7a1f1f" stroke-dasharray="4 4"/>
      <text x="0" y="45">No event</text><path d="M120 40H275" stroke="#80756c" stroke-width="2.4"/><circle cx="275" cy="40" r="8" fill="#80756c"/><text x="292" y="45">3.1 years</text>
      <text x="0" y="99" fill="#7a1f1f" font-weight="600">Hypertension</text><path d="M120 94H190" stroke="#7a1f1f" stroke-width="2.8"/><circle cx="190" cy="94" r="9" fill="#7a1f1f"/><text x="207" y="99" fill="#7a1f1f" font-weight="600">rings first, 1.4 years</text>
      <text x="0" y="153">Diabetes</text><path d="M120 148H446" stroke="#80756c" stroke-width="2.4"/><path d="M439 141l9 7l-9 7" fill="none" stroke="#80756c" stroke-width="2.4"/><text x="446" y="136" text-anchor="end">11.5 years</text>
      <text x="0" y="200" font-size="14">Made-up rates</text></g></svg>`;
export default D;
