/* The two interactive figures of the TabPFN post.
   w-ppd:   Bayesian prediction by keeping only the random curves that fit the observations.
   w-prior: a small version of the table generator. The authors have not released theirs, so the
            details (sizes, ranges, how a second parent is chosen) are simplified and are mine. */
{
const $ = id => document.getElementById(id), q = s => document.querySelector(s);
const RED = "#7a1f1f", BLUE = "#1f5f99", OCHRE = "#b98212", GREY = "#80756c", HAIR = "#e8e1da", INK = "#2a2320";
/* A seeded random number generator, so that both figures open on the same example every time. */
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const num = v => v.toLocaleString("en"), minus = v => v.replace(/^-0\.0$/, "0.0").replace("-", "−");

/* ---------- figure: the posterior predictive distribution ---------- */
{
const M = 120000, NOISE = .2, SCALE = 56, r = seeded(11), curves = [];
for (let i = 0; i < M; i++) {
  const kind = i % 3, a = -.6 + 1.2 * r();
  if (kind === 0) { const b = -1.6 + 3.2 * r(); curves.push(x => a + b * (x - .5)); }
  else if (kind === 1) { const b = .2 + .8 * r(), f = .5 + 2 * r(), p = 2 * Math.PI * r(); curves.push(x => a + b * Math.sin(2 * Math.PI * f * x + p)); }
  else { const b = -1.6 + 3.2 * r(), c = .1 + .8 * r(); curves.push(x => x < c ? a : a + b); }
}
const OBS = [[.12, .46], [.9, -.5], [.3, .5], [.75, -.44], [.42, .42], [.64, -.52]];
let n = 0, kept = curves;
const refit = () => { kept = curves.filter(f => { for (let i = 0; i < n; i++) if (Math.abs(f(OBS[i][0]) - OBS[i][1]) > NOISE) return false; return true; }); };
function draw() {
  const at = +$("pp-x").value, s = q("#w-ppd .fan"), W = s.clientWidth || 500, H = 260, Y = v => H / 2 - v * SCALE, X = v => 28 + v * (W - 36);
  let h = "";
  for (const v of [-1, 0, 1]) h += '<line x1="28" x2="' + W + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + HAIR + '"/><text x="18" y="' + (Y(v) + 5) + '" text-anchor="end">' + minus(String(v)) + "</text>";
  const step = Math.max(1, Math.floor(kept.length / 70));
  for (let i = 0, c = 0; i < kept.length && c < 70; i += step, c++) {
    let d = "";
    for (let k = 0; k <= 80; k++) d += (k ? "L" : "M") + X(k / 80).toFixed(1) + " " + Y(kept[i](k / 80)).toFixed(1);
    h += '<path d="' + d + '" fill="none" stroke="' + BLUE + '" stroke-opacity=".28" stroke-width="1.3"/>';
  }
  h += '<line x1="' + X(at) + '" x2="' + X(at) + '" y1="4" y2="' + (H - 4) + '" stroke="' + RED + '" stroke-width="2"/>';
  for (let i = 0; i < n; i++) h += '<circle cx="' + X(OBS[i][0]) + '" cy="' + Y(OBS[i][1]) + '" r="6.5" fill="' + INK + '" stroke="#fff" stroke-width="2"/>';
  s.innerHTML = h;
  const BINS = 30, count = Array(BINS).fill(0), lo = -2.25, hi = 2.25;
  for (const f of kept) count[Math.max(0, Math.min(BINS - 1, Math.floor((f(at) - lo) / (hi - lo) * BINS)))]++;
  const side = q("#w-ppd .side"), SW = side.clientWidth || 200, top = Math.max(...count), bh = SCALE * (hi - lo) / BINS;
  side.innerHTML = [-1, 0, 1].map(v => '<line x1="0" x2="' + SW + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + HAIR + '"/>').join("") +
    count.map((c, i) => '<rect x="0" y="' + (Y(lo + (i + 1) * (hi - lo) / BINS) + .5).toFixed(1) + '" width="' + (c / top * (SW - 6)).toFixed(1) + '" height="' + (bh - 1).toFixed(1) + '" fill="' + RED + '"/>').join("");
  $("pp-n").textContent = n ? num(kept.length) + " of " + num(M) + " curves still fit" : num(M) + " random curves, no observations yet";
  $("pp-xv").textContent = at.toFixed(2);
  $("pp-add").disabled = n === OBS.length;
}
$("pp-add").addEventListener("click", () => { n = Math.min(OBS.length, n + 1); refit(); draw(); });
$("pp-0").addEventListener("click", () => { n = 0; refit(); draw(); });
$("pp-x").addEventListener("input", draw);
draw();
const ro = new ResizeObserver(draw); ro.observe(q("#w-ppd"));
}

/* ---------- figure: the table generator ---------- */
{
const D = 3, ROWS = 250, START = [42, 7, 1];
const SHAPES = [(x, y, c) => '<circle cx="' + x + '" cy="' + y + '" r="4.3" fill="' + c + '"/>', (x, y, c) => '<rect x="' + (x - 3.9) + '" y="' + (y - 3.9) + '" width="7.8" height="7.8" fill="' + c + '"/>', (x, y, c) => '<path d="M' + x + " " + (y - 5) + "l5 8.6h-10z" + '" fill="' + c + '"/>'];
const COLOURS = [BLUE, RED, OCHRE], ACT = [Math.tanh, Math.sin, Math.abs, v => v * v, v => Math.max(0, v), v => v];
let seeds, graph, fun, data;
const pick = (r, k) => Math.floor(r() * k);
function newGraph() {
  const r = seeded(1000 + seeds[0]), N = Math.round(Math.exp(Math.log(5) + r() * Math.log(12 / 5))), roots = 1 + pick(r, 2), P = .15 + .6 * r(), parents = [];
  for (let i = 0; i < N; i++) {
    if (i < roots) { parents.push([]); continue; }
    let j = pick(r, i); if (parents[j].length && r() < P) j = parents[j][0];
    const set = [j]; if (i > 1 && r() < .45) { const k = pick(r, i); if (k !== j) set.push(k); }
    parents.push(set);
  }
  const depth = []; parents.forEach((p, i) => depth[i] = p.length ? 1 + Math.max(...p.map(j => depth[j])) : 0);
  const order = [...Array(N).keys()].map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(v => v[1]), inner = order.filter(i => i >= roots), role = {};
  role[inner[0]] = "y"; role[inner[1]] = "x₁"; role[inner[2] ?? 0] = "x₂";
  graph = { N, roots, parents, depth, role };
}
function newFunctions() {
  const r = seeded(5000 + seeds[1] + 97 * seeds[0]), vec = () => Array.from({ length: D }, () => normal(r));
  fun = graph.parents.map(p => p.map(() => {
    const u = r();
    if (u < .5) { const W = [vec(), vec(), vec()], b = vec(), s = ACT[pick(r, ACT.length)]; return { kind: "network", f: x => W.map((w, i) => s(w[0] * x[0] + w[1] * x[1] + w[2] * x[2] + b[i])) }; }
    if (u < .78) { const cut = [0, 1, 2].map(() => [pick(r, D), normal(r) * .7]), leaf = Array.from({ length: 4 }, vec); return { kind: "tree", f: x => leaf[x[cut[0][0]] < cut[0][1] ? (x[cut[1][0]] < cut[1][1] ? 0 : 1) : (x[cut[2][0]] < cut[2][1] ? 2 : 3)] }; }
    const K = 2 + pick(r, 4), centre = Array.from({ length: K }, vec), code = Array.from({ length: K }, vec);
    return { kind: "discretise", f: x => { let best = 0, bd = 1e9; centre.forEach((c, k) => { const d = (c[0] - x[0]) ** 2 + (c[1] - x[1]) ** 2 + (c[2] - x[2]) ** 2; if (d < bd) { bd = d; best = k; } }); return code[best]; } };
  }));
  fun.classes = 2 + pick(r, 2); fun.cut = .35 + .3 * r(); fun.noise = .08 + .2 * r();
}
function newRows() {
  const r = seeded(9000 + seeds[2] + 13 * seeds[1] + 97 * seeds[0]), value = [];
  for (let i = 0; i < graph.N; i++) {
    let v = Array.from({ length: ROWS }, (_, n) => graph.parents[i].length
      ? graph.parents[i].map((j, k) => fun[i][k].f(value[j][n])).reduce((a, b) => a.map((c, d) => c + b[d])).map(c => c + fun.noise * normal(r))
      : Array.from({ length: D }, () => normal(r)));
    for (let d = 0; d < D; d++) { const m = v.reduce((a, x) => a + x[d], 0) / ROWS, sd = Math.sqrt(v.reduce((a, x) => a + (x[d] - m) ** 2, 0) / ROWS) || 1; v.forEach(x => x[d] = (x[d] - m) / sd); }
    value.push(v);
  }
  const at = name => value[+Object.keys(graph.role).find(k => graph.role[k] === name)].map(v => v[0]), y = at("y"), sorted = [...y].sort((a, b) => a - b);
  const cuts = fun.classes === 2 ? [sorted[Math.floor(ROWS * fun.cut)]] : [sorted[Math.floor(ROWS * .33)], sorted[Math.floor(ROWS * .67)]];
  data = { x1: at("x₁"), x2: at("x₂"), y: y.map(v => cuts.filter(c => v > c).length) };
}
/* Nodes sit in rows by depth. Of 400 random orders, take the one with the fewest edges running
   through a node or across each other. */
function layout(W, H, deepest) {
  const r = seeded(7), rows = Array.from({ length: deepest + 1 }, (_, d) => graph.depth.flatMap((v, i) => v === d ? [i] : []));
  const edges = graph.parents.flatMap((p, i) => p.map(j => [j, i])), side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let best, least = 1e9;
  for (let t = 0; t < 400 && least > 0; t++) {
    const pos = [];
    rows.forEach((ids, d) => {
      const order = ids.map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(v => v[1]), n = ids.length, gap = Math.min(84, (W - 40) / Math.max(1, n - 1)), free = W - 40 - gap * (n - 1), left = 20 + free * (.2 + .6 * r());
      order.forEach((i, k) => pos[i] = [left + k * gap, H - 24 - d * (H - 48) / Math.max(1, deepest)]);
    });
    let cost = 0;
    edges.forEach(([j, i], e) => {
      const a = pos[j], b = pos[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      pos.forEach((c, k) => { if (k !== i && k !== j && c[1] < a[1] && c[1] > b[1] && Math.abs(side(a, b, c)) / L < 22) cost += 10; });
      for (let f = 0; f < e; f++) { const [k, l] = edges[f], c = pos[k], d = pos[l]; if (j !== k && i !== l && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) cost += 1; }
    });
    if (cost < least) { least = cost; best = pos; }
  }
  return best;
}
function draw() {
  const s = q("#w-prior .dag"), W = s.clientWidth || 280, H = 260, deepest = Math.max(...graph.depth), pos = layout(W, H, deepest);
  let h = "";
  graph.parents.forEach((p, i) => p.forEach((j, k) => {
    const [x0, y0] = pos[j], [x1, y1] = pos[i], L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, kind = fun[i][k].kind, ex = x1 - ux * 18, ey = y1 - uy * 18;
    h += '<path d="M' + (x0 + ux * 17) + " " + (y0 + uy * 17) + "L" + (ex - ux * 6) + " " + (ey - uy * 6) + '" stroke="#5b524b" stroke-width="' + (kind === "tree" ? 3 : 1.6) + '"' + (kind === "discretise" ? ' stroke-dasharray="4 4"' : "") + '/><path d="M' + ex + " " + ey + "l" + (-ux * 9 - uy * 4.5) + " " + (-uy * 9 + ux * 4.5) + "l" + uy * 9 + " " + -ux * 9 + 'z" fill="#5b524b"/>';
  }));
  pos.forEach(([x, y], i) => { const role = graph.role[i], root = i < graph.roots, c = role === "y" ? RED : role ? BLUE : "#5b524b"; h += '<circle cx="' + x + '" cy="' + y + '" r="16" fill="' + (role === "y" ? "#f4e1de" : role ? "#dfe9f3" : root ? "#e6e1db" : "#fff") + '" stroke="' + c + '" stroke-width="1.8"/><text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle" style="fill:' + c + ';font-weight:600">' + (role || (root ? "ε" : "")) + "</text>"; });
  s.innerHTML = h;
  $("g-table").innerHTML = "<table><thead><tr><th>x₁</th><th>x₂</th><th>y</th></tr></thead><tbody>" + [0, 1, 2, 3, 4].map(i => "<tr><td>" + minus(data.x1[i].toFixed(1)) + "</td><td>" + minus(data.x2[i].toFixed(1)) + "</td><td>" + (i < 4 ? "ABC"[data.y[i]] : "?") + "</td></tr>").join("") + "</tbody></table>";
  const p = q("#w-prior .dots"), PW = p.clientWidth || 280, clip = v => Math.max(-2.8, Math.min(2.8, v)), X = v => PW / 2 + clip(v) * (PW / 2 - 14) / 2.8, Y = v => H / 2 - 8 - clip(v) * (H / 2 - 24) / 2.8;
  p.innerHTML = '<path d="M1 0V' + (H - 18) + "H" + PW + '" fill="none" stroke="#5b524b"/><text x="' + PW + '" y="' + (H - 3) + '" text-anchor="end">x₁</text><text x="8" y="13">x₂</text>' + data.y.map((c, i) => SHAPES[c](+X(data.x1[i]).toFixed(1), +Y(data.x2[i]).toFixed(1), COLOURS[c])).join("");
  $("g-key").innerHTML = "Edges: thin line, small neural network; thick line, decision tree; dashed, discretisation. Class of y: " + ["A, blue circle", "B, red square", "C, ochre triangle"].slice(0, fun.classes).join("; ") + ".";
}
const build = from => { if (from < 1) newGraph(); if (from < 2) newFunctions(); newRows(); draw(); };
[["g-graph", 0], ["g-fun", 1], ["g-rows", 2]].forEach(([id, k]) => $(id).addEventListener("click", () => { seeds[k]++; build(k); }));
$("g-0").addEventListener("click", () => { seeds = [...START]; build(0); });
seeds = [...START]; build(0);
const ro = new ResizeObserver(draw); ro.observe(q("#w-prior"));
}
}
