# Personal site

Source for my personal website: research, publications, notes on papers, CV and a few photographs.

**https://gakkichen.github.io**

Plain static HTML, in two parts:

- `index.html`: the main site. One file with its own CSS and vanilla JavaScript,
  and images under `assets/`. No framework, no build step.
- `notes/`: in-depth notes on papers, one folder per paper with its own text and
  figures. Built from `notes/<paper>/source/` by the scripts in `notes-build/`.
  The built pages are in the repository, so GitHub Pages serves them as they are.
- `stats.js`: anonymous visitor counts, without cookies.

- Libre Caslon Text and Source Sans 3, served by Google Fonts
- Fragment-based routing between the Home, Publications, CV and Life sections
- `assets/thumb/` is what the page displays; `assets/full/` loads only when a
  photo is opened
- `optimise-images.py` regenerates those two sizes after adding an image

Hosted on GitHub Pages.
