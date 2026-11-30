# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Identifiers (primary):** someone who has seen a flag they cannot place (travel,
  TV, sport, a photo) and wants to know which country it belongs to. Usually a short,
  goal-directed visit, often on a phone, with only a remembered impression of the flag.
- **Flag enthusiasts:** vexillology and quiz-minded visitors who browse, compare and
  read about flags and their symbolism.

Both audiences use the site in English or Spanish.

## Product Purpose

Flagfilter narrows the world's flags (254 entries in `flaginfo.json`) down to a match
from what the visitor remembers: colors, pattern, symbols, continent, or part of a
name. Success is the visitor finding the flag they saw, quickly, and trusting that the
answer is right.

## Positioning

- **Describe, don't upload.** The visitor picks the visual attributes they remember and
  every active filter must match. No image is needed, unlike reverse image search, and
  no scrolling through an alphabetical list, unlike Wikipedia.
- **Curated tags.** Every flag's tags are reviewed by a human in audit batches
  (`tag-audit/`, #174), and flag images are checked against a baseline before upstream
  changes are accepted (`flag-baseline/`). Tag accuracy is the product's quality moat.

## Operating Context

- Search box takes country names (in English or the page language), alternate names
  (`burma`, `usa`) and filter words; `/` focuses it.
- Filter groups (defined in `js/filter-config.js`): color, continent, pattern, symbol,
  motive, people or clothing, ideology, text. Greyed-out buttons would yield no flags.
- Flag detail modal: symbolism, fun facts, related-flag links, the flag's tags and
  search words, an Amazon shop link, and an issue-report form (Telegram / GitHub).
- The URL carries search and filters (`?q=`, `?lang=`), so a copied link reopens the
  same view in any language.
- Grid sorted alphabetically by localized name; order changes with language.
- Help and about modal behind the `?` button; dark mode toggle.

## Capabilities and Constraints

- Static frontend on Cloudflare Pages with Pages Functions; no framework, no build step
  today. Repository-level constraints (CSP in `_headers`, zone security rules on file
  names, i18n keys for every string, SVG icon sprite) are documented in `AGENTS.md`.
- Languages: English and Spanish. Flag prose is also translated by volunteers in
  POEditor.
- Flag images come from flagcdn.

## Brand Commitments

- Name: **Flagfilter**.
- **Revenue stays discreet.** Amazon Associates links (and any donation option) may
  exist but must never take over or interrupt identifying a flag. Affiliate links keep
  their `rel` attributes and localized disclosure.
- **No tracking beyond Cloudflare Web Analytics.** No cookie banners, no third-party
  trackers.

## Evidence on Hand

- Real content: flag data, tags, symbolism and fun facts in `flaginfo.json` and
  `i18n/flags/*.json`.
- Assets: favicons, `icon-c.svg`, `icon-c-square.svg`, `opengraph.png`.
- No testimonials, user counts or press exist. Web Analytics undercounts by design, so
  do not quote traffic figures as audience size.

## Product Principles

1. **Identification first.** Every surface serves getting from a vague memory to the
   right flag; exploration and reading come second.
2. **Accuracy is the brand.** A wrong tag or wrong image costs more than a missing
   feature; curated data outranks breadth.
3. **Work from memory, not perfect input.** Accept partial, loose, or localized
   descriptions and narrow gracefully.
4. **Unobtrusive by default.** No tracking, no nagging, and monetization that never
   gets in the way.
