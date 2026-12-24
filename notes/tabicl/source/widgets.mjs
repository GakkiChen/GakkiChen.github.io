/* The HTML of the interactive figure. Its behaviour is in ../interactive.js. */
const slider = (id, label, min, max, step, value) => `<label class="sl" for="${id}"><span>${label} = <b id="${id}-v"></b></span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
export const cost = `<div class="w" id="w-cost">
<div class="two">${slider('c-n', 'Rows', 2, 5.7, 0.1, 3)}${slider('c-m', 'Columns', 0.7, 2.7, 0.1, 1)}</div>
<h5>Comparisons in one round of attention</h5>
<div class="cmp"><span>TabPFN v2</span><i><u id="c-p"></u></i><em id="c-pn"></em></div>
<div class="cmp"><span>TabICL</span><i><u id="c-1" class="s1"></u><u id="c-2" class="s2"></u><u id="c-3" class="s3"></u></i><em id="c-tn"></em></div>
<p class="avg key"><span><b class="s1"></b>inside columns</span> <span><b class="s2"></b>inside rows</span> <span><b class="s3"></b>between rows</span></p>
<p class="avg" id="c-say"></p>
<div class="ctl"><button id="c-big" type="button">Try 100,000 rows, 100 columns</button><button id="c-0" class="q" type="button">Back to 1,000 rows, 10 columns</button></div></div>`;
