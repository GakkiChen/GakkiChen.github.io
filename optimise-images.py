#!/usr/bin/env python3
"""
Prepare images for the site. Run from this folder after adding any photo:

    python3 optimise-images.py

Folder layout it maintains:

    assets/portrait.jpg     the one-off headshot, capped at PORTRAIT_MAX
    assets/full/            click-to-enlarge versions, capped at FULL_MAX
    assets/thumb/           what the page actually displays, capped at THUMB_MAX
    assets/_originals/      untouched originals of anything resized (gitignored)

You can drop a new photo straight into assets/ or into assets/full/ at any
size; this script files it into full/ and writes the matching thumb.

Safe to re-run. An original already archived in _originals/ is never
overwritten, and images already small enough are left alone.

Needs Pillow:  pip3 install --user Pillow
"""
import os, shutil, sys
from PIL import Image

HERE      = os.path.dirname(os.path.abspath(__file__))
ASSETS    = os.path.join(HERE, "assets")
FULL      = os.path.join(ASSETS, "full")
THUMB     = os.path.join(ASSETS, "thumb")
ORIGINALS = os.path.join(ASSETS, "_originals")

FULL_MAX,     FULL_Q     = 1800, 82
THUMB_MAX,    THUMB_Q    = 1000, 80
PORTRAIT_MAX, PORTRAIT_Q =  800, 85
PORTRAIT = "portrait.jpg"
EXTS = (".jpg", ".jpeg", ".png")


def save(im, path, quality):
    if path.lower().endswith(".png"):
        im.convert("P", palette=Image.ADAPTIVE, colors=256).save(path, "PNG", optimize=True)
    else:
        im.convert("RGB").save(path, "JPEG", quality=quality, optimize=True, progressive=True)


def archive(path):
    """Move a file into _originals/ without ever clobbering what is there."""
    dest = os.path.join(ORIGINALS, os.path.basename(path))
    if os.path.exists(dest):
        return None                      # already have an original under this name
    shutil.move(path, dest)
    return dest


def shrink_in_place(path, cap, quality):
    """Resize path down to cap, keeping the pre-resize file in _originals/."""
    w, h = Image.open(path).size
    if max(w, h) <= cap:
        return ""
    src = archive(path) or path          # if archiving was skipped, resize in place
    im = Image.open(src)
    im.thumbnail((cap, cap), Image.LANCZOS)
    save(im, path, quality)
    return "  (was %dx%d)" % (w, h)


def main():
    if not os.path.isdir(ASSETS):
        sys.exit("No assets/ folder next to this script.")
    for d in (FULL, THUMB, ORIGINALS):
        os.makedirs(d, exist_ok=True)

    # Anything loose in assets/ (other than the portrait) belongs in full/.
    for n in sorted(os.listdir(ASSETS)):
        src = os.path.join(ASSETS, n)
        if not os.path.isfile(src) or not n.lower().endswith(EXTS) or n == PORTRAIT:
            continue
        shutil.move(src, os.path.join(FULL, n))
        print("filed %s into full/" % n)

    total = 0

    if os.path.exists(os.path.join(ASSETS, PORTRAIT)):
        p = os.path.join(ASSETS, PORTRAIT)
        note = shrink_in_place(p, PORTRAIT_MAX, PORTRAIT_Q)
        kb = os.path.getsize(p) / 1024
        total += kb
        print("%-14s %6.0f KB%s" % (PORTRAIT, kb, note))

    names = sorted(n for n in os.listdir(FULL)
                   if n.lower().endswith(EXTS) and os.path.isfile(os.path.join(FULL, n)))
    if not names:
        print("\nNo photos in assets/full/ yet.")
        return

    print("\n%-14s %9s %9s" % ("", "full", "thumb"))
    for n in names:
        full_path = os.path.join(FULL, n)
        note = shrink_in_place(full_path, FULL_MAX, FULL_Q)

        im = Image.open(full_path)
        im.thumbnail((THUMB_MAX, THUMB_MAX), Image.LANCZOS)
        save(im, os.path.join(THUMB, n), THUMB_Q)

        kb_f = os.path.getsize(full_path) / 1024
        kb_t = os.path.getsize(os.path.join(THUMB, n)) / 1024
        total += kb_f + kb_t
        print("%-14s %6.0f KB %6.0f KB%s" % (n, kb_f, kb_t, note))

    print("\n%d photos. %.1f MB of images ship with the site." % (len(names), total / 1024))
    print("Reminder: filenames in index.html are bare, e.g. { file: \"p1.jpg\" }.")


if __name__ == "__main__":
    main()
