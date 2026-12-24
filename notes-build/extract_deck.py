#!/usr/bin/env python3
"""
Turn a journal club deck into text and pictures, as raw material for a post.

    python3 extract_deck.py <deck.pptx> <outdir>

Writes to <outdir>
    deck.md             every slide: title, text, tables, equations, links, speaker notes
    media/              every picture in the deck, named by the slide that uses it first
    slides/s-01.jpg     a picture of every slide that isn't hidden (needs LibreOffice and pdftoppm)

Rules
 R1. Slides are numbered as in the deck, in deck.md and in the names of the pictures. The text of
     a hidden slide is kept and marked "hidden". It has no picture, as LibreOffice leaves it out.
 R2. Equations are kept. PowerPoint stores each one twice, as maths and as a picture; only the
     maths is read, so nothing appears twice.
 R3. Bold text is marked **like this**, because in these decks it carries the message.
 R4. A picture's own web address, if it has one, is listed. It shows where a figure came from,
     and whether it can be reused.
 R5. The deck is only read, never changed. An output folder with files in it is refused.

Needs: pip install python-pptx
In Claude's workspace a bare soffice hangs. Set SOFFICE to the wrapper of the pptx skill first:
    export SOFFICE="python3 <pptx skill>/scripts/office/soffice.py"
"""
import os, re, shlex, shutil, subprocess, sys
from pptx import Presentation
from pptx.util import Emu

A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"
FALLBACK = "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"
IMAGE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"


def pieces(node):
    """The text below a node, in order, skipping the picture copy of each equation."""       # R2
    for child in node:
        if child.tag == FALLBACK:
            continue
        if child.tag == M + "oMath":
            yield " $" + "".join(t.text or "" for t in child.iter(M + "t")) + "$ "
        elif child.tag == A + "r":
            text = "".join(t.text or "" for t in child.iter(A + "t"))
            style = child.find(A + "rPr")
            bold = style is not None and style.get("b") == "1" and text.strip()
            yield f"**{text}**" if bold else text                                            # R3
        elif child.tag == A + "br":
            yield " "
        else:
            yield from pieces(child)


def paragraphs(element):
    """One line per paragraph, indented by its level."""
    lines = []
    def walk(node):
        for child in node:
            if child.tag == FALLBACK:
                continue
            if child.tag == A + "p":
                text = re.sub(r"\s+", " ", "".join(pieces(child)).replace("****", "")).strip()
                props = child.find(A + "pPr")
                if text:
                    lines.append("  " * int(props.get("lvl", 0) if props is not None else 0) + "- " + text)
            else:
                walk(child)
    walk(element)
    return lines


def main(deck, out):
    if os.path.isdir(out) and os.listdir(out):                                                # R5
        sys.exit(f"{out} is not empty")
    os.makedirs(os.path.join(out, "media"), exist_ok=True)
    pres, doc, seen, shown = Presentation(deck), [f"# {os.path.basename(deck)}"], {}, []
    for n, slide in enumerate(pres.slides, 1):                                                # R1
        hidden = " (hidden)" if slide._element.get("show") == "0" else ""
        shown += [] if hidden else [n]
        doc.append(f"\n## Slide {n}{hidden}")
        for shape in sorted(slide.shapes, key=lambda s: (Emu(s.top or 0), Emu(s.left or 0))):
            doc += paragraphs(shape._element)
        for rel in slide.part.rels.values():
            if rel.is_external:                                                               # R4
                doc.append(f"- link: {rel.target_ref}")
            elif rel.reltype == IMAGE:
                part = rel.target_part
                if part.partname not in seen:
                    seen[part.partname] = f"s{n:02d}-{len(seen) + 1}.{part.partname.ext}"
                    with open(os.path.join(out, "media", seen[part.partname]), "wb") as f:
                        f.write(part.blob)
                doc.append(f"- picture: media/{seen[part.partname]}")
        frame = slide.notes_slide.notes_text_frame if slide.has_notes_slide else None
        if frame is not None and frame.text.strip():
            doc.append("\nNotes: " + frame.text.strip().replace("\v", "\n"))
    with open(os.path.join(out, "deck.md"), "w", encoding="utf8") as f:
        f.write("\n".join(doc) + "\n")
    print(f"{len(pres.slides)} slides, {len(seen)} pictures")

    office = shlex.split(os.environ.get("SOFFICE", "")) or [shutil.which("soffice")]
    if not office[0] or not shutil.which("pdftoppm"):
        print("slide pictures skipped: LibreOffice or pdftoppm not found")
        return
    pictures = os.path.join(out, "slides")
    os.makedirs(pictures)
    subprocess.run([*office, "--headless", "--convert-to", "pdf", "--outdir", out, deck], check=True, stdout=subprocess.DEVNULL, timeout=600)
    pdf = os.path.join(out, os.path.splitext(os.path.basename(deck))[0] + ".pdf")
    subprocess.run(["pdftoppm", "-jpeg", "-r", "110", pdf, os.path.join(pictures, "page")], check=True)
    os.remove(pdf)
    pages = sorted(os.listdir(pictures))
    if len(pages) != len(shown):
        sys.exit(f"{len(pages)} pictures for {len(shown)} visible slides: the numbers can't be trusted")
    for page, n in zip(pages, shown):                                                         # R1
        os.rename(os.path.join(pictures, page), os.path.join(pictures, f"s-{n:02d}.jpg"))
    print(f"{len(pages)} slide pictures")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
