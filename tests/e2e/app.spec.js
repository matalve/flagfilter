import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { FILTER_GROUPS, FILTER_KEYS } from '../../js/filter-config.js';
import { HELP_EXAMPLES } from '../../js/help.js';

async function gotoApp(page, language = 'en', query = '') {
  const params = new URLSearchParams({ lang: language });
  if (query) {
    params.set('q', query);
  }

  await page.goto(`/?${params.toString()}`);
  await expect(page.locator('.flag-card').first()).toBeVisible({ timeout: 15000 });
}

async function openFirstFlagModal(page) {
  await page.locator('.learn-more-btn').first().click();
  await expect(page.locator('#flagModalTitle')).toBeVisible();
}

async function openFlagModalBySearch(page, searchTerm) {
  const searchInput = page.locator('#searchInput');
  await searchInput.fill(searchTerm);
  await expect(page.locator('.flag-card')).toHaveCount(1);
  await page.locator('.learn-more-btn').click();
  await expect(page.locator('#flagModalTitle')).toBeVisible();
}

// Submitting a report loads Turnstile from challenges.cloudflare.com. Cloudflare
// is not what these tests exercise, and the test host is not one of the widget's
// allowed hostnames, so serve a stand-in that resolves the challenge immediately.
// It records how many widgets were rendered, which is what proves the challenge
// runs on submit rather than when the form opens.
const TURNSTILE_STUB = `
  (() => {
    const widgets = new Map();
    let nextId = 0;

    window.turnstile = {
      render(container, options) {
        window.__turnstileRenders += 1;
        const id = 'stub-' + (nextId += 1);
        widgets.set(id, options);
        return id;
      },
      execute(id) {
        const options = widgets.get(id);
        window.setTimeout(() => options && options.callback('stub-token-' + id), 10);
      },
      reset() {},
      remove(id) {
        widgets.delete(id);
      }
    };
  })();
`;

async function stubTurnstile(page) {
  await page.addInitScript(() => {
    window.__turnstileRenders = 0;
  });
  await page.route('**challenges.cloudflare.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: TURNSTILE_STUB
  }));
}

function createPhoneContext(browser, baseURL) {
  return browser.newContext({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
}

// The language control is a flag menu, not a <select>: open it, then pick the
// only other language's flag. See #194.
async function switchToSpanish(page) {
  await page.locator('#languageButton').click();
  await page.locator('.language-option[data-language="es"]').click();
}

async function waitForNextTask(page) {
  await page.evaluate(() => new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  }));
}

test.describe('Flagfilter UI flows', () => {
  test.beforeEach(async ({ page }) => {
    await stubTurnstile(page);
    await gotoApp(page, 'en');
  });

  test('the filter buttons in index.html match filter-config.js exactly', async ({ page }) => {
    // The buttons stay in the markup; every loop over "which filters exist"
    // reads the config. This is what keeps the two from drifting (#201).
    const buttonsByKey = await page.evaluate((keys) => {
      const found = Object.fromEntries(keys.map((key) => [key, []]));
      const unknown = [];
      document.querySelectorAll('.filter-btn').forEach((button) => {
        const key = keys.find((candidate) => candidate in button.dataset);
        if (key) {
          found[key].push(button.dataset[key]);
        } else {
          unknown.push(button.outerHTML);
        }
      });
      return { found, unknown };
    }, FILTER_KEYS);

    expect(buttonsByKey.unknown).toEqual([]);
    for (const group of FILTER_GROUPS) {
      expect(buttonsByKey.found[group.key], `data-${group.key} buttons`).toEqual(group.values);
    }
  });

  test('app shell loads with search and reset controls', async ({ page }) => {
    await expect(page).toHaveTitle(/Flagfilter/i);
    await expect(page.locator('#searchInput')).toBeVisible();
    await expect(page.locator('#resetFiltersButton')).toBeVisible();
    await expect(page.locator('.flag-card').first()).toBeVisible();
  });

  test('search filters flags and slash focuses the search input', async ({ page }) => {
    const searchInput = page.locator('#searchInput');
    const resetButton = page.locator('#resetFiltersButton');

    await searchInput.click();
    await expect(searchInput).toBeFocused();

    await searchInput.fill('sweden');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Sweden']);

    await page.locator('#resetFiltersButton').click();
    await expect(searchInput).toHaveValue('');

    await resetButton.focus();
    await expect(resetButton).toBeFocused();
    await expect(searchInput).not.toBeFocused();

    await page.keyboard.press('/');
    await expect(searchInput).toBeFocused();
  });

  test('a filter click inside the search debounce window still uses the typed text', async ({ page }) => {
    // Regression test: state.search is written on input, not when the 150 ms
    // debounce fires, so a click that lands before it must not filter on the
    // previous text (#202).
    await page.locator('#searchInput').fill('sweden');
    await page.locator('.filter-btn[data-color="blue"]').click();

    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3', { hasText: /^Sweden$/ })).toHaveCount(1);
    await expect.poll(async () => new URL(await page.url()).searchParams.get('q')).toBe('blue sweden');
  });

  test('q URL parameter activates matching filter buttons and keeps remaining search text', async ({ page }) => {
    await gotoApp(page, 'en', 'blue sweden');

    await expect(page.locator('#searchInput')).toHaveValue('sweden');
    await expect(page.locator('.filter-btn[data-color="blue"]')).toHaveClass(/active/);
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Sweden']);
  });

  test('reset clears q URL parameter and query-applied filters', async ({ page }) => {
    await gotoApp(page, 'en', 'blue sweden');

    await page.locator('#resetFiltersButton').click();

    await expect(page.locator('#searchInput')).toHaveValue('');
    await expect(page.locator('.filter-btn[data-color="blue"]')).not.toHaveClass(/active/);
    await expect.poll(async () => new URL(await page.url()).searchParams.get('q')).toBeNull();
  });

  test('color filters reduce the visible flag set', async ({ page }) => {
    const blackFilter = page.locator('.filter-btn[data-color="black"]');
    const initialCards = await page.locator('.flag-card').count();

    await blackFilter.click();
    await expect(blackFilter).toHaveClass(/active/);

    await expect.poll(async () => page.locator('.flag-card').count()).toBeGreaterThan(0);
    await expect.poll(async () => page.locator('.flag-card').count()).toBeLessThan(initialCards);
  });

  test('a second value in the same group narrows the result, never widens it', async ({ page }) => {
    // Regression test: non-colour groups combined their values with OR, so
    // adding Moon to Star grew the list from 95 to 98 while the greyed-out
    // state had promised the intersection (#206).
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();
    const cards = page.locator('.flag-card');

    await page.locator('.filter-btn[data-symbol="star"]').click();
    await expect.poll(() => cards.count()).toBeGreaterThan(0);
    const starOnly = await cards.count();

    await page.locator('.filter-btn[data-symbol="moon"]').click();
    await expect.poll(() => cards.count()).toBeLessThan(starOnly);
    await expect(page.locator('.flag-card h3', { hasText: /^Pakistan$/ })).toHaveCount(1);
  });

  test('colour filters match whole tag words, not substrings of the country name', async ({ page }) => {
    // Regression test: colours were derived with a substring test on the tags
    // string, which also carries the country name, so "greenland" made
    // Greenland a green flag (#200).
    await gotoApp(page, 'en', 'greenland');
    await expect(page.locator('.flag-card h3', { hasText: /^Greenland$/ })).toHaveCount(1);

    // With only Greenland in the result set, Green is greyed out because no
    // visible flag carries it, while its real colours stay available.
    await expect(page.locator('.filter-btn[data-color="green"]')).toBeDisabled();
    await expect(page.locator('.filter-btn[data-color="red"]')).toBeEnabled();
    await expect(page.locator('.filter-btn[data-color="white"]')).toBeEnabled();
  });

  test('communism ideology filter is enabled and returns its tagged flags', async ({ page }) => {
    // Expand "More filters" (collapsed by default) to reach the ideology buttons.
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    const communism = page.locator('.filter-btn[data-ideology="communism"]');
    await expect(communism).toBeEnabled(); // was permanently disabled when no flag carried the tag
    await communism.click();

    await expect(page.locator('.flag-card')).not.toHaveCount(0);
    await expect(page.locator('.flag-card h3', { hasText: /^China$/ })).toHaveCount(1);
  });

  test('selecting a flag family greys out families with no overlapping flags', async ({ page }) => {
    // Regression test: flag family was missing from the filter types that get
    // greyed out when they would return zero results, so its buttons stayed
    // active-looking regardless of what was already selected (#182).
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    const nordic = page.locator('.filter-btn[data-family="nordic"]');
    const panArab = page.locator('.filter-btn[data-family="pan-arab"]');

    await expect(panArab).toBeEnabled();
    await nordic.click();

    await expect(panArab).toBeDisabled();
    await expect(nordic).toBeEnabled();
  });

  test('an active filter button stays clickable when combined with a zero-result search', async ({ page }) => {
    // Regression test: updateFilterButtonStates disables any button that would
    // add a zero-match filter, but an already-active button combined with an
    // unrelated search also lands at zero results — disabling it then locks
    // out the only way to remove that filter (raised on #182's fix).
    await page.locator('.filter-btn[data-color="black"]').click();
    await expect(page.locator('.filter-btn[data-color="black"]')).toHaveClass(/active/);

    await page.locator('#searchInput').fill('zzzznomatch');
    await expect(page.locator('.flag-card')).toHaveCount(0);

    await expect(page.locator('.filter-btn[data-color="black"]')).toBeEnabled();
  });

  test('reset clears combined search and filter state', async ({ page }) => {
    const searchInput = page.locator('#searchInput');
    const yellowFilter = page.locator('.filter-btn[data-color="yellow"]');
    const resetButton = page.locator('#resetFiltersButton');
    const initialCards = await page.locator('.flag-card').count();

    await searchInput.fill('sweden');
    await expect(page.locator('.flag-card')).toHaveCount(1);

    await yellowFilter.click();
    await expect(yellowFilter).toHaveClass(/active/);
    await expect(page.locator('.flag-card')).toHaveCount(1);

    await resetButton.click();

    await expect(searchInput).toHaveValue('');
    await expect(yellowFilter).not.toHaveClass(/active/);
    await expect(page.locator('.flag-card')).toHaveCount(initialCards);
  });

  test('the site title is a keyboard-focusable button', async ({ page }) => {
    const titleReset = page.locator('#titleReset');
    await expect(titleReset).toHaveRole('button');
    await expect(titleReset).toHaveText('Flagfilter');
    await titleReset.focus();
    await expect(titleReset).toBeFocused();
  });

  test('clicking the site title resets search, filters, expanded sections and the q URL parameter', async ({ page }) => {
    await gotoApp(page, 'en', 'blue sweden');
    await expect(page.locator('.filter-btn[data-color="blue"]')).toHaveClass(/active/);

    // Expand "More filters" (collapsed by default) to confirm the title also collapses it.
    const moreSection = page.locator('.filter-section[data-section-id="more"]');
    await moreSection.locator('.filter-header').click();
    await expect(moreSection).not.toHaveClass(/collapsed/);

    await page.locator('#titleReset').click();

    await expect(page.locator('#searchInput')).toHaveValue('');
    await expect(page.locator('.filter-btn[data-color="blue"]')).not.toHaveClass(/active/);
    await expect(moreSection).toHaveClass(/collapsed/);
    await expect.poll(async () => new URL(await page.url()).searchParams.get('q')).toBeNull();
  });

  test('the scroll-to-top button appears on scroll and returns to the top', async ({ page }) => {
    await gotoApp(page, 'en');
    const scrollToTopBtn = page.locator('#scrollToTopBtn');

    await expect(scrollToTopBtn).toBeHidden();

    await page.evaluate(() => window.scrollTo(0, 800));
    await expect(scrollToTopBtn).toBeVisible();

    await scrollToTopBtn.click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('switching to Spanish updates key UI labels', async ({ page }) => {
    await switchToSpanish(page);

    await expect(page.locator('#resetFiltersButton')).toContainText('Reiniciar');
    await expect(page.locator('.filter-section').first()).toContainText('Filtrar por color');
    await expect(page.locator('.learn-more-btn').first()).toHaveText('Saber más');
  });

  test('flag image alt text is localized', async ({ page }) => {
    const searchInput = page.locator('#searchInput');
    const flagImage = page.locator('.flag-card img');

    await searchInput.fill('sweden');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(flagImage).toHaveAttribute('alt', 'Flag of Sweden');

    await switchToSpanish(page);
    await expect(flagImage).toHaveAttribute('alt', 'Bandera de Suecia');
  });

  test('English q search still works when the page is opened in Spanish', async ({ page }) => {
    await gotoApp(page, 'es', 'sweden');

    await expect(page.locator('#searchInput')).toHaveValue('sweden');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Suecia']);
  });

  test('q accepts a filter by its label in the UI language and writes it back in English', async ({ page }) => {
    // The button says "Estrella", so typing that is the Star filter. The URL
    // keeps the English value, so shared links work in every language. See #221.
    await gotoApp(page, 'es', 'estrella');

    await expect(page.locator('.filter-btn[data-symbol="star"]')).toHaveClass(/active/);
    await expect(page.locator('#searchInput')).toHaveValue('');
    await expect.poll(async () => new URL(await page.url()).searchParams.get('q')).toBe('star');
  });

  test('q accepts multi-word and accented labels in the UI language', async ({ page }) => {
    await gotoApp(page, 'es', 'america del sur vegetacion');

    await expect(page.locator('.filter-btn[data-continent="southAmerica"]')).toHaveClass(/active/);
    await expect(page.locator('.filter-btn[data-motive="vegetation"]')).toHaveClass(/active/);
    await expect(page.locator('#searchInput')).toHaveValue('');
  });

  test('q does not read another language\'s labels as filters', async ({ page }) => {
    // No flag matches, so gotoApp's wait for a card would never end.
    await page.goto('/?lang=en&q=estrella');

    await expect(page.locator('#searchInput')).toHaveValue('estrella');
    await expect(page.locator('.filter-btn.active')).toHaveCount(0);
    await expect(page.locator('.flag-card')).toHaveCount(0);
  });

  test('q keeps a flag name whole when a label is one of its words', async ({ page }) => {
    // "Verde" is the Spanish green button and a word in Cabo Verde, whose flag
    // has no green. Read as a filter, the country's own name found nothing.
    await gotoApp(page, 'es', 'cabo verde');

    await expect(page.locator('.filter-btn.active')).toHaveCount(0);
    await expect(page.locator('.flag-card h3')).toHaveText(['Cabo Verde']);
  });

  test('q keeps an English flag name whole when a filter value is one of its words', async ({ page }) => {
    await gotoApp(page, 'en', 'south africa');

    await expect(page.locator('.filter-btn.active')).toHaveCount(0);
    await expect(page.locator('.flag-card h3')).toHaveText(['South Africa']);
    await expect.poll(async () => new URL(await page.url()).searchParams.get('q')).toBe('south africa');
  });

  test('Spanish UI search box finds flags by a button label', async ({ page }) => {
    // Typing does not parse filters; it searches each flag's haystack, which
    // now carries its tags' labels in the UI language. See #221.
    const flags = JSON.parse(readFileSync('flaginfo.json', 'utf8'));
    const starCount = flags.filter((flag) => flag.tags.includes('star')).length;
    expect(starCount).toBeGreaterThan(0);

    await gotoApp(page, 'es');
    await page.locator('#searchInput').fill('estrella');
    await expect(page.locator('.flag-card')).toHaveCount(starCount);
  });

  test('q keeps accented text in the search field', async ({ page }) => {
    await gotoApp(page, 'es', 'españa');

    await expect(page.locator('#searchInput')).toHaveValue('españa');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['España']);
  });

  test('q keeps hyphenated text in the search field', async ({ page }) => {
    await gotoApp(page, 'en', 'timor-leste');

    await expect(page.locator('#searchInput')).toHaveValue('timor-leste');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Timor-Leste (East Timor)']);
  });

  test('search finds a flag by an alias the name does not contain', async ({ page }) => {
    // Aliases moved out of the tags string into their own field (#203); this
    // is what proves the field is wired into the search haystack.
    const cases = [
      ['burma', 'Myanmar'],
      ['great britain', 'United Kingdom'],
      ['carpet', 'Turkmenistan'],
      // Phrases the punctuation-free spelling gives you and the name does not.
      ['cote divoire', "Côte d'Ivoire (Ivory Coast)"],
      ['sao tome principe', 'São Tomé and Príncipe'],
      ['trinidad tobago', 'Trinidad and Tobago']
    ];
    for (const [term, expected] of cases) {
      await page.locator('#searchInput').fill(term);
      await expect(page.locator('.flag-card')).toHaveCount(1);
      await expect(page.locator('.flag-card h3')).toHaveText(expected);
    }
  });

  test('search folds diacritics on flag names', async ({ page }) => {
    // "sao tome" (no diacritics) must find "São Tomé and Príncipe". See #144.
    await page.locator('#searchInput').fill('sao tome');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['São Tomé and Príncipe']);
  });

  test('search with diacritics also matches', async ({ page }) => {
    await page.locator('#searchInput').fill('são tomé');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['São Tomé and Príncipe']);
  });

  test('search matches hyphenated names without the hyphen', async ({ page }) => {
    await page.locator('#searchInput').fill('timor leste');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Timor-Leste (East Timor)']);
  });

  test('search normalizes case and extra whitespace', async ({ page }) => {
    await page.locator('#searchInput').fill('  South   KOREA ');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['South Korea']);
  });

  test('Spanish UI search folds diacritics on translated names', async ({ page }) => {
    // "espana" (no tilde) must find "España" in the Spanish UI. See #144.
    await gotoApp(page, 'es');
    await page.locator('#searchInput').fill('espana');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['España']);
  });

  test('Spanish UI search also matches English base names', async ({ page }) => {
    // Language mixing: English query, Spanish UI — the base name is always searchable.
    await gotoApp(page, 'es');
    await page.locator('#searchInput').fill('ivory coast');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Costa de Marfil']);
  });

  test('Spanish UI search matches English multiword base names with punctuation', async ({ page }) => {
    await gotoApp(page, 'es');
    await page.locator('#searchInput').fill('sao tome');
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['Santo Tomé y Príncipe']);
  });

  test('search uses the rebuilt haystack after a runtime language switch', async ({ page }) => {
    // Pins the invariant that switchLanguage re-runs rebuildFlags: without the
    // rebuild, the haystack keeps the English names and "espana" would still
    // find nothing after switching to Spanish. See #144.
    await page.locator('#searchInput').fill('espana');
    await expect(page.locator('.flag-card')).toHaveCount(0);
    await switchToSpanish(page);
    await expect(page.locator('.flag-card')).toHaveCount(1);
    await expect(page.locator('.flag-card h3')).toHaveText(['España']);
  });

  test('search matches every word, each in any field', async ({ page }) => {
    // "red" and "star" are separate tags, so as one phrase they matched no
    // flag. Each word now has to appear somewhere, and the box gives the same
    // flags as ?q=red star, which reads the words as the two filters.
    await gotoApp(page, 'en', 'red star');
    await expect(page.locator('.filter-btn[data-symbol="star"]')).toHaveClass(/active/);
    const filtered = await page.locator('.flag-card h3').allTextContents();
    expect(filtered).toContain('Vietnam');
    expect(filtered).not.toContain('Canada');

    await gotoApp(page);
    await page.locator('#searchInput').fill('red star');
    await expect(page.locator('.flag-card h3')).toHaveText(filtered);
  });

  test('search keeps a phrase that matches whole', async ({ page }) => {
    // Word by word, South Sudan would join: "south" in its name, "africa" in
    // its pan-african tag. The phrase matches, so only the country is shown.
    await page.locator('#searchInput').fill('south africa');
    await expect(page.locator('.flag-card h3')).toHaveText(['South Africa']);
  });

  test('search words may come from different fields', async ({ page }) => {
    // Name + code. Before word matching this found nothing (#151 pinned that).
    await page.locator('#searchInput').fill('spain es');
    await expect(page.locator('.flag-card h3')).toHaveText(['Spain']);
  });

  test('Spanish UI search words may mix the translated and base name', async ({ page }) => {
    await gotoApp(page, 'es');
    await page.locator('#searchInput').fill('espana spain');
    await expect(page.locator('.flag-card h3')).toHaveText(['España']);
  });

  test('search with a word no flag has shows the no-results message', async ({ page }) => {
    await page.locator('#searchInput').fill('red zzzznomatch');
    await expect(page.locator('.flag-card')).toHaveCount(0);
    await expect(page.locator('.no-results')).toBeVisible();
  });

  test('search containing only punctuation shows the no-results message', async ({ page }) => {
    await page.locator('#searchInput').fill('!!!');
    await expect(page.locator('.flag-card')).toHaveCount(0);
    await expect(page.locator('.no-results')).toBeVisible();
  });

  test('clearing a punctuation-only search restores the full grid', async ({ page }) => {
    const initialCards = await page.locator('.flag-card').count();
    // Guard the precondition: without a rendered grid the restore assertion
    // below would pass vacuously.
    expect(initialCards).toBeGreaterThan(0);
    await page.locator('#searchInput').fill('!!!');
    await expect(page.locator('.flag-card')).toHaveCount(0);
    await page.locator('#searchInput').fill('');
    await expect(page.locator('.flag-card')).toHaveCount(initialCards);
  });

  test('learn more opens a flag modal and escape closes it', async ({ page }) => {
    const learnMoreButton = page.locator('.learn-more-btn').first();

    await learnMoreButton.click();
    await expect(page.locator('#flagModalTitle')).toBeVisible();
    await expect(page.locator('.wiki-link')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('#flagModalTitle')).toHaveCount(0);
    await expect(learnMoreButton).toBeFocused();
  });

  test('the modal close button stays reachable on a phone', async ({ browser, baseURL }) => {
    // It used to be absolutely positioned inside the scrolling modal body, so it
    // scrolled away and left a dialog covering the screen with no visible exit.
    // See #173.
    const context = await createPhoneContext(browser, baseURL);
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      await gotoApp(page, 'en');
      await page.locator('.learn-more-btn').first().tap();
      await expect(page.locator('#flagModalTitle')).toBeVisible();

      const modalContent = page.locator('.modal-content').filter({ has: page.locator('#flagModalTitle') });
      const closeBtn = modalContent.locator('.close-btn');

      await expect(closeBtn).toBeInViewport({ ratio: 0.9 });

      // A tap target under 44x44 is the other half of the complaint.
      const box = await closeBtn.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);

      await modalContent.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await expect(closeBtn).toBeInViewport({ ratio: 0.9 });

      await closeBtn.tap();
      await expect(page.locator('#flagModalTitle')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  test('the header controls stay inside the header on a phone', async ({ browser, baseURL }) => {
    // `.header-top` was one unbreakable row, so on a narrow phone the controls
    // overflowed it and `header { overflow: hidden }` clipped the dark-mode
    // toggle away completely — invisible and unreachable. See #194.
    const context = await browser.newContext({
      baseURL,
      hasTouch: true,
      isMobile: true,
      viewport: { width: 320, height: 700 },
    });
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      await gotoApp(page, 'en');

      const header = await page.locator('header').boundingBox();
      for (const selector of ['#languageButton', '#infoButton', '#darkModeToggle']) {
        const box = await page.locator(selector).boundingBox();
        expect(box, `${selector} has no box`).not.toBeNull();
        expect(box.x, `${selector} starts left of the header`).toBeGreaterThanOrEqual(header.x);
        expect(box.x + box.width, `${selector} runs past the header's right edge`)
          .toBeLessThanOrEqual(header.x + header.width);
      }
    } finally {
      await context.close();
    }
  });

  test('the language selector keeps its distance from the site title on a phone', async ({ browser, baseURL }) => {
    // At 390px the pill sat flush against the title with a 0px gap. See #194.
    const context = await createPhoneContext(browser, baseURL);
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      await gotoApp(page, 'en');

      const title = await page.locator('.title-reset').boundingBox();
      const language = await page.locator('#languageButton').boundingBox();

      const sharesARow = language.y < title.y + title.height && title.y < language.y + language.height;
      if (sharesARow) {
        expect(language.x - (title.x + title.width)).toBeGreaterThanOrEqual(8);
      } else {
        // Wrapped onto its own line, which is the intended fallback on narrow
        // phones; it must still clear the title vertically.
        expect(language.y).toBeGreaterThanOrEqual(title.y + title.height);
      }
    } finally {
      await context.close();
    }
  });

  test('filter chips never stretch into a full-width pancake', async ({ browser, baseURL }) => {
    // `auto-fill` fits whole tracks and `1fr` makes the survivors absorb the row,
    // so a large minimum ballooned the chips just below every width where one more
    // column would fit: 212px at 490px, 188.7px at 640px. See #194.
    for (const width of [490, 640]) {
      const context = await browser.newContext({ baseURL, viewport: { width, height: 700 } });
      const page = await context.newPage();
      try {
        await stubTurnstile(page);
        await gotoApp(page, 'en');
        const chip = await page.locator('.color-filters .filter-btn').first().boundingBox();
        expect(chip.width, `chip is a pancake at ${width}px`).toBeLessThan(170);
      } finally {
        await context.close();
      }
    }
  });

  test('the page runs to the screen edge on a phone', async ({ browser, baseURL }) => {
    // A 390px phone used to spend 58px on inset before any content was drawn. See #194.
    const context = await createPhoneContext(browser, baseURL);
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      await gotoApp(page, 'en');
      const grid = await page.locator('.color-filters').boundingBox();
      expect(grid.width).toBeGreaterThanOrEqual(350);
    } finally {
      await context.close();
    }
  });

  test('the language menu offers the languages you are not reading', async ({ page }) => {
    const button = page.locator('#languageButton');
    const menu = page.locator('#languageMenu');

    // Closed, showing the language being read.
    await expect(button.locator('img.language-flag')).toHaveAttribute('src', /\/h20\/gb\.webp$/);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeVisible();

    // English is on the button, so the menu holds Spanish and nothing else.
    await expect(menu.locator('.language-option')).toHaveCount(1);
    const spanish = menu.locator('.language-option[data-language="es"]');
    await expect(spanish).toHaveAttribute('aria-label', 'Español');
    await expect(spanish.locator('img.language-flag')).toHaveAttribute('src', /\/h20\/es\.webp$/);

    await spanish.click();
    await expect(page.locator('.learn-more-btn').first()).toHaveText('Saber más');
    await expect(menu).toBeHidden();

    // Now the pair is the other way round.
    await expect(button.locator('img.language-flag')).toHaveAttribute('src', /\/h20\/es\.webp$/);
    await button.click();
    await expect(menu.locator('.language-option')).toHaveCount(1);
    await expect(menu.locator('.language-option[data-language="en"]')).toHaveAttribute('aria-label', 'English');
  });

  test('the language flags keep their own proportion', async ({ page }) => {
    // Asking flagcdn for a 28x21 box squashed the 2:1 Union Jack to three
    // quarters of its width, which is what bent its diagonals. See #194.
    const flag = page.locator('#languageButton img.language-flag');
    const box = await flag.boundingBox();
    // A 1px border each side puts 2:1 a shade under; a 4:3 slot measures 1.33.
    expect(box.width / box.height).toBeGreaterThan(1.8);
    expect(box.width / box.height).toBeLessThan(2.1);
  });

  test('the language flags reserve their size before they load', async ({ page }) => {
    // The picker re-renders the <img> that index.html ships, and the copy lost
    // its width and height, so the button's width was unknown until the image
    // arrived. See #233.
    const button = page.locator('#languageButton');
    const flag = button.locator('img.language-flag');
    await expect(flag).toHaveAttribute('width', '40');
    await expect(flag).toHaveAttribute('height', '20');

    await button.click();
    const spanish = page.locator('#languageMenu .language-option[data-language="es"] img.language-flag');
    await expect(spanish).toHaveAttribute('width', '30');
    await expect(spanish).toHaveAttribute('height', '20');
  });

  test('the language menu is reachable from the keyboard and escapes on Escape', async ({ page }) => {
    const button = page.locator('#languageButton');
    const menu = page.locator('#languageMenu');

    await button.focus();
    await page.keyboard.press('ArrowDown');
    await expect(menu).toBeVisible();
    await expect(menu.locator('.language-option[data-language="es"]')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('the open language menu is on top of the search row it covers', async ({ page }) => {
    // .header-top and .search-container both sat at z-index 2, and the search row
    // comes later in the DOM, so it painted straight through the menu. See #194.
    await page.locator('#languageButton').click();
    const option = page.locator('.language-option[data-language="es"]');
    await expect(option).toBeVisible();

    const box = await option.boundingBox();
    const onTop = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return Boolean(el && el.closest('#languageMenu'));
    }, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(onTop, 'something else is painted over the language menu').toBe(true);
  });

  test('the header does not clip the language menu', async ({ page }) => {
    // The menu drops out of the button, and header used to be `overflow: hidden`
    // to trim the hoist stripe. With two languages the menu is short enough to
    // land inside the header box anyway; a third would put it past the edge and
    // the clip would eat it. See #194.
    await page.locator('#languageButton').click();
    await expect(page.locator('#languageMenu')).toBeVisible();
    await expect(page.locator('header')).not.toHaveCSS('overflow', 'hidden');
  });

  test('filter labels are never cut off mid-word', async ({ browser, baseURL }) => {
    // The label was a bare text node inside a flex container, so it was an
    // anonymous flex item that no text property could address: `text-overflow:
    // ellipsis` never fired and "North America" was sliced. Spanish is the worst
    // case — "América del Norte" is longer still. See #194.
    const context = await createPhoneContext(browser, baseURL);
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      for (const language of ['en', 'es']) {
        await gotoApp(page, language);
        await page.locator('.filter-section[data-section-id="more"] .filter-header').click();
        await expect(page.locator('.continent-filters .filter-btn').first()).toBeVisible();

        const cut = await page.locator('.continent-filters .filter-btn').evaluateAll(
          (nodes) => nodes
            .filter((node) => node.scrollWidth > node.clientWidth + 1)
            .map((node) => node.textContent.trim())
        );
        expect(cut, `labels cut off in ${language}`).toEqual([]);
      }
    } finally {
      await context.close();
    }
  });

  test('close buttons use the sprite, not a text glyph', async ({ page }) => {
    await openFirstFlagModal(page);
    await expect(page.locator('.modal-content .close-btn use[href="#i-xmark"]').first()).toHaveCount(1);
    await page.keyboard.press('Escape');

    await page.locator('#infoButton').click();
    await expect(page.locator('#infoModal .close-btn use[href="#i-xmark"]')).toHaveCount(1);
  });

  test('every help example is made of filter values', () => {
    // The examples are ?q= strings; a renamed filter would leave one that
    // silently matches nothing. See #41.
    const values = new Set(FILTER_GROUPS.flatMap((group) => group.values));
    for (const example of HELP_EXAMPLES) {
      expect(example.filter((value) => !values.has(value))).toEqual([]);
    }
  });

  test('help examples apply their filters in place and close the modal', async ({ page }) => {
    for (const example of HELP_EXAMPLES) {
      await page.locator('#infoButton').click();
      await expect(page.locator('#infoModalTitle')).toHaveText('Help and about');

      await page.locator(`#infoModal .help-example[data-query="${example.join(' ')}"]`).click();

      await expect(page.locator('#infoModal')).toBeHidden();
      await expect(page.locator('.filter-btn.active')).toHaveCount(example.length);
      await expect(page.locator('#searchInput')).toHaveValue('');
      await expect(page.locator('.flag-card').first()).toBeVisible();
      // The URL lists filters in config order, not in the example's order.
      await expect.poll(async () => new URL(await page.url()).searchParams.get('q').split(' ').sort())
        .toEqual([...example].sort());
    }
  });

  test('help is shown in the UI language', async ({ page }) => {
    await gotoApp(page, 'es');
    await page.locator('#infoButton').click();

    await expect(page.locator('#infoModalTitle')).toHaveText('Ayuda e información');
    await expect(page.locator('#infoModal .help-content h3').first()).toHaveText('Buscar');
    await expect(page.locator('#infoModal .help-example[data-query="star moon"]')).toHaveText('Estrella + Luna');
    await expect(page.locator('#infoModal .about-content h3')).toHaveText('Acerca de Flagfilter');
  });

  test('modal close button closes the flag modal', async ({ page }) => {
    await page.locator('.learn-more-btn').first().click();

    const modalCloseButton = page.locator('.modal .close-btn').last();
    await expect(modalCloseButton).toBeVisible();
    await modalCloseButton.click();

    await expect(page.locator('#flagModalTitle')).toHaveCount(0);
  });

  test('grid flag images are fitted whole rather than cropped to fill the box', async ({ page }) => {
    // The box was filled with `object-fit: cover`, which trimmed the wider flags:
    // Christmas Island lost its bird and the Philippines its two left stars. The
    // box stays 3:2 so the grid rows line up; the flag is letterboxed inside it.
    const flagImage = page.locator('.flag-card img').first();
    await expect(flagImage).toHaveCSS('object-fit', 'contain');
    await expect(flagImage).toHaveCSS('aspect-ratio', '3 / 2');
  });

  test('grid flag images declare explicit dimensions to avoid layout shift', async ({ page }) => {
    const flagImage = page.locator('.flag-card img').first();
    await expect(flagImage).toHaveAttribute('width', '320');
    await expect(flagImage).toHaveAttribute('height', '213');
  });

  test('modal flag image dimensions follow the flag proportion', async ({ page }) => {
    // Sweden is 5:8, so the 320px-wide flagcdn image is 200px tall.
    await openFlagModalBySearch(page, 'sweden');

    const modalImage = page.locator('.modal-flag-image');
    await expect(modalImage).toHaveAttribute('width', '320');
    await expect(modalImage).toHaveAttribute('height', '200');
  });

  test('modal flag image uses a higher-resolution (w640) source than the grid', async ({ page }) => {
    // Grid stays w320 for performance; the modal uses w640 for a crisp detail view.
    await expect(page.locator('.flag-card img').first()).toHaveAttribute('src', /\/w320\//);
    await openFlagModalBySearch(page, 'sweden');
    await expect(page.locator('.modal-flag-image')).toHaveAttribute('src', /\/w640\/se\.webp$/);
  });

  test('first flag image is eager and high priority for LCP, later ones stay lazy', async ({ page }) => {
    const firstImage = page.locator('.flag-card img').first();
    await expect(firstImage).toHaveAttribute('fetchpriority', 'high');
    await expect(firstImage).toHaveAttribute('loading', 'eager');

    // An image well past the above-the-fold batch is lazy and not prioritized.
    const laterImage = page.locator('.flag-card img').nth(20);
    await expect(laterImage).toHaveAttribute('loading', 'lazy');
    await expect(laterImage).not.toHaveAttribute('fetchpriority', 'high');
  });

  test('eager/high-priority image follows the initial ?q= filter, not the unfiltered list', async ({ page }) => {
    // On a filtered landing the grid renders once already-filtered, so the
    // prioritized LCP image is the filtered first flag (Sweden), not Afghanistan.
    await gotoApp(page, 'en', 'blue sweden');
    await expect(page.locator('.flag-card')).toHaveCount(1);

    const firstImage = page.locator('.flag-card img').first();
    await expect(firstImage).toHaveAttribute('alt', 'Flag of Sweden');
    await expect(firstImage).toHaveAttribute('fetchpriority', 'high');
    await expect(firstImage).toHaveAttribute('loading', 'eager');
  });

  test('every compact filter group lays its buttons out the same way', async ({ page }) => {
    // The layout selectors used to list each group by name, so a new group
    // landed with no layout at all: one button per line on a phone. See #141.
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    const displays = await page.locator('.compact-filter-group > div').evaluateAll(
      (containers) => containers.map((container) => ({
        className: container.className,
        display: getComputedStyle(container).display
      }))
    );

    expect(displays.length).toBeGreaterThan(1);
    displays.forEach(({ className, display }) => {
      // Continent, pattern and symbol are grids (the drawn marks need even
      // columns); everything else is flex.
      const grid = ['continent', 'pattern', 'symbol'].some((key) => className.includes(key));
      expect(display, className).toBe(grid ? 'grid' : 'flex');
    });
  });

  test('flag family buttons show an example flag that survives a language switch', async ({ page }) => {
    // setButtonLabel() rebuilds a button's contents around its .icon element, so
    // the example flag has to carry that class or it disappears the first time
    // someone switches language. See #141.
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    const panArab = page.locator('.filter-btn[data-family="pan-arab"] img.flag-icon');
    await expect(panArab).toHaveAttribute('src', 'https://flagcdn.com/20x15/jo.webp');
    await expect(panArab).toHaveAttribute('alt', '');

    await switchToSpanish(page);
    await expect(page.locator('.filter-btn[data-family="pan-arab"]')).toContainText('Panárabe');
    await expect(panArab).toHaveAttribute('src', 'https://flagcdn.com/20x15/jo.webp');
  });

  test('flag family filters read a curated tag, not the colour set', async ({ page }) => {
    // Pan-Slavic is the case that makes the point: as a colour query
    // (blue + white + red) it returns 81 flags, most of them not Slavic. The tag
    // says the flag belongs to the tradition. See #141.
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    const panSlavic = page.locator('.filter-btn[data-family="pan-slavic"]');
    await expect(panSlavic).toBeEnabled();
    await panSlavic.click();

    await expect(page.locator('.flag-card h3', { hasText: /^Croatia$/ })).toHaveCount(1);
    await expect(page.locator('.flag-card h3', { hasText: /^France$/ })).toHaveCount(0);
    await expect(page.locator('.flag-card h3', { hasText: /^United States$/ })).toHaveCount(0);
  });

  test('the Nordic family is the region, not every flag with a cross', async ({ page }) => {
    // Two cases make the boundary: Switzerland has the cross and is not Nordic,
    // Greenland is Nordic and has no cross — which is exactly what its own
    // funfacts claim, so the filter is how a reader checks it. See #167.
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    await page.locator('.filter-btn[data-family="nordic"]').click();

    await expect(page.locator('.flag-card')).toHaveCount(9);
    await expect(page.locator('.flag-card h3', { hasText: /^Denmark$/ })).toHaveCount(1);
    await expect(page.locator('.flag-card h3', { hasText: /^Greenland$/ })).toHaveCount(1);
    await expect(page.locator('.flag-card h3', { hasText: /^Switzerland$/ })).toHaveCount(0);
  });

  test('the two halves of "Nordic cross" link to their own filters', async ({ page }) => {
    // The phrase names two things — a tradition and a shape — and neither word
    // is a synonym for the other, so each carries its own target. See #167.
    await openFlagModalBySearch(page, 'denmark');

    const details = page.locator('.flag-info-details');
    await expect(details.locator('a.filter-link', { hasText: /^Nordic$/ })).toHaveAttribute('href', '?q=nordic');
    await expect(details.locator('a.filter-link', { hasText: /^cross$/ }).first()).toHaveAttribute('href', '?q=cross');
  });

  test('a family button example flag is itself in that family', async ({ page }) => {
    // Ethiopia sits on the Pan-African button but was not tagged pan-african, so
    // the filter returned everything except the flag pictured on it. See #167.
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    await page.locator('.filter-btn[data-family="pan-african"]').click();

    await expect(page.locator('.flag-card h3', { hasText: /^Ethiopia$/ })).toHaveCount(1);
  });

  test('a flag link written as a country code opens that flag', async ({ page }) => {
    // Côte d'Ivoire's name carries a parenthetical alias, so no readable ?q=name
    // matches it; the code is the target instead. See #167.
    // Not openFlagModalBySearch: "ireland" also matches Northern Ireland.
    await page.locator('#searchInput').fill('ireland');
    await page.locator('.flag-card')
      .filter({ has: page.locator('h3', { hasText: /^Ireland$/ }) })
      .locator('.learn-more-btn')
      .click();
    await expect(page.locator('#flagModalTitle')).toHaveText('Ireland');

    const ivorianLink = page.locator('.flag-info-details .flag-link', { hasText: 'Ivorian flag' });
    await expect(ivorianLink).toHaveAttribute('data-flag-code', 'ci');

    await waitForNextTask(page);
    await ivorianLink.click();
    await expect(page.locator('#flagModalTitle')).toHaveText("Côte d'Ivoire (Ivory Coast)");
  });

  test('a family link in flag prose applies the family filter', async ({ page }) => {
    // These links were plain text until the family filters existed to receive
    // them: nothing resolved ?q=pan-arab, so the anchor was unwrapped.
    await openFlagModalBySearch(page, 'jordan');

    await page.locator('.flag-info-details a.filter-link', { hasText: 'Pan-Arab' }).click();

    await expect(page.locator('#flagModalTitle')).toHaveCount(0);
    await expect(page.locator('.filter-btn[data-family="pan-arab"]')).toHaveClass(/active/);
    await expect(page.locator('.flag-card h3', { hasText: /^Jordan$/ })).toHaveCount(1);
    await expect(page.locator('.flag-card h3', { hasText: /^Sweden$/ })).toHaveCount(0);
  });

  test('the flag family group is localized', async ({ page }) => {
    await gotoApp(page, 'es');
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    await expect(page.locator('.compact-filter-group h3', { hasText: 'Familia de banderas' })).toHaveCount(1);
    await expect(page.locator('.filter-btn[data-family="pan-african"]')).toContainText('Panafricana');
  });

  test('a filter link in flag prose stays a real ?q= link', async ({ page }) => {
    // These are how a reader discovers what else is filterable while reading, so
    // the anchor survives with its href intact — it works without JS and can be
    // opened in a new tab. See #141.
    await openFlagModalBySearch(page, 'denmark');

    const filterLink = page.locator('.flag-info-details a.filter-link', { hasText: 'cross' });
    await expect(filterLink).toHaveAttribute('href', '?q=cross');
  });

  test('following a filter link filters the grid without reloading', async ({ page }) => {
    await openFlagModalBySearch(page, 'denmark');

    // Pin the document so a full navigation would be visible as a reset.
    await page.evaluate(() => { window.__notReloaded = true; });

    await page.locator('.flag-info-details a.filter-link', { hasText: 'cross' }).click();

    // The modal gives way to the filtered grid, and the leftover search that
    // found Sweden is cleared — the link lands on exactly its own view.
    await expect(page.locator('#flagModalTitle')).toHaveCount(0);
    await expect(page.locator('.filter-btn[data-pattern="cross"]')).toHaveClass(/active/);
    await expect(page.locator('#searchInput')).toHaveValue('');
    await expect(page.locator('.flag-card')).not.toHaveCount(0);
    await expect.poll(async () => new URL(await page.url()).searchParams.get('q')).toBe('cross');

    expect(await page.evaluate(() => window.__notReloaded)).toBe(true);
  });

  test('flags are ordered by their displayed name, not by country code', async ({ page }) => {
    // In code order the grid opened Andorra, United Arab Emirates, Afghanistan —
    // "ae" landing second is baffling when the card reads United Arab Emirates.
    // People scan the name they can see. See #123.
    const names = await page.locator('.flag-card h3').allTextContents();

    expect(names.length).toBeGreaterThan(200);
    expect(names[0]).toBe('Afghanistan');
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
  });

  test('the order re-sorts for the language being displayed', async ({ page }) => {
    await gotoApp(page, 'es');
    const names = await page.locator('.flag-card h3').allTextContents();

    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es')));
    // Germany is "Alemania" in Spanish and sorts before Andorra — which cannot
    // happen in code order, where "ad" precedes "de".
    expect(names.indexOf('Alemania')).toBeLessThan(names.indexOf('Andorra'));
  });

  test('flag images are served as WebP', async ({ page }) => {
    await expect(page.locator('.flag-card img').first())
      .toHaveAttribute('src', /flagcdn\.com\/w320\/[a-z]+\.webp$/);
  });

  test('the first flag is preloaded as the LCP image and matches its grid src', async ({ page }) => {
    const preload = page.locator('link[rel="preload"][as="image"]');
    await expect(preload).toHaveAttribute('href', 'https://flagcdn.com/w320/af.webp');
    await expect(preload).toHaveAttribute('fetchpriority', 'high');

    // The preload must match the rendered src exactly, otherwise the browser fetches twice.
    await expect(page.locator('.flag-card img').first())
      .toHaveAttribute('src', 'https://flagcdn.com/w320/af.webp');
  });

  test('every module is modulepreloaded', async ({ page }) => {
    // A module missing from the list is only discovered once the one importing
    // it has been fetched and parsed, which adds a round trip to startup.
    // js/language-picker.js was missing until #231.
    const modules = readdirSync(new URL('../../js/', import.meta.url))
      .filter((name) => name.endsWith('.js'))
      .map((name) => `js/${name}`)
      .sort();
    const preloaded = await page.locator('link[rel="modulepreload"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));

    expect([...preloaded].sort()).toEqual(modules);
  });

  test('the startup data is preloaded and fetched only once', async ({ page }) => {
    // The preload only helps if fetch() picks it up. A preload that does not
    // match (e.g. without crossorigin) downloads the file a second time. See #231.
    for (const path of ['flaginfo.json', 'i18n/ui/en.json']) {
      const preload = page.locator(`link[rel="preload"][href="${path}"]`);
      await expect(preload).toHaveAttribute('as', 'fetch');
      await expect(preload).toHaveAttribute('crossorigin', '');
    }

    const requested = [];
    page.on('request', (request) => requested.push(new URL(request.url()).pathname));
    await gotoApp(page);

    expect(requested.filter((path) => path === '/flaginfo.json')).toHaveLength(1);
    expect(requested.filter((path) => path === '/i18n/ui/en.json')).toHaveLength(1);
  });

  test('the static head matches the English catalog and declares both languages', async ({ page }) => {
    // Crawlers read the file as served, before any script runs, so check the raw
    // markup rather than the live DOM. The ?lang=es rewrite in functions/index.js
    // runs only on Cloudflare and is not exercised here. See #243.
    const en = JSON.parse(readFileSync('i18n/ui/en.json', 'utf8'));
    const html = await (await page.request.get('/index.html')).text();
    await page.goto('about:blank');
    const head = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const attr = (selector, name) => doc.querySelector(selector)?.getAttribute(name);
      return {
        title: doc.title,
        description: attr('meta[name="description"]', 'content'),
        ogTitle: attr('meta[property="og:title"]', 'content'),
        ogDescription: attr('meta[property="og:description"]', 'content'),
        canonical: attr('link[rel="canonical"]', 'href'),
        alternates: [...doc.querySelectorAll('link[rel="alternate"][hreflang]')]
          .map((link) => `${link.hreflang} ${link.href}`),
        jsonLd: [...doc.querySelectorAll('script[type="application/ld+json"]')]
          .map((script) => script.textContent)
      };
    }, html);

    expect(head.title).toBe(en.page_title);
    expect(head.ogTitle).toBe(en.page_title);
    expect(head.description).toBe(en.meta_description);
    expect(head.ogDescription).toBe(en.meta_description);
    expect(head.canonical).toBe('https://flagfilter.com/');
    expect(head.alternates).toEqual([
      'en https://flagfilter.com/',
      'es https://flagfilter.com/?lang=es',
      'x-default https://flagfilter.com/'
    ]);
    expect(head.jsonLd).toHaveLength(1);
    expect(JSON.parse(head.jsonLd[0])).toMatchObject({ '@type': 'WebSite', name: 'Flagfilter' });
  });

  test('the title and description follow the selected language', async ({ page }) => {
    const es = JSON.parse(readFileSync('i18n/ui/es.json', 'utf8'));
    const en = JSON.parse(readFileSync('i18n/ui/en.json', 'utf8'));
    const description = page.locator('meta[name="description"]');

    await gotoApp(page, 'es');
    await expect(page).toHaveTitle(es.page_title);
    await expect(description).toHaveAttribute('content', es.meta_description);

    await gotoApp(page, 'en');
    await expect(page).toHaveTitle(en.page_title);
    await expect(description).toHaveAttribute('content', en.meta_description);
  });

  test('the not-found page is self-contained and links back in both languages', async ({ page }) => {
    // Cloudflare Pages serves 404.html for any unmatched path, at any depth, so
    // it must not depend on relative URLs or on the app's scripts. The test
    // server has no such fallback, so open the file directly. See #232.
    const requested = [];
    page.on('request', (request) => requested.push(request.url()));
    await page.goto('/404.html');

    await expect(page).toHaveTitle('Page not found - Flagfilter');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('script')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Go to Flagfilter' })).toHaveAttribute('href', '/');
    await expect(page.getByRole('link', { name: 'Ir a Flagfilter' })).toHaveAttribute('href', '/?lang=es');

    // The page cannot load the catalogs, so its copy is written out by hand.
    // Each element names its key; the text must be the catalog's, in the
    // language of its nearest lang attribute, and every not_found_* key must
    // exist in every catalog.
    const catalogs = Object.fromEntries(['en', 'es'].map((language) => [
      language,
      JSON.parse(readFileSync(new URL(`../../i18n/ui/${language}.json`, import.meta.url), 'utf8'))
    ]));
    const notFoundKeys = Object.keys(catalogs.en).filter((key) => key.startsWith('not_found_')).sort();
    expect(notFoundKeys.length).toBeGreaterThan(0);
    expect(Object.keys(catalogs.es).filter((key) => key.startsWith('not_found_')).sort()).toEqual(notFoundKeys);

    const copy = await page.locator('[data-i18n]').evaluateAll((elements) => elements.map((element) => ({
      key: element.dataset.i18n,
      language: element.closest('[lang]').getAttribute('lang'),
      text: element.textContent.trim()
    })));
    expect(copy.length).toBeGreaterThan(0);
    for (const { key, language, text } of copy) {
      expect(text, `${language} ${key}`).toBe(catalogs[language][key]);
    }

    const origin = new URL(page.url()).origin;
    expect(requested.every((url) => url.startsWith(origin))).toBe(true);
    const urls = await page.locator('[href], [src]').evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? element.getAttribute('src')));
    expect(urls.every((url) => url.startsWith('/'))).toBe(true);
  });

  test('the icon set is declared and served', async ({ page, request }) => {
    // The whole set was deleted by the April 2025 rework, so this pins the head
    // markup and that the files behind it actually exist. See #138.
    await expect(page.locator('link[rel="icon"][sizes="32x32"]')).toHaveAttribute('href', '/favicon-32x32.png');
    await expect(page.locator('link[rel="icon"][sizes="16x16"]')).toHaveAttribute('href', '/favicon-16x16.png');
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/site.webmanifest');
    await expect(page.locator('link[rel="mask-icon"]')).toHaveAttribute('href', '/safari-pinned-tab.svg');

    for (const path of [
      '/favicon.ico',
      '/favicon-32x32.png',
      '/favicon-16x16.png',
      '/apple-touch-icon.png',
      '/android-chrome-192x192.png',
      '/android-chrome-512x512.png',
      '/safari-pinned-tab.svg',
      '/opengraph.png',
      '/site.webmanifest'
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      // /favicon.ico is requested by browsers whether or not anything links to
      // it; answering with the HTML page is the bug this closes.
      expect(response.headers()['content-type'], path).not.toContain('text/html');
    }
  });

  test('the manifest lists icons that exist', async ({ request }) => {
    const manifest = await (await request.get('/site.webmanifest')).json();

    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      expect((await request.get(icon.src)).status(), icon.src).toBe(200);
    }
  });

  test('social previews point at an absolute image URL', async ({ page }) => {
    // A relative og:image is why the original never rendered a preview: most
    // scrapers do not resolve it against the page URL. See #138.
    const image = page.locator('meta[property="og:image"]');
    await expect(image).toHaveAttribute('content', /^https:\/\//);
    await expect(image).toHaveAttribute('content', /opengraph\.png$/);
  });

  test('preconnects to the flag image host', async ({ page }) => {
    await expect(page.locator('link[rel="preconnect"][href="https://flagcdn.com"]')).toHaveCount(1);
  });

  test('the main script is a module (kept off the critical path)', async ({ page }) => {
    // Module scripts are deferred by default, so this keeps script.js off the
    // critical path just like the old defer attribute did. See #143.
    await expect(page.locator('script[src="script.js"][type="module"]')).toHaveCount(1);
  });

  test('renders icons as inline SVG, not Font Awesome', async ({ page }) => {
    await expect(page.locator('link[href*="font-awesome"]')).toHaveCount(0);
    await expect(page.locator('i.fas')).toHaveCount(0);
    // Patterns and symbols are drawn: the drawing is the information. The other
    // groups are words, so continents carry no picture of their own.
    await expect(page.locator('svg symbol#i-pat-cross')).toHaveCount(1);
    await expect(page.locator('.filter-btn[data-pattern="cross"] use')).toHaveAttribute('href', '#i-pat-cross');
    await expect(page.locator('.filter-btn[data-symbol="star"] use')).toHaveAttribute('href', '#i-sym-star');
    await expect(page.locator('.filter-btn[data-continent="africa"] svg')).toHaveCount(0);
    await expect(page.locator('.filter-btn[data-ideology="buddhism"] svg')).toHaveCount(0);
  });

  test('dark mode toggle still works with inline-SVG icons', async ({ page }) => {
    await expect(page.locator('.dark-mode-toggle svg.sun-icon')).toHaveCount(1);
    await expect(page.locator('.dark-mode-toggle svg.moon-icon')).toHaveCount(1);

    // The dark-mode class lives on <html> (set before first paint) — see #143.
    const html = page.locator('html');
    const wasDark = await html.evaluate((el) => el.classList.contains('dark-mode'));
    await page.locator('#darkModeToggle').click();
    const nowDark = await html.evaluate((el) => el.classList.contains('dark-mode'));
    expect(nowDark).toBe(!wasDark);
  });

  test('applies a saved dark preference before the app script runs', async ({ page }) => {
    // The theme class must come from the inline snippet in <head>, not from the
    // deferred app script — that is what prevents a flash of the wrong theme.
    // Block script.js so only the snippet can have applied the class. See #143.
    await page.addInitScript(() => {
      window.localStorage.setItem('darkMode', 'true');
    });
    await page.route('**/script.js', (route) => route.abort());
    await page.goto('/?lang=en');
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
  });

  test('falls back to the system theme when nothing is saved', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/?lang=en');
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
  });

  test('a saved preference wins over the system theme', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('darkMode', 'false');
    });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/?lang=en');
    await expect(page.locator('html')).not.toHaveClass(/dark-mode/);
  });

  test('tracks system theme changes until a preference is saved', async ({ page }) => {
    // beforeEach loaded the app with the default (light) scheme and no saved
    // preference, so the class follows the system live. See #143.
    await expect(page.locator('html')).not.toHaveClass(/dark-mode/);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).not.toHaveClass(/dark-mode/);

    // Once the user picks a side, the choice is saved and wins over the system.
    // The class is currently off, so the toggle switches dark on and saves it.
    await page.locator('#darkModeToggle').click();
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
  });

  test('app initializes when MediaQueryList only has addListener (older Safari)', async ({ page }) => {
    // MediaQueryList gained addEventListener in Safari 14; before that only
    // addListener exists. initDarkMode must fall back instead of throwing and
    // aborting initApp before translations and flags load. See #143.
    await page.addInitScript(() => {
      MediaQueryList.prototype.addEventListener = undefined;
    });
    await gotoApp(page, 'en');

    await expect(page.locator('.flag-card').first()).toBeVisible();

    // The addListener fallback still tracks the system theme live.
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
  });

  test('filter and reset icons stay inline SVG after a language switch', async ({ page }) => {
    await switchToSpanish(page);
    // setButtonLabel re-attaches the SVG icon, and gives icon-less buttons a label element too
    await expect(page.locator('.filter-btn[data-pattern="cross"] use')).toHaveAttribute('href', '#i-pat-cross');
    await expect(page.locator('.filter-btn[data-continent="africa"] .filter-label')).toHaveText('África');
    // applyStaticTranslations rebuilds the reset button's inner HTML with the SVG icon
    await expect(page.locator('#resetFiltersButton svg.icon use')).toHaveAttribute('href', '#i-rotate-left');
  });

  test('every icon reference resolves to a sprite symbol', async ({ page }) => {
    // Guards the common regression: an icon is referenced but its <symbol> is
    // missing from the sprite (e.g. a new icon added without regenerating it).
    const { refCount, missing } = await page.evaluate(() => {
      const refs = [...document.querySelectorAll('use')]
        .map((u) => (u.getAttribute('href') || '').replace(/^#/, ''))
        .filter(Boolean);
      const symbols = new Set([...document.querySelectorAll('symbol')].map((s) => s.id));
      return { refCount: refs.length, missing: [...new Set(refs)].filter((id) => !symbols.has(id)) };
    });
    expect(refCount).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  test('no sprite symbol is empty (no blank icons)', async ({ page }) => {
    // Catches a botched sprite regeneration where a <symbol> exists but lost its geometry.
    const empty = await page.evaluate(() =>
      [...document.querySelectorAll('symbol')]
        .filter((s) => s.querySelector('path, polygon, circle, rect, g') === null)
        .map((s) => s.id)
    );
    expect(empty).toEqual([]);
  });

  test('a rendered icon has a non-zero size', async ({ page }) => {
    // Guards against a CSS regression collapsing .icon to 0×0.
    const box = await page.locator('#infoButton .icon').boundingBox();
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
  });

  test('heading levels never skip a level (accessibility heading order)', async ({ page }) => {
    const levels = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
        .filter((heading) => heading.getClientRects().length > 0)
        .map((heading) => Number(heading.tagName[1]))
    );

    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i += 1) {
      expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    }
  });

  test('the page content is wrapped in a single main landmark', async ({ page }) => {
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('main #flagGrid')).toHaveCount(1);
  });

  test('filter section heading wraps the toggle and collapse still works', async ({ page }) => {
    // "More filters" is collapsed by default, hiding its <h3> group headings.
    const groupHeading = page.locator('.compact-filter-group h3').first();
    await expect(groupHeading).toBeHidden();

    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();
    await expect(groupHeading).toBeVisible();
  });

  test('flag modal has an Amazon affiliate shop link with disclosure', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');
    const shop = page.locator('.shop-link');
    await expect(shop).toHaveAttribute('href', 'https://www.amazon.com/s?k=Sweden%20flag&tag=flagfilter-20');
    await expect(shop).toHaveAttribute('rel', /sponsored/);
    await expect(page.locator('.affiliate-disclosure')).toContainText('Amazon Associate');
  });

  test('shop link uses the English flag name even in the Spanish UI', async ({ page }) => {
    await gotoApp(page, 'es');
    await openFlagModalBySearch(page, 'sweden');
    const shop = page.locator('.shop-link');
    await expect(shop).toHaveAttribute('href', /k=Sweden%20flag&tag=flagfilter-20/); // English search query
    await expect(shop).toContainText('Suecia'); // Spanish label
  });

  test('shop link strips parenthetical aliases from the search query', async ({ page }) => {
    await openFlagModalBySearch(page, 'timor-leste');
    await expect(page.locator('.shop-link'))
      .toHaveAttribute('href', 'https://www.amazon.com/s?k=Timor-Leste%20flag&tag=flagfilter-20');
  });

  test('modal link buttons share one geometry and report issue sits below them', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');
    const metrics = (el) => {
      const s = getComputedStyle(el);
      return {
        height: el.getBoundingClientRect().height,
        padding: s.padding,
        radius: s.borderRadius,
        font: `${s.fontSize} ${s.fontWeight}`,
        underline: s.borderBottomStyle === 'dashed'
      };
    };
    const wiki = await page.locator('.wiki-link').evaluate(metrics);
    const shop = await page.locator('.shop-link').evaluate(metrics);
    expect(shop).toEqual(wiki);
    expect(wiki.underline).toBe(false);
    await expect(page.locator('.modal-utility .report-issue-btn')).toBeVisible();
  });

  // The tags panel replaced the modal's old "Colors:" line. See #222.
  const openTagsPanel = async (page) => {
    await page.locator('.flag-tags-btn').click();
    const panel = page.locator('#flagTagsPanel');
    await expect(panel).toBeVisible();
    return panel;
  };

  test('flag tags panel is collapsed when the modal opens and toggles', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');
    const button = page.locator('.flag-tags-btn');
    const panel = page.locator('#flagTagsPanel');

    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await expect(page.locator('.flag-info-details p', { hasText: 'Colors:' })).toHaveCount(0);

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
  });

  test('flag tags panel groups every filter value under its filter heading', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');
    const panel = await openTagsPanel(page);

    await expect(panel.locator('dt')).toHaveText(['Colors', 'Continent', 'Pattern', 'Ideology', 'Flag family']);
    await expect(panel.locator('dt', { hasText: 'Pattern' }).locator('+ dd')).toHaveText('Cross');
    await expect(panel.locator('.flag-tag', { hasText: /^Nordic$/ })).toHaveAttribute('href', '?q=nordic');
  });

  test('flag tags panel shows the color tags', async ({ page }) => {
    // Argentina gained "yellow" (Sun of May) when the reported color tags were fixed.
    await openFlagModalBySearch(page, 'argentina');
    await expect(await openTagsPanel(page)).toContainText('Yellow');
  });

  test('flag tags panel surfaces brown for the Cocos Islands', async ({ page }) => {
    // "brown" was promoted to a recognized color so the Cocos palm tree shows up.
    await openFlagModalBySearch(page, 'cocos');
    await expect(await openTagsPanel(page)).toContainText('Brown');
  });

  test('flag tags panel is localized in the Spanish UI', async ({ page }) => {
    await gotoApp(page, 'es');
    await openFlagModalBySearch(page, 'sweden');
    await expect(page.locator('.flag-tags-btn')).toContainText('Etiquetas y palabras de búsqueda');
    const panel = await openTagsPanel(page);

    await expect(panel.locator('dt', { hasText: 'Patrón' }).locator('+ dd')).toHaveText('Cruz');
    await expect(panel).toContainText('Azul');
    await expect(panel).toContainText('Nórdica');
    await expect(panel).not.toContainText('blue');
  });

  test('flag tags panel lists the aliases as written', async ({ page }) => {
    await openFlagModalBySearch(page, 'barbados');
    const panel = await openTagsPanel(page);
    await expect(panel.locator('dt', { hasText: 'Search words' })).toHaveCount(1);
    await expect(panel.locator('.flag-aliases')).toHaveText('trident');
  });

  test('flag tags panel has no alias row when a flag has no aliases', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');
    const panel = await openTagsPanel(page);
    await expect(panel.locator('dt', { hasText: 'Search words' })).toHaveCount(0);
    await expect(panel.locator('.flag-aliases')).toHaveCount(0);
  });

  test('a tag in the flag tags panel applies that filter', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');
    const panel = await openTagsPanel(page);

    await waitForNextTask(page);
    await panel.locator('.flag-tag', { hasText: /^Nordic$/ }).click();

    await expect(page.locator('#flagModalTitle')).toHaveCount(0);
    await expect(page.locator('.filter-btn[data-family="nordic"]')).toHaveClass(/active/);
    await expect(page.locator('.flag-card h3', { hasText: /^Norway$/ })).toHaveCount(1);
    await expect(page.locator('.flag-card h3', { hasText: /^Japan$/ })).toHaveCount(0);
  });

  test('English modal content renders inline flag links', async ({ page }) => {
    await openFlagModalBySearch(page, 'sweden');

    const denmarkLink = page.locator('.flag-info-details .flag-link', { hasText: 'Denmark' });
    await expect(denmarkLink).toBeVisible();
    await expect(denmarkLink).toHaveAttribute('data-flag-code', 'dk');
  });

  test('Spanish modal inline flag links open the linked flag modal', async ({ page }) => {
    await gotoApp(page, 'es');
    await openFlagModalBySearch(page, 'suecia');

    const denmarkLink = page.locator('.flag-info-details .flag-link', { hasText: 'Dinamarca' });
    await expect(denmarkLink).toBeVisible();

    await waitForNextTask(page);
    await denmarkLink.click();
    await expect(page.locator('#flagModalTitle')).toHaveText('Dinamarca');
  });

  test('report issue opens the form and cancel restores the trigger button', async ({ page }) => {
    await openFirstFlagModal(page);

    const reportButton = page.locator('.report-issue-btn');
    const reportFormPanel = page.locator('#reportFormPanel');

    await reportButton.click();
    await expect(reportFormPanel).toBeVisible();
    await expect(page.locator('#issueType')).toBeFocused();
    await expect(reportButton).toBeHidden();

    await page.locator('.cancel-btn').click();
    await expect(reportFormPanel).toBeHidden();
    await expect(reportButton).toBeVisible();
    await expect(reportButton).toBeFocused();
  });

  test('report issue success without GitHub URL shows only the base success message', async ({ page }) => {
    await page.route('**/api/report-issue', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          partial: false,
          destinations: {
            telegram: true,
            github: false
          },
          githubIssueUrl: null
        })
      });
    });

    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('Automated test report.');
    await page.locator('.submit-btn').click();

    const statusBox = page.locator('.report-form-status.success');
    await expect(statusBox).toContainText('Thank you for your report! We will review it soon.');
    await expect(statusBox).not.toContainText('GitHub issue was automatically created.');
    await expect(statusBox.getByRole('link', { name: 'View GitHub issue' })).toHaveCount(0);
  });

  test('report issue success with GitHub URL shows follow-up text and link', async ({ page }) => {
    await page.route('**/api/report-issue', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          partial: false,
          destinations: {
            telegram: false,
            github: true
          },
          githubIssueUrl: 'https://github.com/matalve/flagfilter/issues/123'
        })
      });
    });

    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('Automated test report with issue link.');
    await page.locator('.submit-btn').click();

    const statusBox = page.locator('.report-form-status.success');
    await expect(statusBox).toContainText('Thank you for your report! We will review it soon.');
    await expect(statusBox).toContainText('GitHub issue was automatically created.');
    await expect(statusBox.getByRole('link', { name: 'View GitHub issue' }))
      .toHaveAttribute('href', 'https://github.com/matalve/flagfilter/issues/123');
  });

  test('report issue error shows error message and no GitHub link', async ({ page }) => {
    await page.route('**/api/report-issue', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: 'Failed to send report'
        })
      });
    });

    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('Automated error-state test.');
    await page.locator('.submit-btn').click();

    const statusBox = page.locator('.report-form-status.error');
    await expect(statusBox).toContainText('Sorry, there was an error submitting your report. Please try again later.');
    await expect(statusBox.getByRole('link', { name: 'View GitHub issue' })).toHaveCount(0);
    await expect(page.locator('#reportFormPanel')).toBeVisible();
  });

  test('cancel clears prior error state and restores the report button', async ({ page }) => {
    await page.route('**/api/report-issue', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: 'Failed to send report'
        })
      });
    });

    await openFirstFlagModal(page);

    const reportButton = page.locator('.report-issue-btn');
    await reportButton.click();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('Automated cancel-after-error test.');
    await page.locator('.submit-btn').click();
    await expect(page.locator('.report-form-status.error')).toBeVisible();

    await page.locator('.cancel-btn').click();
    await expect(page.locator('#reportFormPanel')).toBeHidden();
    await expect(page.locator('.report-form-status')).toBeHidden();
    await expect(reportButton).toBeVisible();
    await expect(reportButton).toBeFocused();
  });

  test('report form can recover after an error and then show success', async ({ page }) => {
    let requestCount = 0;
    await page.route('**/api/report-issue', async (route) => {
      requestCount += 1;

      if (requestCount === 1) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            error: 'Failed to send report'
          })
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          partial: false,
          destinations: {
            telegram: true,
            github: false
          },
          githubIssueUrl: null
        })
      });
    });

    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('First attempt should fail.');
    await page.locator('.submit-btn').click();
    await expect(page.locator('.report-form-status.error')).toBeVisible();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('Second attempt should succeed.');
    await page.locator('.submit-btn').click();

    const successBox = page.locator('.report-form-status.success');
    await expect(successBox).toContainText('Thank you for your report! We will review it soon.');
    await expect(successBox).not.toContainText('GitHub issue was automatically created.');
    await expect(page.locator('.close-report-btn')).toBeFocused();
  });

  test('app still works when localStorage access is denied', async ({ page }) => {
    // Private mode / blocked storage (notably Safari) can make every
    // localStorage access throw; the app must degrade to no persistence
    // instead of aborting initApp. See #146.
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => { throw new DOMException('Access is denied', 'SecurityError'); };
      Storage.prototype.setItem = () => { throw new DOMException('Access is denied', 'SecurityError'); };
    });
    await gotoApp(page, 'en');

    await page.locator('#searchInput').fill('sweden');
    await expect(page.locator('.flag-card')).toHaveCount(1);

    await page.locator('#darkModeToggle').click();
    await expect(page.locator('html')).toHaveClass(/dark-mode/);

    const moreSection = page.locator('.filter-section[data-section-id="more"]');
    await moreSection.locator('.filter-header').click();
    await expect(moreSection).not.toHaveClass(/collapsed/);
  });

  test('report form caps description and email length', async ({ page }) => {
    // Mirrors the server-side length limits from #146 on the client side.
    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();

    await expect(page.locator('#issueDescription')).toHaveAttribute('maxlength', '2000');
    await expect(page.locator('#userEmail')).toHaveAttribute('maxlength', '254');
  });

  test('a sent report replaces the form with a receipt and a single Close button', async ({ page }) => {
    // Submit and Cancel describe nothing the reader can still do once the
    // report is on its way, so the form gives way to its receipt.
    await page.route('**/api/report-issue', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          partial: false,
          destinations: { telegram: true, github: false },
          githubIssueUrl: null
        })
      });
    });

    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();

    // Nothing to close before anything has been sent.
    await expect(page.locator('.close-report-btn')).toBeHidden();

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('The form should close itself out.');
    await page.locator('.submit-btn').click();

    await expect(page.locator('.report-form-status.success')).toBeVisible();
    await expect(page.locator('.submit-btn')).toBeHidden();
    await expect(page.locator('.cancel-btn')).toBeHidden();
    await expect(page.locator('.close-report-btn')).toBeVisible();
    await expect(page.locator('.close-report-btn')).toBeFocused();

    // Close dismisses the dialog rather than dropping the reader back into the
    // modal they were already looking at.
    await page.locator('.close-report-btn').click();
    await expect(page.locator('#flagModalTitle')).toHaveCount(0);

    // Re-opening the flag gives a clean form again.
    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();
    await expect(page.locator('.submit-btn')).toBeVisible();
    await expect(page.locator('.close-report-btn')).toBeHidden();
    await expect(page.locator('#issueDescription')).toHaveValue('');
    await expect(page.locator('.report-form-status')).toBeHidden();
  });

  test('bot verification runs on submit, not when the report form opens', async ({ page }) => {
    // Opening a report form used to mint a token, which meant a challenge for
    // every abandoned form and a widget left sitting in the form afterwards.
    // The challenge now runs as part of submitting. See #146.
    let submittedBody = null;
    await page.route('**/api/report-issue', async (route) => {
      submittedBody = route.request().postDataJSON();
      // Hold the response briefly so the pending state is observable.
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          partial: false,
          destinations: { telegram: true, github: false },
          githubIssueUrl: null
        })
      });
    });

    await openFirstFlagModal(page);
    await page.locator('.report-issue-btn').click();
    await expect(page.locator('#reportFormPanel')).toBeVisible();

    // No widget while the user is still filling the form in.
    expect(await page.evaluate(() => window.__turnstileRenders)).toBe(0);

    await page.locator('#issueType').selectOption('incorrect_info');
    await page.locator('#issueDescription').fill('Verification should run on submit.');
    await page.locator('.submit-btn').click();

    // The form says what it is doing and refuses a second submit meanwhile.
    await expect(page.locator('.report-form-status.pending')).toBeVisible();
    await expect(page.locator('.submit-btn')).toBeDisabled();

    await expect(page.locator('.report-form-status.success')).toBeVisible();
    await expect(page.locator('.submit-btn')).toBeEnabled();

    expect(await page.evaluate(() => window.__turnstileRenders)).toBe(1);
    expect(submittedBody.turnstileToken).toMatch(/^stub-token-/);
    expect(submittedBody['cf-turnstile-response']).toBeUndefined();
  });

  test('the report form and its status messages stay in view on a phone', async ({ browser, baseURL }) => {
    // The modal body scrolls on its own and the report flow sits at the bottom
    // of it, so opening the form and every status message that follows was
    // appended below the fold for a reader already scrolled to the end.
    const context = await createPhoneContext(browser, baseURL);
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      await page.route('**/api/report-issue', async (route) => {
        // Hold the response so the pending state can be checked on its own.
        await new Promise((resolve) => setTimeout(resolve, 400));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            partial: false,
            destinations: { telegram: true, github: false },
            githubIssueUrl: null
          })
        });
      });

      await gotoApp(page, 'en');
      await page.locator('.learn-more-btn').first().tap();
      await expect(page.locator('#flagModalTitle')).toBeVisible();

      // The static info modal is always in the DOM, so pick the flag modal.
      const modalContent = page.locator('.modal-content').filter({ has: page.locator('#flagModalTitle') });
      await modalContent.evaluate((el) => { el.scrollTop = el.scrollHeight; });

      await page.locator('.report-issue-btn').tap();
      await expect(page.locator('#reportFormPanel')).toBeInViewport({ ratio: 0.1 });
      await expect(page.locator('#issueType')).toBeInViewport({ ratio: 0.9 });

      await page.locator('#issueType').selectOption('incorrect_info');
      await page.locator('#issueDescription').fill('Status messages should not land below the fold.');
      await modalContent.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await page.locator('.submit-btn').tap();

      await expect(page.locator('.report-form-status.pending')).toBeInViewport({ ratio: 0.9 });
      await expect(page.locator('.report-form-status.success')).toBeInViewport({ ratio: 0.9 });
    } finally {
      await context.close();
    }
  });

  test('report form does not ghost-focus the issue type select on touch devices', async ({ browser, baseURL }) => {
    // Regression test: programmatically focusing a <select> on a touch device
    // leaves it "ghost-focused" without opening the native picker, so the
    // first physical tap just clears the focus instead of opening the
    // dropdown. Focus is therefore only moved automatically when the device
    // has a fine pointer (mouse/trackpad) — both when the form opens and
    // after a report has been submitted.
    const context = await createPhoneContext(browser, baseURL);
    const page = await context.newPage();
    try {
      await stubTurnstile(page);
      await page.route('**/api/report-issue', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            partial: false,
            destinations: { telegram: true, github: false },
            githubIssueUrl: null
          })
        });
      });

      await gotoApp(page, 'en');
      await page.locator('.learn-more-btn').first().tap();
      await expect(page.locator('#flagModalTitle')).toBeVisible();

      await page.locator('.report-issue-btn').tap();
      await expect(page.locator('#reportFormPanel')).toBeVisible();

      // The select must not be pre-focused on coarse-pointer devices...
      await expect(page.locator('#issueType')).not.toBeFocused();

      // ...so the first tap on it focuses it and opens the native picker.
      await page.locator('#issueType').tap();
      await expect(page.locator('#issueType')).toBeFocused();

      // Sending replaces the form with its receipt, so the select is gone
      // rather than sitting there ghost-focused.
      await page.locator('#issueType').selectOption('incorrect_info');
      await page.locator('#issueDescription').fill('Reported from a touch device.');
      await page.locator('.submit-btn').tap();

      await expect(page.locator('.report-form-status.success')).toBeVisible();
      await expect(page.locator('#issueType')).toBeHidden();
    } finally {
      await context.close();
    }
  });
});

test.describe('Phone results bar', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('shows the count, jumps to the results and resets', async ({ page }) => {
    await gotoApp(page, 'en');
    const bar = page.locator('#resultsBar');
    const show = page.locator('#resultsBarShow');
    const reset = page.locator('#resultsBarReset');

    await expect(bar).toBeVisible();
    await expect(show).toHaveText('Show 254 flags');
    await expect(reset).toBeHidden();

    // The header counter stays the live region on a phone, just not on screen.
    await expect(page.locator('#flagCounter')).toHaveText('Showing 254 flags');

    await page.locator('.filter-btn[data-color="red"]').click();
    const filtered = await page.locator('.flag-card').count();
    await expect(show).toHaveText(`Show ${filtered} flags`);
    await expect(reset).toBeVisible();

    await show.click();
    await expect(page.locator('.learn-more-btn').first()).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await reset.click();
    await expect(show).toHaveText('Show 254 flags');
    await expect(reset).toBeHidden();
    await expect(page.locator('.filter-btn[data-color="red"]')).not.toHaveClass(/active/);
  });

  test('says so when nothing matches, in the page language', async ({ page }) => {
    await page.goto('/?lang=es&q=zzzzqq');
    const show = page.locator('#resultsBarShow');
    await expect(show).toHaveText('Ninguna bandera coincide');
    await expect(show).toBeDisabled();
    await expect(page.locator('#resultsBarReset')).toBeVisible();
  });

  test('is not shown on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoApp(page, 'en');
    await expect(page.locator('#resultsBar')).toBeHidden();
    await expect(page.locator('#flagCounter')).toBeVisible();
  });
});

test.describe('Active filter chips', () => {
  test('show every active filter and remove one per click', async ({ page }) => {
    await gotoApp(page, 'en', 'red star africa');
    const chips = page.locator('#activeFilters .active-filter-chip');

    // Config order, not the order of the link.
    await expect(chips).toHaveText(['Red', 'Africa', 'Star']);
    await expect(chips.nth(2)).toHaveAttribute('aria-label', 'Remove filter: Star');

    // The link turned on values inside "More filters", so that section opens.
    await expect(page.locator('.filter-section[data-section-id="more"]')).not.toHaveClass(/collapsed/);

    await chips.nth(1).click();
    await expect(chips).toHaveText(['Red', 'Star']);
    await expect(page.locator('.filter-btn[data-continent="africa"]')).not.toHaveClass(/active/);
    await expect.poll(async () => new URL(page.url()).searchParams.get('q')).toBe('red star');
  });

  test('follow the filter buttons and the page language', async ({ page }) => {
    await gotoApp(page, 'es');
    const list = page.locator('#activeFilters');
    await expect(list).toBeHidden();

    await page.locator('.filter-btn[data-color="blue"]').click();
    await expect(list).toBeVisible();
    await expect(list).toHaveAttribute('aria-label', 'Filtros activos');
    await expect(list.locator('.active-filter-chip')).toHaveText(['Azul']);

    // A click does not open or close any section; only links do.
    await expect(page.locator('.filter-section[data-section-id="more"]')).toHaveClass(/collapsed/);

    await page.locator('#resetFiltersButton').click();
    await expect(list).toBeHidden();
  });

  test('keep keyboard focus in the row as chips are removed', async ({ page }) => {
    await gotoApp(page, 'en', 'red star');
    const chips = page.locator('#activeFilters .active-filter-chip');

    await chips.first().focus();
    await page.keyboard.press('Enter');
    await expect(chips).toHaveText(['Star']);
    await expect(chips.first()).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('#activeFilters')).toBeHidden();
    await expect(page.locator('#searchInput')).toBeFocused();
  });
});

test.describe('Field marks', () => {
  test('name the marks a flag carries that the key has not ticked', async ({ page }) => {
    await gotoApp(page, 'en', 'ghana');
    const marks = page.locator('.flag-card .flag-marks li');
    await expect(marks).toHaveText(['Horizontal', 'Star', 'Pan-African']);
    await expect(page.locator('.flag-card .flag-marks')).toHaveAttribute('aria-label', 'Field marks');

    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();
    await page.locator('.filter-btn[data-symbol="star"]').click();
    // The ticked mark comes first, set apart, then the flag's own.
    await expect(marks).toHaveText(['Star', 'Horizontal', 'Pan-African']);
    await expect(marks.first()).toHaveClass(/is-match/);
    await expect(marks.nth(1)).not.toHaveClass(/is-match/);
  });

  test('follow the page language', async ({ page }) => {
    await gotoApp(page, 'es', 'ghana');
    await expect(page.locator('.flag-card .flag-marks li').first()).toHaveText('Horizontal');
    await expect(page.locator('.flag-card .flag-marks')).toHaveAttribute('aria-label', 'Rasgos');
  });
});

test.describe('The key on a wide screen', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('scrolling over an open key reaches the end of it', async ({ page }) => {
    // The key used to scroll inside its own viewport-high box with overscroll
    // contained: a wheel over it ran that box to its end and never moved the
    // page, so Flag family stayed below the fold.
    await gotoApp(page, 'en', 'ghana');
    await page.locator('.filter-section[data-section-id="more"] .filter-header').click();

    const key = await page.locator('.filters').boundingBox();
    await page.mouse.move(key.x + key.width / 2, 600);
    for (let i = 0; i < 20; i += 1) {
      await page.mouse.wheel(0, 300);
    }
    await expect(page.locator('.filter-btn[data-family="nordic"]')).toBeInViewport({ ratio: 1 });
  });

  test('a closed key stays in view while the flags scroll', async ({ page }) => {
    await gotoApp(page, 'en');
    await page.evaluate(() => window.scrollTo(0, 3000));
    await expect(page.locator('.filter-section[data-section-id="color"]')).toBeInViewport();
  });
});

test.describe('Polish', () => {
  test('the empty plate offers a Reset that brings every flag back', async ({ page }) => {
    await gotoApp(page, 'en');
    await page.locator('#searchInput').fill('zzzzqq');
    const reset = page.locator('.no-results .no-results-reset');
    await expect(reset).toBeVisible();
    await expect(reset).toHaveAccessibleName('Reset filters');
    await reset.click();
    await expect(page.locator('.flag-card')).toHaveCount(254);
    await expect(page.locator('#searchInput')).toBeFocused();
  });

  test('the first Tab offers a skip to the flags, in the page language', async ({ page }) => {
    await gotoApp(page, 'es');
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toHaveText('Saltar a las banderas');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.locator('.learn-more-btn').first()).toBeFocused();
  });

  test('field marks leave out colours and continents, which the image and the chips already say', async ({ page }) => {
    await gotoApp(page, 'en', 'red africa star ghana');
    await expect(page.locator('.flag-card .flag-marks li')).toHaveText(['Star', 'Horizontal', 'Pan-African']);
  });
});

test.describe('Help and search wording', () => {
  test('the help reads as short lists and says the box takes more than country names', async ({ page }) => {
    await gotoApp(page, 'en');
    await page.locator('#infoButton').click();
    const help = page.locator('#infoModal .help-content');

    await expect(help.locator('h3')).toHaveText(['Search', 'Filter', 'Flag order', 'Links and shortcuts']);
    const searchItems = help.locator('section').first().locator('.help-list li');
    await expect(searchItems).toHaveCount(3);
    await expect(searchItems.nth(2)).toContainText('color, symbol, pattern or continent');
    await expect(help.locator('section').nth(1).locator('.help-list li')).toHaveCount(3);
    await expect(help.locator('section').nth(3).locator('.help-list li')).toHaveCount(2);
  });

  test('the placeholder is short, and the accessible name names everything the box takes', async ({ page }) => {
    await gotoApp(page, 'en');
    const input = page.locator('#searchInput');
    await expect(input).toHaveAttribute('placeholder', 'Search by country name...');
    await expect(input).toHaveAccessibleName('Search flags by country name, color or symbol');

    await gotoApp(page, 'es');
    await expect(input).toHaveAttribute('placeholder', 'Buscar por país...');
    await expect(input).toHaveAccessibleName('Buscar banderas por país, color o símbolo');
  });
});

test.describe('Typing a continent', () => {
  // The same words as a ?q= link, which turns the continent into its filter.
  async function countViaLink(page, language, query) {
    await gotoApp(page, language, query);
    return page.locator('.flag-card').count();
  }

  async function countViaBox(page, language, text) {
    await gotoApp(page, language);
    await page.locator('#searchInput').fill(text);
    await expect(page.locator('#searchInput')).toHaveValue(text);
    // The grid filters after the search debounce; read the count only once two
    // reads, longer apart than the debounce, agree and it is no longer the full list.
    let previous = -1;
    await expect.poll(async () => {
      const current = await page.locator('.flag-card').count();
      const settled = current === previous && current < 254;
      previous = current;
      await page.waitForTimeout(350);
      return settled;
    }, { timeout: 8000 }).toBe(true);
    return page.locator('.flag-card').count();
  }

  for (const [language, words] of [
    ['en', ['africa', 'asia', 'europe', 'oceania', 'north america', 'south america']],
    ['es', ['áfrica', 'europa', 'américa del norte', 'america del sur']]
  ]) {
    test(`the box gives what the continent's filter gives (${language})`, async ({ page }) => {
      for (const words_ of words) {
        const viaLink = await countViaLink(page, language, words_);
        const viaBox = await countViaBox(page, language, words_);
        expect(viaBox, `${language} "${words_}"`).toBe(viaLink);
        expect(viaLink, `${language} "${words_}" filters to a continent`).toBeGreaterThan(10);
      }
    });
  }

  test('a continent narrows other words, in either language', async ({ page }) => {
    const viaLink = await countViaLink(page, 'en', 'red europe');
    expect(await countViaBox(page, 'en', 'red europe')).toBe(viaLink);
    // The English name also works on the Spanish page.
    expect(await countViaBox(page, 'es', 'europe')).toBe(await countViaLink(page, 'es', 'europa'));
  });

  test('a part of a name is still a part of a name', async ({ page }) => {
    // "north" must not turn into every flag in North America.
    await countViaBox(page, 'en', 'north');
    const names = await page.locator('.flag-card h3').allTextContents();
    expect(names.length).toBeLessThan(10);
    names.forEach((name) => expect(name.toLowerCase()).toContain('north'));

    // And a country that holds a continent's name is still just that country.
    await countViaBox(page, 'en', 'south africa');
    await expect(page.locator('.flag-card h3')).toHaveText(['South Africa']);
  });
});
