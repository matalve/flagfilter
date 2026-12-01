---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["404.html"]
---

# Surface brief: Flagfilter main page

Scope: the whole page (header, search, active-filter chips, filter key, flag grid,
phone results bar, flag modal, help modal) plus 404.html. Light and dark, en and es.
Visitor mode: Operate.

Audience and job: identifiers on a phone who remember a flag vaguely; enthusiasts at a
desk who compare and read. Task: describe → narrow → identify, and trust the answer.

Constraints: behaviour, filter logic, ?q= URLs, i18n keys, flagcdn images, affiliate
rel/disclosure, inline SVG sprite and CSP rules stay. A new font origin goes into the CSP
in the same PR. Anti-goals: cream paper, book-serif costume, illustrated birds or
ornament, mascots, colours that compete with flags, national motifs, quiz feel.

Open decisions taken at build: typeface; whether logo/favicons/opengraph.png change;
what replaces the continent animal icons.

## Direction contract

THESIS: Identify a flag the way a birder names a bird: by field marks, compared on a
plate. Refuses the category's teal-card SaaS catalogue with pill chips and "Learn more"
buttons.

OWN-WORLD: Modern field guide, not antique. Deep field-green band (#23443a family) owns
the shell; cool coated-white plate ground; near-black ink; sage for marks and seams.
No saturated UI colour, so flags are the only full colour. Hairline seams, no shadows.
Small caps for mark labels, true italics for alternate names, tabular figures.

STORY: The visitor reads the key, ticks the marks they remember, watches the plate
shrink, sees under each flag which of their marks it carries, opens the species page.

FIRST VIEWPORT: Phone 390: green band (wordmark, language, help, theme), search, the
active-marks row, the key (colour swatches, then patterns and symbols as one-stroke
drawings), the plate's first row; the green results bar fixed at the bottom. Desktop:
band across, key in a left column, plate to the right in uniform 3:2 cells.

FORM: Field guide plates, #1 on the ordered list (the IMPECCABLE'S PICK card; the roll
assigned #6). seed:fc53b0d34a8acc7f

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
