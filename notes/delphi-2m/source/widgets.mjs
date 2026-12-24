/* The HTML of the interactive figures. Their behaviour is in ../interactive.js. */
export const race=`<div class="w" id="w-race">
<svg class="lanes" role="img" aria-label="Three clocks and the times at which they ring in the latest race"></svg>
<div class="ctl"><button id="r1" type="button">Race again</button><button id="r100" type="button">+100</button><button id="r1000" type="button">+1,000</button><button id="r0" class="q" type="button">Reset to one race</button>
<label class="ck" for="rs"><input id="rs" type="checkbox"> Split by wait</label></div>
<div class="res"><div><h5 id="r-n"></h5><div id="r-bars"></div></div><div><h5>How long until the first ring</h5><svg class="hist" role="img" aria-label="Histogram of the waits so far"></svg><p class="avg" id="r-avg"></p></div></div></div>`;
export const loss=`<div class="w" id="w-loss">
<svg class="curve" role="img" aria-label="Cross-entropy is flat and the timing loss has a minimum as all rates are scaled"></svg>
<label class="sl" for="lk"><span>Multiply every rate by <b id="l-k"></b></span><input id="lk" type="range" min="-3" max="3" step="0.05" value="0"></label>
<dl id="l-out"></dl></div>`;
