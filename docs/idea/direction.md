# Direction

> **Draft for the owner to correct.** Written on 2026-11-23 from `README.md`, `CHANGELOG.md` and the
> merged pull requests, updated on 2026-12-28 for 1.1. Two lines come from the owner: 1.0.0 was to be
> complete, imaginative and without known bugs; and on 2026-12-28 the owner asked for an ambitious 1.1
> here and in cybercore-charts, and left the decisions to the agent. The rest is a reading of what the
> project already does. Edit it in place, then remove this note. `scout.survey` stays at its default
> (`broken_only`) in `.dz/maintainer/maintainer.yml` until then.

## What the product is for

A cyberpunk look for any web page from one `<link>` tag: dark, neon, angular components, effects,
utilities, tokens and icons, with no JavaScript and no build step, usable from any stack. Readers:
people who copy a CDN URL into a page, people who add it to a bundler, Tailwind or Sass build, and
AI coding tools that read `llms.txt`.

## What "better" means here

Ranked as the merged work so far ranks it:

1. **Nothing users already rely on breaks.** Classes, tokens, layer order and the browser floor
   are public API (`CLAUDE.md` § Invariants). What 1.0 tells users: `docs/MIGRATION.md`.
2. **Accessible without effort.** Focus, contrast, reduced motion, high contrast and forced colours
   handled in the framework.
3. **Contributors are answered and their work lands.** Outside fixes and additions (#3, #5, #6, #7)
   are finished and released, credited by handle.
4. **Complete for common UI.** Components and states a page or an application needs, styled from
   native HTML and ARIA. The page templates (`examples/templates/`) show whole pages
   built with it.
5. **Easy to theme.** Overriding a token retints everything (semantic tokens, derived hue scales,
   `data-theme`).
6. **True docs.** The README, `llms.txt` and the demo site describe exactly what the build
   contains.
7. **Small.** The CDN bundle stays under its size budget. What few pages need ships outside it, in
   `cybercore.full.min.css` and `dist/modules/`.

## Out of bounds

The policy's `triage.non_goals` in `.dz/maintainer/maintainer.yml` is the list (no shipped
JavaScript or runtime dependency, no framework wrappers, no light default theme, no renamed public
names outside a major release, among others). It is linked here, not copied.

## Next

Found while 1.1 was made, and not done. Ranked: the monthly `improve` run takes the first line that can
be done now, and takes it out of this list. A line marked _owner_ changes what existing pages look like,
and waits for the owner.

1. **Behaviour tests in Firefox.** They run in Chromium and WebKit, and 1.0 shipped a progress ring
   that was always full in Firefox.
2. **Large text on a phone.** At 200% on a 390 px screen the `h1` and `cyber-gauge--lg` of the
   operations template leave the screen, and an alert inside a card is one letter wide. `kit.large-text`
   is there for it.
3. **Room in the default bundle.** 1.3 KB of its 39 KB budget is left after 1.1, for fixes: find some before the
   next component goes in, or ship that one on demand.
4. **Column spans that follow their container.** `cyber-col-span-*` folds by the width of the window, so
   in a narrow column of a wide page it still makes the grid overflow.
5. **The missing steps of the spacing utilities.** `cyber-px-xl` and `cyber-m-xl` do not exist while
   `cyber-py-xl` and `cyber-p-xl` do, so people guess wrong.
6. **Smaller docs pages.** Every module page downloads the docs of all modules, about 56 KB gzipped.
7. **Dialogs, drawers and popovers that fade out in Firefox and Safari.** The rules are there and start
   by themselves once those browsers support `overlay`: check, and drop this line then.
8. _owner_ **One scale for stacking, and themed text selection.** `cyber-z-*` (1000 to 1070) and `--z-*`
   (50 to 1300) disagree, and no rule reads `--color-selection-bg`. Both fixes restyle pages: for 2.0.

## Open questions for the owner

- Is the order under "better" right, in particular contributors ahead of new components?
- Should a light palette ship as a file to opt in to? Dark by design is the rule, and #77 asked for a
  light theme. The 35 lines of tokens in the answer there make five page templates light without a
  contrast error; a shipped file would need every component and colour variant checked.
