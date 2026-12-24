/*
Build the Paper notes section of the site from its sources.

    node build.mjs                          build every page
    node build.mjs --preview <slug> <dir>   write one post as a standalone folder, for review

Rules
 R1. One folder per paper: notes/<slug>/. Its text and drawings are in source/, its images in
     figures/, its interactive code in interactive.js. Nothing is shared between two papers
     except notes/shared/.
 R2. index.html files under notes/ are outputs. Edit source/ and rebuild; never edit them.
 R3. status in post.md decides what is public. "published": the post is listed on the Paper
     notes tab. "draft": it is built, marked as a draft and left off the tab. A draft must also
     be listed in .gitignore, so that it can't be pushed by accident (test_notes.py checks this).
 R4. Figure numbers follow the order in the text. {fig:id} refers to a figure by its id.
 R5. Fail loudly. An unknown figure id, a missing or unused image, a missing alt text, an unclosed
     block or an em dash stops the build and names the file.
 R6. The page works without a server and from any address: every internal link is relative.
     The only absolute addresses are the ones link previews and search engines need (SITE).
 R7. A published post can't link to a draft, because readers would find nothing there. The build
     stops and names both. Publish the other post first, or take the link out.

Block syntax in post.md (each block starts with a line like these and ends with a line ":::")
   ::: fig id=x src=name alt="..." credit="..." wide|col|small     one image, caption inside
   ::: figs id=x src=a,b alt="..|.." split=60,40 credit="..." wide  several images side by side
   ::: draw id=x name=drawing wide                                  an SVG from drawings.mjs
   ::: widget name id=x                                             an interactive figure
   ::: note Label                                                   a side note
   ::: more Title                                                   a fold-out
   $x$ and $$x$$ are maths.
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import katex from 'katex';
import MarkdownIt from 'markdown-it';

const SITE = 'https://gakkichen.github.io';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const NOTES = path.join(HERE, '..', 'notes');
const WORDS_PER_MINUTE = 230;

const fail = message => { throw new Error(message); };
const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const template = name => fs.readFileSync(path.join(HERE, name), 'utf8');
const fill = (html, values) => html.replace(/\{\{(\w+)\}\}/g, (_, k) => values[k] ?? fail(`template needs "${k}"`));

/* Width and height from the header of a WebP file, so the page doesn't jump while images load. */
function webpSize(file) {
  const b = fs.readFileSync(file), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  return fail(`${file}: not a WebP image`);
}

/* The header of post.md: "key: value" lines between two "---" lines. */
function readSource(dir) {
  const file = path.join(dir, 'source', 'post.md');
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) || fail(`${file}: no header`);
  const meta = Object.fromEntries(m[1].split('\n').filter(l => l.trim())
    .map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')]; }));
  for (const k of ['title', 'paper', 'paper_url', 'talk', 'published', 'status', 'description', 'card_title', 'card_source', 'card_text'])
    if (!meta[k]) fail(`${file}: header needs "${k}"`);
  if (!['draft', 'published'].includes(meta.status)) fail(`${file}: status must be draft or published`);     // R3
  if (text.includes('\u2014')) fail(`${file}: contains an em dash`);                                          // R5
  return { meta, body: m[2] };
}

async function renderPost(slug) {
  const dir = path.join(NOTES, slug), { meta, body } = readSource(dir);
  const load = f => import(pathToFileURL(path.join(dir, 'source', f)).href);
  const drawings = (await load('drawings.mjs')).default;
  const widgets = fs.existsSync(path.join(dir, 'source', 'widgets.mjs')) ? await load('widgets.mjs') : {};

  const md = new MarkdownIt({ html: false, typographer: true, quotes: '“”‘’' });
  const kept = [], keep = html => `\u0001${kept.push(html) - 1}\u0002`;
  const maths = s => s
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => `\n\n${keep(`<div class="eq">${katex.renderToString(t, { displayMode: true })}</div>`)}\n\n`)
    .replace(/\$([^$\n]+?)\$([.,;:)]?)/g, (_, t, p) => keep(`<span class="nw">${katex.renderToString(t)}${p}</span>`));
  const restore = html => { while (html.includes('\u0001')) html = html.replace(/<p>\u0001(\d+)\u0002<\/p>|\u0001(\d+)\u0002/g, (_, a, b) => kept[a ?? b]); return html; };

  const number = {};                                                                                          // R4
  for (const m of body.matchAll(/^::: \w+ .*\bid=(\w+)/gm)) { if (number[m[1]]) fail(`${slug}: figure id "${m[1]}" is used twice`); number[m[1]] = Object.keys(number).length + 1; }
  const refs = s => s.replace(/\{fig:(\w+)\}/g, (_, id) => number[id] ? `[Figure ${number[id]}](#fig-${id})` : fail(`${slug}: no figure "${id}"`));

  const contents = [];
  md.renderer.rules.heading_open = (t, i) => { const text = t[i + 1].content, id = slugify(text); if (t[i].tag === 'h2') contents.push([text, id]); return `<${t[i].tag} id="${id}">`; };
  md.renderer.rules.table_open = () => '<div class="scroll"><table>';
  md.renderer.rules.table_close = () => '</table></div>';
  const markdown = s => md.render(refs(maths(s)));

  const used = new Set();
  const image = (name, alt) => {
    const file = path.join(dir, 'figures', `${name}.webp`);
    if (!fs.existsSync(file)) fail(`${slug}: figures/${name}.webp is missing`);                               // R5
    if (!alt) fail(`${slug}: ${name} has no alt text`);
    used.add(`${name}.webp`);
    const [w, h] = webpSize(file);
    return `<button type="button" class="im" aria-label="Enlarge figure"><img src="figures/${name}.webp" width="${w}" height="${h}" loading="lazy" alt="${escapeHtml(alt)}"></button>`;
  };

  function block(kind, args, inner) {
    if (kind === 'note') return `<div class="g">${args}</div><div class="nb">${blocks(inner)}</div>`;
    if (kind === 'more') return `<details><summary>${md.renderInline(args)}</summary><div>${blocks(inner)}</div></details>`;
    const at = {};
    args.replace(/(\w+)=("([^"]*)"|\S+)/g, (_, k, v, quoted) => { at[k] = quoted ?? v; });
    const size = (args.match(/\b(wide|col|small)\s*$/) || [])[1] || 'col';
    const caption = markdown(inner.join('\n').trim()).trim().replace(/^<p>|<\/p>$/g, '');
    const figure = (cls, content) => `<figure class="${cls}" id="fig-${at.id}">${content}<figcaption><b class="fn">Figure ${number[at.id]}.</b> ${caption}${at.credit ? ` <span class="cr">${at.credit}.</span>` : ''}</figcaption></figure>`;
    if (kind === 'fig') return figure(size, `<div class="card">${image(at.src, at.alt)}</div>`);
    if (kind === 'figs') {
      const alts = at.alt.split('|'), columns = at.split.split(',').map(x => `${x}fr`).join(' ');
      return figure(size, `<div class="card pair${at.first ? ' first' : ''}" style="grid-template-columns:${columns}">${at.src.split(',').map((n, i) => image(n, alts[i])).join('')}</div>`);
    }
    if (kind === 'draw') return figure(size, `<div class="card draw"><div>${(drawings[at.name] || fail(`${slug}: no drawing "${at.name}"`))()}</div></div>`);
    if (kind === 'widget') { const name = args.split(' ')[0]; return figure('wide live', `<div class="card">${widgets[name] || fail(`${slug}: no widget "${name}"`)}</div>`); }
    return fail(`${slug}: unknown block "${kind}"`);
  }

  function blocks(lines) {
    let html = '', text = [];
    const flush = () => { if (text.join('').trim()) html += markdown(text.join('\n')); text = []; };
    for (let i = 0; i < lines.length; i++) {
      const open = lines[i].match(/^::: (\w+) ?(.*)$/);
      if (!open) { text.push(lines[i]); continue; }
      flush();
      let depth = 1, j = i + 1;
      for (; depth; j++) {
        if (j >= lines.length) fail(`${slug}: block never closed: ${lines[i]}`);                             // R5
        if (/^::: \w/.test(lines[j])) depth++; else if (/^:::\s*$/.test(lines[j])) depth--;
      }
      html += block(open[1], open[2], lines.slice(i + 1, j - 1));
      i = j - 1;
    }
    flush();
    return html;
  }

  let html = restore(blocks(body.trim().split('\n')));
  const items = contents.filter(([text]) => !/^References?$/.test(text)).map(([text, id]) => `<li><a href="#${id}">${md.renderInline(text)}</a></li>`).join('');
  html = html.replace('<p>[[toc]]</p>', `<nav class="toc" aria-label="Contents"><h2>Contents</h2><ol>${items}</ol></nav>`);
  if (/\u0001|\{fig:|\[\[/.test(html)) fail(`${slug}: something was left unrendered`);
  for (const f of fs.readdirSync(path.join(dir, 'figures'))) if (!used.has(f)) fail(`${slug}: figures/${f} is not used in the post`);

  const main = body.replace(/^::: more[\s\S]*?\n:::\n(?=\n)/gm, '').replace(/^:::.*$/gm, '').replace(/\$\$[\s\S]*?\$\$/g, '');
  const minutes = Math.round(main.split(/\s+/).length / WORDS_PER_MINUTE / 5) * 5;
  return { slug, meta, html, minutes, figures: Object.keys(number).length, card: (drawings.card || fail(`${slug}: drawings.mjs needs card()`))() };
}

/* Keep names like "GPT-2" and "Delphi-2M" on one line. Only in the page's text: not in the head,
   in attributes or in drawings. */
const noBreaks = html => {
  const at = html.indexOf('<body>');
  return html.slice(0, at) + html.slice(at).split(/(<svg[\s\S]*?<\/svg>)/)
    .map((part, i) => i % 2 ? part : part.replace(/\b(?:GPT|Delphi|TabPFN|RealTabPFN|TabICLv?)-\d(?:\.\d)?\w?(?![^<]*>)/g, '<span class="nw">$&</span>')).join('');
};

function postPage(p, shared = '../shared/', up = '../../') {
  return noBreaks(fill(template('template-post.html'), {
    ...Object.fromEntries(Object.entries(p.meta).map(([k, v]) => [k, escapeHtml(v)])),
    body: p.html, minutes: p.minutes, shared, up, site: SITE, slug: p.slug,
    robots: p.meta.status === 'draft' ? '<meta name="robots" content="noindex">' : '',
    banner: p.meta.status === 'draft' ? '<div class="draft"><div class="wrap">Draft for review. Not on the website yet.</div></div>' : '',
    interactive: fs.existsSync(path.join(NOTES, p.slug, 'interactive.js')) ? '<script src="interactive.js"></script>' : '',
  }));
}

const slugs = fs.readdirSync(NOTES).filter(d => fs.existsSync(path.join(NOTES, d, 'source', 'post.md')));
if (process.argv[2] === '--preview') {
  const [slug, out] = process.argv.slice(3), p = await renderPost(slug);
  fs.mkdirSync(out, { recursive: true });
  /* Links to the rest of the site need full addresses here, since the copy stands on its own.
     Views of a review copy aren't counted. */
  const outside = html => html.replace(/<script src="[^"]*stats\.js" defer><\/script>\n?/, '').replace(/href="\.\.\/\.\.\//g, `href="${SITE}/`).replace(/href="\.\.\//g, `href="${SITE}/notes/`);
  const describe = `</title>\n<meta name="claude:search" content="${escapeHtml(p.meta.description)}">`;   // so that a review copy can be found again
  fs.writeFileSync(path.join(out, 'index.html'), outside(postPage(p, 'shared/', `${SITE}/`)).replace('</title>', describe));
  fs.cpSync(path.join(NOTES, slug, 'figures'), path.join(out, 'figures'), { recursive: true });
  fs.cpSync(path.join(NOTES, 'shared'), path.join(out, 'shared'), { recursive: true });
  const js = path.join(NOTES, slug, 'interactive.js');
  if (fs.existsSync(js)) fs.copyFileSync(js, path.join(out, 'interactive.js'));
  console.log(`preview of ${slug} in ${out}`);
} else {
  const posts = [];
  for (const slug of slugs) {
    const p = await renderPost(slug);
    fs.writeFileSync(path.join(NOTES, slug, 'index.html'), postPage(p));
    console.log(`${slug}: ${p.meta.status}, ${p.figures} figures, ${p.minutes} min`);
    posts.push(p);
  }
  for (const p of posts) for (const q of posts)                                                               // R7
    if (p.meta.status === 'published' && q.meta.status === 'draft' && p.html.includes(`href="../${q.slug}/`)) fail(`${p.slug} is published but links to ${q.slug}, which is a draft`);
  const cards = posts.filter(p => p.meta.status === 'published').sort((a, b) => b.meta.published.localeCompare(a.meta.published))
    .map(p => `<article class="pn"><div><h2><a href="${p.slug}/">${escapeHtml(p.meta.card_title)}</a></h2><p class="src">${escapeHtml(p.meta.card_source)}</p><p>${escapeHtml(p.meta.card_text)}</p><a class="go" href="${p.slug}/">Read the full post, ${p.minutes} min</a></div>${p.card}</article>`).join('\n');
  fs.writeFileSync(path.join(NOTES, 'index.html'), noBreaks(fill(template('template-tab.html'), { cards, site: SITE })));
}
