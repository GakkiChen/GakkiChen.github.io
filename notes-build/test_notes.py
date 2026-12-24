#!/usr/bin/env python3
"""
Checks to run before anything under notes/ is pushed.

    python3 test_notes.py

One test per rule. It reads the built pages, so run "node build.mjs" first.

Rules
 T1. A draft is listed in .gitignore and is not on the Paper notes tab.
 T2. A published post is on the tab and is not in .gitignore.
 T3. The built pages are up to date with their sources.
 T4. Every relative link, image and script on a page exists on disk.
 T5. Every link to a place within a page finds it, and no id is used twice.
 T6. Every image has a description, and every picture file is used.
 T7. No page or source contains an em dash.
 T8. Every post has a link-preview picture of 1200 x 630.
 T9. The main page and the tab lead to each other.
 T10. A link to one paper on the Publications tab uses a key that exists in index.html.
 T11. Every page loads the visitor counter once.
"""
import html, os, re, struct, subprocess, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
NOTES = os.path.join(SITE, "notes")


def read(*parts):
    with open(os.path.join(SITE, *parts), encoding="utf8", newline="") as f:
        return f.read().replace("\r\n", "\n")


def status(slug):
    return re.search(r"^status: (\w+)$", read("notes", slug, "source", "post.md"), re.M).group(1)


SLUGS = sorted(d for d in os.listdir(NOTES) if os.path.exists(os.path.join(NOTES, d, "source", "post.md")))
IGNORED = [l.strip() for l in read(".gitignore").splitlines() if l.strip() and not l.startswith("#")]
PAGES = ["notes/index.html"] + [f"notes/{s}/index.html" for s in SLUGS]


class Notes(unittest.TestCase):
    def test_t1_drafts_stay_private(self):
        for s in SLUGS:
            if status(s) == "draft":
                self.assertIn(f"notes/{s}/", IGNORED, f"{s} is a draft: add notes/{s}/ to .gitignore")
                self.assertNotIn(f'href="{s}/"', read("notes", "index.html"))

    def test_t2_published_posts_go_out(self):
        for s in SLUGS:
            if status(s) == "published":
                self.assertNotIn(f"notes/{s}/", IGNORED, f"{s} is published: remove it from .gitignore")
                self.assertIn(f'href="{s}/"', read("notes", "index.html"))

    def test_t3_pages_match_sources(self):
        before = {p: read(p) for p in PAGES}
        subprocess.run(["node", "build.mjs"], cwd=HERE, check=True, stdout=subprocess.DEVNULL)
        for p in PAGES:
            self.assertEqual(before[p], read(p), f"{p} was out of date. It has now been rebuilt.")

    def test_t4_relative_links_exist(self):
        for p in PAGES:
            for link in re.findall(r'(?:href|src)="([^"]+)"', read(p)):
                target = html.unescape(link).split("#")[0]
                if not target or re.match(r"[a-z]+:", target):
                    continue
                path = os.path.normpath(os.path.join(SITE, os.path.dirname(p), target))
                if target.endswith("/"):
                    path = os.path.join(path, "index.html")
                self.assertTrue(os.path.exists(path), f"{p}: {link} not found")

    def test_t5_places_within_a_page(self):
        for p in PAGES:
            ids = re.findall(r'\bid="([^"]+)"', read(p))
            self.assertEqual(len(ids), len(set(ids)), f"{p}: ids used twice: {[i for i in set(ids) if ids.count(i) > 1]}")
            for place in re.findall(r'href="#([^"/]+)"', read(p)):
                self.assertIn(place, ids, f"{p}: #{place} goes nowhere")

    def test_t6_pictures(self):
        for s in SLUGS:
            page = read("notes", s, "index.html")
            for tag in re.findall(r"<img [^>]*>", page):
                if 'id="zoom-img"' not in tag:
                    self.assertRegex(tag, r'alt="[^"]+"', f"{s}: {tag[:80]}")
            used = set(re.findall(r'src="figures/([^"]+)"', page))
            self.assertEqual(used, set(os.listdir(os.path.join(NOTES, s, "figures"))), f"{s}: figures/ and the page differ")

    def test_t7_no_em_dash(self):
        for p in PAGES + [f"notes/{s}/source/{f}" for s in SLUGS for f in os.listdir(os.path.join(NOTES, s, "source"))]:
            self.assertNotIn("\u2014", read(p), p)

    def test_t8_link_preview(self):
        for s in SLUGS:
            with open(os.path.join(NOTES, s, "cover.png"), "rb") as f:
                self.assertEqual(struct.unpack(">II", f.read(24)[16:24]), (1200, 630), s)

    def test_t9_the_two_halves_are_connected(self):
        self.assertTrue(re.search(r"var NOTES = \{[^}]*notes/", read("index.html")), "index.html has no link to notes/")
        self.assertTrue('href="../#/' in read("notes", "index.html"), "the tab has no link back to the main page")

    def test_t10_links_to_publications(self):
        keys = re.findall(r'\bkey: "(\w+)"', read("index.html"))
        for p in PAGES:
            for key in re.findall(r'#/publications/(\w+)"', read(p)):
                self.assertIn(key, keys, f"{p}: no publication with the key {key}")

    def test_t11_visitor_counter(self):
        for p in PAGES + ["index.html"]:
            self.assertEqual(len(re.findall(r'<script src="(?:\.\./)*stats\.js" defer></script>', read(p))), 1, p)


if __name__ == "__main__":
    unittest.main()
