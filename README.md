# Personal site

Source for my personal website: research, publications, CV and a few photographs.

**https://gakkichen.github.io**

Plain static HTML. A single `index.html` carrying its own CSS and vanilla
JavaScript, with images under `assets/`. No framework, no build step, no
dependencies to install.

- Libre Caslon Text and Source Sans 3, served by Google Fonts
- Fragment-based routing between the Home, Publications, CV and Life sections
- `assets/thumb/` is what the page displays; `assets/full/` loads only when a
  photo is opened
- `optimise-images.py` regenerates those two sizes after adding an image

Hosted on GitHub Pages.
