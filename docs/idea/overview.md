# Overview

cybercore-css is a pure CSS cyberpunk design framework: neon components, effects, utilities, design
tokens and 150+ SVG icons, published to npm as `cybercore-css` and served by jsDelivr and unpkg. A
page uses it from one `<link>` tag and `cyber-*` classes on plain HTML, for a single widget or for a
whole application (`cyber-app`, sidebar, overlays). There is no JavaScript runtime: state is styled
from native HTML state and ARIA attributes.

One set of Sass sources feeds every other way in: single modules as CSS or Sass, a Tailwind v4
theme, class and token types, design tokens, editor completion and icon files. What each is for:
`docs/DISTRIBUTION.md`.

The repository also holds the documentation site (`demo/`, React + Vite, deployed to GitHub Pages
at https://sebyx07.github.io/cybercore-css/), which consumes the framework as a user would, and the
page templates it shows (`examples/templates/`).

It is a public project with outside contributors, maintained by the developerz.ai agent under the
policy in `.dz/maintainer/maintainer.yml`. Where things live: `CLAUDE.md` § Layout. The design
rules: `src/scss/CLAUDE.md`.
