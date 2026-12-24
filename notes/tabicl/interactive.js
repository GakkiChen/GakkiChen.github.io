/* The interactive figure of the TabICL post: how many pairs of cells or rows are compared in one
   round of attention. */
{
const $ = id => document.getElementById(id);

/* ---------- figure: the cost of attention ----------
   n rows, m columns, 128 messengers, 4 summary tokens per row.
   TabPFN v2: n*n for every column, m*m for every row.
   TabICL:    2*n*128 for every column, (m + 4)^2 for every row, and n*n once. */
{
const START = [3, 1], BIG = [5, 2], K = 128, CLS = 4;
const words = v => { const [d, u] = v >= 1e12 ? [1e12, " trillion"] : v >= 1e9 ? [1e9, " billion"] : v >= 1e6 ? [1e6, " million"] : [1, ""]; return d === 1 ? Math.round(v).toLocaleString("en") : (v / d).toFixed(v / d < 100 ? 1 : 0) + u; };
const nice = v => { const p = 10 ** (Math.floor(Math.log10(v)) - 1); return p < 1 ? Math.round(v) : Math.round(v / p) * p; };
function draw() {
  const n = nice(10 ** +$("c-n").value), m = nice(10 ** +$("c-m").value);
  const p = n * n * m + n * m * m, part = [2 * n * K * m, n * (m + CLS) ** 2, n * n], total = part.reduce((a, b) => a + b), full = Math.max(p, total);
  $("c-n-v").textContent = n.toLocaleString("en"); $("c-m-v").textContent = m;
  $("c-p").style.width = 100 * p / full + "%"; part.forEach((v, i) => $("c-" + (i + 1)).style.width = 100 * v / full + "%");
  $("c-pn").textContent = words(p); $("c-tn").textContent = words(total);
  const f = p / total;
  $("c-say").innerHTML = f >= 1 ? "TabICL makes <b>" + (f < 10 ? f.toFixed(1) : Math.round(f)) + " times fewer</b> comparisons." : "TabICL makes <b>" + (1 / f).toFixed(1) + " times more</b> comparisons.";
}
const set = v => { $("c-n").value = v[0]; $("c-m").value = v[1]; draw(); };
["c-n", "c-m"].forEach(id => $(id).addEventListener("input", draw));
$("c-big").addEventListener("click", () => set(BIG)); $("c-0").addEventListener("click", () => set(START));
draw();
}
}
