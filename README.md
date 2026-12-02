# Flagfilter

Flagfilter is a Cloudflare Pages app for exploring, searching, and filtering national flags.

## Runtime

- Production runs on Cloudflare Pages
- Static frontend files live in the repository root
- The issue reporting endpoint is `functions/api/report-issue.js`
- `functions/index.js` serves `/`. For `?lang=es` it rewrites the page head (title,
  description, canonical, `og:*`, `<html lang>`) from `i18n/ui/es.json`, so search engines
  and link previews see the Spanish page as its own page before any script runs. Every
  other request gets `index.html` untouched (#243)
- `404.html` is served with status 404 for any path that matches no file. Without it, Pages
  treats the project as a single-page app and answers every unknown path with `index.html`
  and status 200 (#232)

## Main features

- Search by country name, tag, continent, or alternate name (`burma`, `usa`, `cote divoire`); a
  continent typed in the box (`europe`, `europa`) gives the same flags as its filter button, and
  narrows other words (`red europe`). It matches as a whole word, so `north` still means North
  Korea and not every flag in North America. A tag can also
  be typed as its button reads in the UI language (`estrella` in Spanish). Several words narrow
  the list even when they are separate tags: `blue star` finds the blue flags with a star, while a
  phrase that matches as typed stays one phrase (`south africa` does not also find South Sudan)
- Filter by color and other visual attributes
- Field marks under each flag: up to three of its patterns, symbols and other marks that the key
  has not ticked yet, so the next thing to look for is in view
- Active filters shown as removable chips under the search box, so a value turned on inside the
  collapsed "More filters" section, or by a link, stays visible
- Flag detail modal with inline related-flag links, and a collapsed list of the flag's filter tags and search words
- English and Spanish UI
- Help and about modal (the `?` button) on search, filters, flag order and links, with clickable examples
- Report issues to Telegram, GitHub Issues, or both
- Floating scroll-to-top button once the page is scrolled down
- On a phone (600px and narrower), a bar fixed to the bottom of the screen shows how many flags
  match, jumps to them, and offers Reset while a filter or search is active. The header counter
  is hidden there but stays the live region that announces the count to screen readers

## Local development

- Install: `npm install`
- Local Pages runtime: `npm run dev`
- Playwright tests: `npm run test:e2e`

## Configuration

Secrets go in Cloudflare, not in the repository.

Required for Telegram reporting:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

Required for GitHub issue creation:

- `GITHUB_TOKEN`
- `GITHUB_OWNER`
- `GITHUB_REPO`

Optional:

- `GITHUB_ISSUE_LABELS` default: `reported-from-site`
- `GITHUB_ISSUE_LABEL_PREFIX` default: `flag`
- `TURNSTILE_SECRET_KEY` enables Cloudflare Turnstile verification on `/api/report-issue`

Turnstile bot protection is split across two keys:

- the **site key** is public and lives in `script.js` (`TURNSTILE_SITE_KEY`); an empty
  value renders no widget
- the **secret key** is a Cloudflare Pages secret (`TURNSTILE_SECRET_KEY`); when it is
  unset the server skips verification entirely

Set the site key before the secret. A site key without a secret is harmless — the
widget renders and reports still go through — while a secret without a site key
rejects every report with 403, because no token is ever minted. Pages reads
environment variables at deploy time, so a new secret needs a redeploy to take
effect, in both the Production and Preview environments.

`GITHUB_OWNER` and `GITHUB_REPO` are also defined in `wrangler.toml`.

## Report issue behavior

`/api/report-issue` can send reports to:

- Telegram
- GitHub Issues
- both at the same time

GitHub issues use this format:

- title: `User report - <Flag name> (<flag code>)`
- body starts with `## Report`
- user email addresses are not published
- labels include one base label, one issue-type label, and one automatic flag label such as `flag:se`

If GitHub issue creation succeeds, the frontend can show a direct link to the created issue.

## Internationalization

- UI strings live in `i18n/ui/<lang>.json`
- Flag text overlays live in `i18n/flags/<lang>.json`
- Base source data (including the per-flag `continent` field used by the continent filter) stays in `flaginfo.json`
- Supported languages today: `en`, `es`

Language selection priority:

1. `?lang=<code>`
2. saved `localStorage` language
3. browser language
4. `en`

Fallback behavior:

- missing or whitespace-only UI strings fall back to English
- missing or whitespace-only flag overlay values fall back to `flaginfo.json`

URL query behavior:

- `?q=...` can prefill the search field on load
- recognized filter terms such as `red`, `europe`, or `cross` activate the matching filter buttons
  and open the filter section they sit in, for that visit only
- so do the button labels of the current UI language (`?lang=es&q=estrella` is the Star filter);
  the URL is rewritten with the English values, so a shared link works in every language
- a run of words that spells a whole flag name stays search text: `cabo verde` finds Cape Verde
  rather than applying the green filter to `cabo`
- every active filter must match: `?q=star moon` shows flags with a star *and* a moon, not either
- remaining query terms stay in the search field
- `Reset` clears both the UI state and the `q` parameter

Search engines: `/` and `/?lang=es` are the two indexable URLs. Both are listed in
`sitemap.xml` and linked with `hreflang` in `index.html`. The English title and description
in `index.html` must equal `page_title` and `meta_description` in `i18n/ui/en.json`; a test
checks it. The Spanish ones come from `es.json` through `functions/index.js`, which the test
suite cannot exercise: check it on the deployed site.

Inline modal links like `?q=france` are resolved against base flag data so they keep working in translated views.

## Translation workflow

Flags-only POEditor sync script: `scripts/poeditor-flags-sync.sh`

Required environment variables:

- `POEDITOR_API_TOKEN`
- `POEDITOR_PROJECT_ID`

Examples:

- Pull, to a scratch path for comparison: `scripts/poeditor-flags-sync.sh pull es /tmp/es-poeditor.json`
- Push, once the comparison says that is the right direction: `scripts/poeditor-flags-sync.sh push es i18n/flags/es.json`

Set the two variables with `export` in the shell you are working in, rather than
inline on the command, so the token does not land in shell history.

Validation and coverage:

- `scripts/validate-flags-i18n.sh i18n/flags/es.json flaginfo.json`
- `scripts/validate-flags-i18n.sh --strict-empty i18n/flags/es.json flaginfo.json`
- `scripts/flags-translation-coverage.sh i18n/flags/es.json flaginfo.json`

Before syncing in either direction, check which way the drift goes. `pull` overwrites
the repository and `push` overwrites POEditor, both without asking, and the two copies
do drift: flag prose is edited by hand here, while POEditor holds whatever was last
uploaded. Download to a scratch path and compare first — never straight onto
`i18n/flags/es.json`, and run it from the repository root, since the output path is
relative to the working directory:

```
read -rs "POEDITOR_API_TOKEN?POEDITOR token: "
export POEDITOR_API_TOKEN
export POEDITOR_PROJECT_ID=654073

scripts/poeditor-flags-sync.sh pull es /tmp/es-poeditor.json
jq -n --slurpfile a i18n/flags/es.json --slurpfile b /tmp/es-poeditor.json '
  $a[0] as $repo | $b[0] as $poe |
  (($repo|keys) + ($poe|keys) | unique) as $ks |
  $ks[] | select($repo[.] != $poe[.]) |
  "=== \(.) ===\nrepo:     \($repo[.])\npoeditor: \($poe[.])\n"
' -r
```

Read the differing strings before choosing. A key that is empty in POEditor and filled
here is not a translation waiting to arrive — it is one that would be deleted by a
pull. So far the answer has always been `push`.

Changing flag prose obliges a sync. When `symbolism` or `funfacts` changes in
`flaginfo.json` or in an overlay, POEditor still holds the translation of the sentence
you replaced, and nothing will tell you.

Translation contributions are welcome:

- POEditor: <https://poeditor.com/join/project/P7N0JxV3wI>

## Tests and CI

- Playwright tests: `tests/e2e/app.spec.js`
- GitHub Actions workflow: `.github/workflows/ui-tests.yml`
- Data sources: `flaginfo.json` and `https://flagcdn.com/w320/{code}.png`
- `flaginfo.json` is validated in CI (required fields, unique codes, continent coverage, and that
  every `tags` entry is a filter term from `js/filter-config.js`): `node scripts/validate-flaginfo.mjs`.
  A word that should be searchable but has no button — `burma`, `usa`, `carpet` — goes in the
  flag's optional `aliases` array instead; both feed the search haystack.
- Flag images are watched for upstream changes weekly: see [Flag image watch](#flag-image-watch)
- UI Tests and CodeQL skip a pull request that only changes Markdown files or the tag
  audit's working files in `tag-audit/`. The *Tag audit* workflow instead dry-runs
  `scripts/apply-tag-audit.mjs` on such a PR, so a proposals file that would not
  apply fails before review rather than after.
- Flag cross-links (`<a href="?q=…">` inside `symbolism`/`funfacts`, in `flaginfo.json` and every
  `i18n/flags/*.json`) are validated in CI: `node scripts/validate-flag-links.mjs`. A link that
  resolves to nothing is not a visible error — the runtime drops the anchor and keeps the text —
  so the check exists to make that failure loud. Targets resolve against the English flag names
  and codes in `flaginfo.json` whatever language the prose is in, so a translated link target is
  a broken one.

## Flag image watch

Flag images are served from flagcdn at runtime and never re-read, so a country that
changes its flag changes the picture on the site while the tags, colours, symbolism
and fun facts keep describing the old one. Nothing breaks and nothing looks wrong —
the page is just incorrect until somebody notices by eye. This is the watchdog for
that.

`.github/workflows/flag-images.yml` runs `node scripts/sync-flag-images.mjs` every
Monday, and can be run on demand from the Actions tab. The script downloads
flagcdn's `w40` pack, compares it to `flag-baseline/`, and opens a pull request when
anything differs.

### What `flag-baseline/` is

40px-wide copies of every flag the site carries, one PNG per code, plus
`upstream-only.txt` listing codes flagcdn has that `flaginfo.json` does not.

It is detection data, not assets. Nothing on the page references these images, and
nothing should start to — they exist so that a change arrives as a diff GitHub
renders side by side, which is a two-second judgement instead of a description to
interpret. Do not edit them by hand: the whole point is that they say what flagcdn
served the last time a human agreed to it.

### When a pull request arrives

It will be titled *Flag images changed upstream*, and the diff is the evidence:
each changed flag shown before and after. Merging accepts the new baseline, which
is why the workflow cannot do it — a human has to look at the pictures.

Merging is not the end of the job. A changed flag invalidates more than the image,
and the PR body lists it per flag:

- colour tags, and any pattern, symbol or motive tag that described the old design
- `symbolism` and `funfacts` in `flaginfo.json` **and** every `i18n/flags/*.json` overlay
- `adopted`, which is now a different date
- membership in the flag family filters

The PR may also report codes flagcdn has that the site lacks (a flag the site
cannot show) and codes the site carries that flagcdn dropped (the grid is
requesting an image that will not resolve).

UI Tests and CodeQL do not run on it. Both workflows ignore `flag-baseline/**`,
because a PR touching only those PNGs gives Playwright nothing to exercise and
CodeQL nothing to analyze — and since the PR is opened by a bot, a queued run
would sit awaiting approval rather than reporting anything. Cloudflare Pages
still builds a preview. The weekly CodeQL schedule scans the whole repository
regardless.

### When it fails

Failure is deliberate and loud, because a watchdog that fails quietly is worse than
none:

- **More than ten images differ.** That is not ten countries redesigning their flags
  in a week; it is a re-encode or a layout change upstream. Nothing is written and
  the job fails, so the noise never reaches a pull request. Check the pack by hand.
- **The host is unreachable, or the pack is not shaped as expected.** Same treatment.

`node scripts/sync-flag-images.mjs --pack=<zip>` compares against a local archive
instead of downloading one, which is how the logic gets exercised without network
access.

## Support

Donations are welcome:

- Ethereum: `0xfe963F3d5346cEdC24A92BF217745E9c4854C17`

![Ethereum QR Code](eth_qr.png)

## License

GPL-3.0-or-later. See `LICENSE`.
