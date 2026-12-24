/* The HTML of the interactive figures. Their behaviour is in ../interactive.js. */
export const ppd = `<div class="w" id="w-ppd">
<div class="ppd"><div><h5 id="pp-n"></h5><svg class="fan" role="img" aria-label="Curves from the prior that pass near every observation"></svg></div>
<div><h5>At the red line</h5><svg class="side" role="img" aria-label="Distribution of the kept curves at the chosen position"></svg></div></div>
<label class="sl" for="pp-x"><span>Predict at x = <b id="pp-xv"></b></span><input id="pp-x" type="range" min="0" max="1" step="0.01" value="0.55"></label>
<div class="ctl"><button id="pp-add" type="button">Add an observation</button><button id="pp-0" class="q" type="button">Start again</button></div></div>`;
export const prior = `<div class="w" id="w-prior">
<div class="gen"><div><h5>The graph</h5><svg class="dag" role="img" aria-label="The causal graph behind the current table"></svg></div>
<div><h5>First rows</h5><div id="g-table"></div></div>
<div><h5>All 250 rows</h5><svg class="dots" role="img" aria-label="Scatter plot of the two features, with the class shown by colour and shape"></svg></div></div>
<p class="avg" id="g-key"></p>
<div class="ctl"><button id="g-graph" type="button">New graph</button><button id="g-fun" type="button">Same graph, new functions</button><button id="g-rows" type="button">Same functions, new rows</button><button id="g-0" class="q" type="button">Back to the first</button></div></div>`;
