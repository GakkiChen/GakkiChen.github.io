# notes-build

The tools that turn a journal club deck into a post under `notes/`. Visitors never see this folder. It is in the repository so that a post can always be rebuilt from its source.

## Where things are

```
notes/
  index.html              the Paper notes tab                            built
  shared/                 style and behaviour that every post uses
  <paper>/                one folder per paper
    index.html            the post                                       built
    cover.png             the picture in link previews, 1200 x 630       built
    interactive.js        behaviour of this post's interactive figures
    figures/              this post's images, and no others
      paper-fig2.webp       cropped from the paper
      mine-....webp         exported from the slides
    source/
      post.md             the text, with its status in the header
      drawings.mjs        diagrams, drawn in code
      widgets.mjs         the HTML of the interactive figures
notes-build/              this folder
```

- **Each paper has its own folder.** Deleting a folder removes the post and everything it used.
- **Images are files, not embedded in the text.** The browser loads each one only when the reader gets to it, git doesn't store the images again when the text changes, and the text stays readable.
- **"Built" files are outputs.** Change `source/` and rebuild. Never edit them by hand.

## Draft and published

The `status` line at the top of `post.md` decides:

| status | On the tab | In `.gitignore` | Pushed |
|---|---|---|---|
| `draft` | no | yes, as `notes/<paper>/` | no |
| `published` | yes | no | yes |

To publish a draft: change the status, delete its line in `.gitignore`, rebuild, test. The tests stop you if only one of the two was done. A published post can't link to a draft, so posts that link to each other are published together.

## Steps

Needs Node 18 or later, Python 3.9 or later, and Chrome for the screenshots. Run everything in this folder.

| Step | Command | Expected output |
|---|---|---|
| 1. Install, once | `npm install` and `pip install playwright python-pptx` | a `node_modules/` folder, which git ignores |
| 2. Read a deck | `python3 extract_deck.py deck.pptx out/` | `43 slides, 61 pictures`, then `42 slide pictures` |
| 3. Build | `node build.mjs` | one line per post, such as `delphi-2m: published, 38 figures, 35 min` |
| 4. Link preview | `python3 shots.py cover <paper>` | nothing on screen; `notes/<paper>/cover.png` is written |
| 5. Look at it | `python3 shots.py pages <paper> shots/` | `<paper> at 1100px: ... no problems`, and the same at 390px |
| 6. Test | `python3 test_notes.py` | `Ran 11 tests`, `OK` |
| Review copy | `node build.mjs --preview <paper> dir/` | `preview of <paper> in dir/`, one folder that works on its own |

Each script lists its rules at the top. The block syntax of `post.md` is at the top of `build.mjs`.

## Rules for figures

- Reuse a figure from a paper only if its licence allows it (CC BY). Credit it in the caption, and state the licence at the end of the post.
- Redraw everything else in `drawings.mjs`, including slide figures that came from other people.
- An interactive figure starts in its simplest state, has a way back to it, and the text walks the reader through it.
