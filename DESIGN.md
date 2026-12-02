---
name: Flagfilter
description: Identify a flag the way a birder names a bird, by field marks compared on a plate.
colors:
  band: "#1d4537"
  band-raised: "#275545"
  binding: "#8fbfa5"
  band-ink: "#ffffff"
  band-muted: "#c9dbd2"
  band-seam: "rgba(255, 255, 255, 0.18)"
  ground: "#e4ede7"
  plate: "#ffffff"
  recess: "#d6e2da"
  ink: "#1c2622"
  ink-muted: "#4d5c55"
  seam: "#d5ddd8"
  seam-strong: "#b4c2ba"
  mark-bg: "#e9efeb"
  mark-hover: "#dce6e0"
  mark-active-bg: "#23443a"
  mark-active-ink: "#ffffff"
  mark-drawing: "#2e7d5b"
  mark-text: "#4a6b5b"
  heading: "#1f5a45"
  link: "#2c6a52"
  link-hover: "#1d4a39"
  focus: "#3d7a62"
  error: "#b3261e"
  success: "#2e7d4f"
  overlay: "rgba(12, 20, 17, 0.62)"
  chip-ink: "#10201a"
  band-dark: "#1e3a2f"
  band-raised-dark: "#284a3d"
  band-ink-dark: "#f1f5f2"
  band-muted-dark: "#a9c2b5"
  band-seam-dark: "rgba(255, 255, 255, 0.16)"
  ground-dark: "#13201a"
  plate-dark: "#17241e"
  recess-dark: "#0e1814"
  binding-dark: "#3f6e58"
  ink-dark: "#e6ece8"
  ink-muted-dark: "#a7b6ae"
  seam-dark: "#2b3a33"
  seam-strong-dark: "#3c4f45"
  mark-bg-dark: "#1f2c26"
  mark-hover-dark: "#283830"
  mark-active-bg-dark: "#b9d3c5"
  mark-active-ink-dark: "#10201a"
  mark-drawing-dark: "#7fc7a2"
  mark-text-dark: "#9fbcae"
  heading-dark: "#8fd0ae"
  link-dark: "#8cc3a8"
  link-hover-dark: "#b4dbc7"
  focus-dark: "#8cc3a8"
  error-dark: "#f2938c"
  success-dark: "#8fd1a8"
  overlay-dark: "rgba(0, 0, 0, 0.7)"
  swatch-red: "#d52b1e"
  swatch-blue: "#1f5fbf"
  swatch-green: "#138a3f"
  swatch-yellow: "#f4c400"
  swatch-white: "#ffffff"
  swatch-black: "#111111"
  swatch-brown: "#7b4a26"
  swatch-purple: "#6a3d9a"
  swatch-orange: "#e8771e"
typography:
  display:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.6rem"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  key-mark:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.2
  label:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
    letterSpacing: "0.08em"
  field-mark:
    fontFamily: "'Libre Franklin', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  control: "4px"
  plate: "6px"
  sample: "2px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
components:
  band-control:
    backgroundColor: "transparent"
    textColor: "{colors.band-ink}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    size: "40px"
  band-control-hover:
    backgroundColor: "{colors.band-raised}"
  search-input:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 56px 0 44px"
    height: "48px"
  key-mark:
    backgroundColor: "{colors.mark-bg}"
    textColor: "{colors.ink}"
    typography: "{typography.key-mark}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "40px"
  key-mark-hover:
    backgroundColor: "{colors.mark-hover}"
  key-mark-active:
    backgroundColor: "{colors.mark-active-bg}"
    textColor: "{colors.mark-active-ink}"
  active-filter-chip:
    backgroundColor: "{colors.band-muted}"
    textColor: "{colors.chip-ink}"
    rounded: "{rounded.control}"
    padding: "0 8px 0 12px"
    height: "36px"
  key-panel:
    backgroundColor: "{colors.plate}"
    rounded: "{rounded.plate}"
    width: "320px"
  flag-cell-image:
    backgroundColor: "{colors.recess}"
    rounded: "{rounded.control}"
  flag-cell-name:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  field-mark:
    textColor: "{colors.mark-text}"
    typography: "{typography.field-mark}"
  field-mark-match:
    textColor: "{colors.ink}"
  button-filled:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-filled-hover:
    backgroundColor: "{colors.band-raised}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.mark-bg}"
  flag-tag:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  results-bar-show:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-ink}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "48px"
  modal:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    rounded: "{rounded.plate}"
    padding: "32px"
    width: "760px"
---

# Design System: Flagfilter

## Overview

**Creative North Star: "Field Guide Plates"**

Flagfilter reads like a modern field guide, not an antique one. A deep field-green band carries the shell; below it a key of marks lies as a white leaf beside a plate of specimens on pale sage, the way a field guide's plates are tinted. The visitor ticks the marks they remember, the plate shrinks, and under every flag a short line of field marks says which of their marks it carries and what else to look for. The flag is the specimen and the only thing on the page allowed full colour; every interface colour is a green-grey from the same family, so nothing competes with a red, a gold or a blue that belongs to a country.

The density is a reference book's: many specimens per screen, uniform 3:2 cells, labels set small and tracked. Panels divide on hairline seams rather than shadows, corners are barely softened, and nothing is a pill. Light and dark are both first-class; dark keeps the band, darkens the ground to near-black green and inverts the active mark to pale sage on dark ink.

The world refuses the category's teal-card catalogue with pill chips and "Learn more" buttons, and equally refuses the costume of an old book: no cream paper, no book serif, no illustrated birds or ornament, no national motifs, no quiz feel.

**Key Characteristics:**
- Field-green band shell; cool white plate and key below it.
- Flags are the only saturated colour; colour swatches are fixed flag-like hues.
- Hairline seams instead of shadows; shadows only on what floats.
- Two radii (4px controls, 6px plates); nothing is a pill.
- One typeface, Libre Franklin, with tracked uppercase for key labels and true italic for alternate names.
- Patterns and symbols drawn as one-stroke icons; every other mark is a word.

## Colors

A single green-grey family from deep field green to coated white, with sage for marks and seams, and no saturated interface colour at all.

### Primary
- **Field Green** (band): the shell. The header band, the filled primary button, the phone results bar and the scroll-to-top tile. In light mode it is also the active key mark, so a ticked mark reads as a piece of the band set into the key.
- **Raised Field Green** (band-raised): hover on anything sitting on the band, and the dark-mode search field.
- **Band Sage** (band-muted): secondary text on the band (the flag counter, the wordmark's hover), the focus ring inside the band, and the fill of the active-filter chips, which carry dark chip ink.

### Secondary
- **Mark Sage** (mark-drawing): the stroke of the one-stroke pattern and symbol drawings in the key, and the colour of a flag's own unticked field marks on the plate.
- **Guide Green** (link / link-hover): text links, prose cross-links in the species page, the text-style utility buttons, and a flag name under hover.

### Neutral
- **Plate Sage** (ground): the page behind the key and the plate, a pale sage like a tinted plate.
- **Binding Rule** (binding): the 3px pale rule along the bottom of the band, like the binding edge of a cover.
- **Key Heading Green** (heading): the key's section and group titles.
- **Drawn Mark Green / Mark Text** (mark-drawing / mark-text): the stronger green for the one-stroke drawings, which are pictures; the quieter sage for field-mark words, which need text contrast on the plate.
- **Plate White** (plate): the key panel, the search field, modals, menus, tags and the phone results bar.
- **Recess** (recess): the leftover space in a 3:2 cell around a flag of another proportion, and inset panels such as the species page's marks panel.
- **Ink** (ink) and **Muted Ink** (ink-muted): text, in two steps only.
- **Seam** (seam) and **Strong Seam** (seam-strong): hairline dividers and outlines; the strong seam outlines secondary buttons, form fields and the empty-state box.
- **Mark Ground** (mark-bg / mark-hover): an untouched key mark and its hover, also the hover wash for outline buttons and menu options.

### Swatches
The nine colour marks carry fixed, flag-like hues (swatch-red through swatch-orange), drawn as a 14px square with a 2px corner and a 1px inset edge so white shows on white and black on the dark ground. They are samples of flag colour, not interface colour, and they do not change between light and dark.

### Status
- **Error** and **Success**: only on the report form's status line and the error state; never decoration.

### Named Rules
**The Specimen Colour Rule.** The flags are the only saturated colour on the page. Every interface colour is drawn from the green-grey family; the only exceptions are the colour swatches, which are samples of flag colour, and the two status colours.

**The Two Modes Rule.** Every colour token has a dark value (the `-dark` keys). Light and dark are both first-class; nothing is designed in one and inverted for the other. Where a band-green fill would sink into the dark ground (filled buttons, the results bar), dark mode uses the pale active-mark pair instead.

## Typography

**Body Font:** Libre Franklin (with system-ui, -apple-system, Segoe UI, sans-serif). Loaded from Google Fonts as one variable file covering 400 to 600 (28 KiB for the latin subset) and one 400 italic (16 KiB), measured 2026-12-01; in production Cloudflare Fonts serves it same-origin. 404.html loads nothing off-origin and falls back to the system sans by necessity.

**Character:** A classic American gothic, warm and plain, with the signage-and-field-guide lineage of Franklin Gothic; legible at small sizes and in tracked capitals, so a single family can carry the wordmark, the specimen names and the mark labels without a display face. Its true italic carries alternate names.

### Hierarchy
- **Display** (600, 1.75rem, 1.1, -0.01em): the Flagfilter wordmark in the band only; 1.5rem at 600px and below.
- **Headline** (600, 1.6rem, 1.2): the species-page title (the country name in the flag modal).
- **Title** (600, 1rem, 1.3, balanced wrap): a flag's name under its cell.
- **Body** (400, 1rem, 1.5): prose in modals, capped at 68ch; the search field.
- **Key mark** (400, 0.9rem, 1.2): the words on key buttons; chips use 500 at 0.875rem.
- **Label** (600, 0.8rem, 0.08em tracking, uppercase): the key's section headings ("Filter by color", "More filters") and help headings; sub-group headings use 0.06em in muted ink, as do the species page's 0.75rem term labels.
- **Field mark** (400, 0.8rem, 1.4, sentence case): the line of marks under each flag; ticked marks at 500 in ink. They annotate the flag, so they stay quieter than its name.

Counts use tabular figures (the flag counter and the results bar). Alternate names in the species page are set in true italic (0.9rem).

### Named Rules
**The Tracked Capitals Rule.** Key labels and section headings are set in tracked uppercase as a cited stand-in for small caps, since the Google Fonts subset is not guaranteed to carry `smcp` and synthesized small caps are worse. Field marks under the flags are not labels and stay in sentence case. If a font with real small caps is ever loaded, switch; never fake them.

**The One Family Rule.** Libre Franklin is the only typeface. Hierarchy comes from size, weight (400 to 600) and tracking, not from a second family.

## Layout

The page is a band across the top and, below it, a key beside a plate.

- **Container:** 1280px max, 32px padding (16px at 768px and below).
- **Band:** wordmark and three 40px controls on one row that wraps below about 380px; then search, count and Reset on one row (search max 880px); active-filter chips under it.
- **Desktop (1024px and up):** a 320px key column beside the plate, 32px apart. The key is sticky at 16px from the top and scrolls on its own. Colour, continent, pattern and symbol marks sit two to a row; other groups flow as words.
- **Plate:** an auto-fill grid of 180px-minimum cells, 32px row gap and 24px column gap (150px minimum and 24px/16px at 768px and below; 24px/12px at 600px and below). Every cell is 3:2.
- **Phone (600px and below):** the key runs full-bleed with no side border or radius so its marks get the width; the plate keeps a 16px gutter. The band's Reset becomes an icon-only 48px square, the `/` hint and the counter hide (the counter stays as the live region), and a fixed results bar at the bottom carries "Show N flags" and a labelled Reset. The page reserves 5.5rem at the bottom for it.
- **480px and below:** colour marks at 100px minimum; patterns, symbols and continents two to a row so long words stay whole.
- **Spacing:** a 4px base, seven steps (4, 8, 12, 16, 24, 32, 48). Tap targets are 40px in the key and band, 44px in modals and forms, 48px for search and the results bar; chips are drawn at 36px with a 44px hit area.

## Elevation & Depth

Flat. Depth is carried by tone (ground, plate, recess) and by 1px seams. Nothing at rest has a shadow. Shadows belong to what floats over the page (the language menu, the modals) and to one state: a flag under the pointer lifts off the plate on the `lift` shadow (0 6px 16px).

### Shadow Vocabulary
- **Float** (`box-shadow: 0 12px 32px rgba(18, 33, 27, 0.22)`; dark `0 12px 32px rgba(0, 0, 0, 0.55)`): the language menu and the modal panel, above a 62% green-black overlay (70% black in dark).
- **Sample edge** (`box-shadow: 0 0 0 1px` seam or seam-strong): a 1px ring, not a shadow, that keeps white-edged flags from bleeding into the surface on language flags, family-mark flags and the modal flag.

### Named Rules
**The Seam Rule.** Panels and sections divide on hairline seams (1px, seam colour), never on shadows. If something does not float or lift under the pointer, it gets no shadow.

## Shapes

Barely softened rectangles. Two radii only: 4px on every control (buttons, marks, chips, fields, tags, flag cells, menus) and 6px on plates (the key panel, modals, the report form, the empty-state box, the cell's hit area). A third, 2px, exists only on miniature samples: colour swatches and flag thumbnails. Nothing is a pill and nothing is a circle, except the report form's pending spinner.

**The No Pill Rule.** No element takes a fully rounded radius. A chip is a 4px rectangle like any other control.

## Components

### Buttons
Quiet, rectangular, one geometry with two fills.
- **Shape:** 4px corners, 44px minimum height in modals and forms.
- **Filled (primary):** field green with white ink (Wikipedia, Submit, Close after sending); hover raises to band-raised. In dark mode the fill is the pale active-mark pair.
- **Outline (secondary):** transparent with a strong-seam edge and ink text (the affiliate Shop link, Cancel); hover washes in mark ground.
- **Text button:** guide-green words at 0.875rem/500, underline on hover, for the species page's utility row.
- **Band controls:** 40px square tiles with a translucent white seam, transparent until hover.

### Key marks
The key's buttons are the system's main control.
- **Rest:** mark-ground fill, no border, 4px, 40px minimum, words at 0.9rem, left-aligned and wrapping.
- **Hover:** mark-hover.
- **Active (ticked):** band green with white ink in light; pale sage with dark ink in dark. A drawn icon takes the ink colour when active.
- **Disabled (would leave no flags):** transparent with a seam outline, muted ink at 55% opacity, not interactive.
- **Content:** colour marks lead with a swatch; pattern and symbol marks lead with a 20px one-stroke drawing in mark sage; flag-family marks lead with a 20x15 real flag; everything else is words alone.

### Active-filter chips
Removable chips under the search box, in the band: band-sage fill, dark chip ink at 0.875rem/500, 36px tall, a small x icon at 70% opacity. Colour chips repeat their swatch at 12px. Hover lifts to white.

### Inputs / Fields
- **Search:** 48px, plate white, no border, 4px, magnifier inset left and a `/` key hint inset right. In dark mode it sits as band-raised with a band seam and band ink. Focus is a 2px band-sage ring.
- **Form fields:** 44px, plate white, strong-seam border, 4px. Focus uses the global 2px focus ring at 2px offset.

### Navigation
The band is the only navigation: the wordmark doubles as a reset control, then language (a flag and a caret opening a floating menu of flags), help and theme, all as band tiles.

### Flag cell (signature)
The plate's specimen. A 3:2 recess with the flag fitted whole by `contain`, 4px corners; the name below in Title; the field marks below that. The whole cell is the button: an invisible hit area laid 6px past the cell with a 6px radius opens the species page. The cell answers a pointer: on hover-capable devices the flag lifts 4px, scales to 1.02, takes the lift shadow and sharpens slightly (saturate 1.08, contrast 1.03) over 0.2s on an ease-out curve, and the name turns guide green; keyboard focus gives the same lift. A press sets it back down (1px, 0.99, no shadow, 0.08s). Key marks, chips and the results button give 1px under a press. Reduced motion removes every transform.

### Field marks (signature)
The line of marks under each flag, in sentence case at 0.8rem. Ticked patterns, symbols and other marks come first, in ink at 500 (ticked colours and continents are left out: the image shows the colours, and a continent is not on the flag); then the flag's own unticked marks in mark sage at 400; four in all, except that a flag always keeps two of its own marks, so with three or more ticked the line runs longer rather than repeating the chips. With nothing ticked the line shows the flag's first four marks, so the next mark to look for is in front of the visitor.

### Empty plate
When nothing matches, the plate shows a dashed recess with the no-results line and an outline Reset under it, so the way back sits where the visitor is looking; Reset returns focus to the search box.

### Skip link
The first Tab stop is "Skip to the flags": off screen until focused, then a plate-white tile at the top left over the band. It moves focus to the plate so the next Tab lands on the first flag.

### Results bar (phone)
Fixed to the bottom at 600px and below, on plate white over a seam: a full-width "Show N flags" button in band green with tabular figures, and a labelled outline Reset when filters are active. Disabled (no results) it falls back to mark ground and muted ink.

### Modals
The species page and the help page: plate white, seam edge, 6px, float shadow, 32px padding (24px at 768px and below), 760px wide (640px for help). A 44px close tile sticks to the top of the scrolling panel. The owner likes it anchored there and wants the reading area kept as wide as possible, so there is no header row and no reserved gutter beside the text; the tile carries a ring of the panel's colour so scrolled text is not cut beside it. The modal flag sits up to 420px wide with a 1px seam ring. Tags and search words sit in a recess panel as 32px plate-white tags.

### Not-found page
404.html repeats the core tokens inline (band, ground, plate, ink, seam, link) and follows the system preference for dark. It is a band with the wordmark over a single 6px plate holding both languages, split by a seam.

### Mark and share image
The mark is a two-colour flag on a pole, drawn in white on field green with the pale binding rule along the bottom edge: the key's one-stroke flag drawing made solid enough to hold at 16px. Three hand-tuned SVG sources, all pixel-aligned at their size: `icon-c.svg` (16px, 1px stroke), a 32px variant (2px stroke) and a 64-unit variant for 180px and up. The favicons, `apple-touch-icon.png` (square, iOS rounds it) and the Android icons are rendered from them; `safari-pinned-tab.svg` is the black silhouette. `opengraph.png` (1200x627) shows the band beside a plate of six real flags matching Red + Star, with their real field marks and count. Every raster embeds its origin (`impeccable embed-prompt --read <file>`).

## Do's and Don'ts

### Do:
- **Do** keep the flags the only saturated colour; take every interface colour from the green-grey tokens.
- **Do** give every new colour a dark value and check both modes.
- **Do** divide with 1px seams; reserve the float shadow for menus and modals.
- **Do** use 4px for controls and 6px for plates; 2px only for miniature samples.
- **Do** draw new pattern or symbol marks as one-stroke 24px icons (1.6 stroke, round caps and joins, `#i-pat-*` / `#i-sym-*` in the inline sprite); give other mark groups words.
- **Do** set key labels in tracked uppercase, field marks in sentence case, alternate names in true italic, and counts in tabular figures.
- **Do** make a whole specimen cell the hit area rather than adding a button inside it.
- **Do** keep the 3:2 cell with `contain` so no flag is cropped.

### Don't:
- **Don't** add a saturated UI accent, gradient or brand colour that competes with a flag.
- **Don't** use pill shapes or fully rounded chips.
- **Don't** put shadows on resting cards, marks or panels.
- **Don't** add cream paper, book serifs, illustrated birds, ornament, mascots or national motifs.
- **Don't** add a second typeface, or synthesize small caps.
- **Don't** add "Learn more" buttons to flag cells.
- **Don't** draw icons as filled glyphs, icon fonts or CDN icon sets in the key.
