// Flag data: fetching flaginfo.json, per-language rebuilds, grid rendering and
// the result counter. Split out of script.js; see #143.
import { state } from './state.js';
import {
    EAGER_FLAG_IMAGE_COUNT,
    FLAG_GRID_IMAGE_HEIGHT,
    FLAG_IMAGE_SOURCE_WIDTH,
    hasTextValue,
    normalizeQueryValue
} from './util.js';
import { t } from './translate.js';
import { COLOR_VALUES, FILTER_GROUPS } from './filter-config.js';
import { updateResultsBar } from './results-bar.js';
import { resetAllFilters } from './filters.js';

// tag -> i18n key of its button label, for the values a flag carries in tags.
// Continent is left out: it is not a tag, and a continent name in the haystack
// would make "north" match every flag in North America as well as North Korea.
// The search box matches a continent as a whole word instead; see searchFlags
// in filters.js.
const TAG_LABEL_KEYS = new Map(FILTER_GROUPS
    .filter((group) => group.field !== 'continent')
    .flatMap((group) => group.values.map((value) => [value, `${group.key}_${value}`])));

// The button labels of a flag's tags in the current UI language, so typing what
// a button says finds the flags it would filter to. English already has the
// tags themselves in the haystack. See #221.
function localizedTagLabels(tags) {
    return tags
        .map((tag) => state.uiTranslations[TAG_LABEL_KEYS.get(tag)])
        .filter(hasTextValue);
}

// Looked up on demand rather than captured at import time; see #143.
function flagGrid() {
    return document.getElementById('flagGrid');
}

// Unused here. A js/modal.js cached from before the shop link was removed still
// imports it, and a missing export stops the app from booting (see _headers).
// Safe to delete once that deploy is more than a day old. See #254.
export function getBaseFlagInfoByCode(code) {
    return state.baseFlagInfo.find((info) => info.shortname === code);
}

function localizeFlagInfo(info) {
    if (state.currentLanguage === 'en') {
        return { ...info };
    }

    const translatedInfo = { ...info };
    const translatableFields = ['name', 'symbolism', 'funfacts', 'adopted', 'proportion'];

    translatableFields.forEach((field) => {
        const key = `${info.shortname}_${field}`;
        if (hasTextValue(state.flagTranslations[key])) {
            translatedInfo[field] = state.flagTranslations[key];
        }
    });

    return translatedInfo;
}

export function rebuildFlags() {
    state.flags = state.baseFlagInfo.map((baseInfo) => {
        const info = localizeFlagInfo(baseInfo);
        const code = info.shortname;
        const url = `https://flagcdn.com/w320/${code}.webp`;
        const tags = info.tags || [];
        const colors = COLOR_VALUES.filter((color) => tags.includes(color));

        // Precompute one normalized search haystack per flag (localized name +
        // English base name + code + tags + aliases), so a search phrase or word
        // is a single includes() that folds diacritics and works regardless of UI
        // language. Each field is normalized separately and joined with a NUL
        // sentinel that the query normalization always strips, so a phrase can
        // never match across a field boundary (e.g. "spain es"); searchFlags then
        // tries the words one by one. See #144 and #151. Aliases are the
        // spellings the name does not give you —
        // "burma", "usa", "great britain" — and the search-only keywords of #184.
        // Tag labels are the button texts in the UI language (#221).
        const searchText = [info.name || '', baseInfo.name || '', code, ...tags, ...localizedTagLabels(tags), ...(info.aliases || [])]
            .map(normalizeQueryValue)
            .join(String.fromCharCode(0));

        return {
            code,
            url,
            continent: info.continent || null,
            name: info.name || code.toUpperCase(),
            colors,
            tags,
            info,
            searchText
        };
    });
    // Sort by the name people actually read, not by ISO code. In code order the
    // grid opened Andorra, United Arab Emirates, Afghanistan — "ae" sorting
    // second is baffling when the card says United Arab Emirates. The collator
    // is accent-aware and language-specific; rebuildFlags already runs on every
    // language switch, so the order follows the UI. One collator for the whole
    // sort rather than a localeCompare call per comparison. See #123.
    const collator = new Intl.Collator(state.currentLanguage);
    state.flags.sort((a, b) => collator.compare(a.name, b.name));

    state.flagsByCode = new Map(state.flags.map((flag) => [flag.code, flag]));
    buildFlagCards();
}

// The grid cannot render before flaginfo.json arrives, and nothing about that
// request depends on the language. initApp starts it here, before awaiting the
// translations, so the two downloads overlap instead of queueing; fetchFlags
// then awaits the same promise. index.html also preloads the file, which this
// fetch picks up. See #231.
let flagInfoRequest = null;

export function startFlagInfoRequest() {
    if (!flagInfoRequest) {
        flagInfoRequest = fetch('flaginfo.json').then((response) => response.json());
        // fetchFlags awaits it and reports a failure. Until then this handler
        // keeps a rejection that lands during the translation load from being
        // logged as unhandled.
        flagInfoRequest.catch(() => {});
    }
    return flagInfoRequest;
}

// Fetch flag data from local source and apply translations
export async function fetchFlags() {
    try {
        state.baseFlagInfo = await startFlagInfoRequest();
        rebuildFlags();

        // Don't render here: initApp resolves the initial ?q= filter first, so the
        // grid renders exactly once with the correct above-the-fold flags (and the
        // eager / high-priority LCP image lands on the right one). See PR #115.
        return state.flags;
    } catch (error) {
        console.error('Error fetching flag data:', error);
        flagGrid().innerHTML = `<p class="error">${t('error_loading_flags')}</p>`;
    }
}

// Create one persistent card element per flag. Cards are built once per language
// (names, alt texts and button labels are localized) and then reused across renders.
function createFlagCard(flag) {
    const flagCard = document.createElement('div');
    flagCard.className = 'flag-card';

    flagCard.innerHTML = `
        <img src="${flag.url}" alt="${t('flag_image_alt', { name: flag.name })}" width="${FLAG_IMAGE_SOURCE_WIDTH}" height="${FLAG_GRID_IMAGE_HEIGHT}" loading="lazy">
        <h3>${flag.name}</h3>
        <ul class="flag-marks" aria-label="${t('flag_marks_aria')}" hidden></ul>
        <button class="learn-more-btn" data-code="${flag.code}" aria-haspopup="dialog"><span class="sr-only">${t('learn_more')}</span></button>
    `;

    return flagCard;
}

// Field marks, as a field guide points at them. First the marks the visitor has
// ticked in the key, every one of which this flag carries (they all must match),
// set in ink; then the flag's own patterns, symbols and other marks the key has
// not ticked, in sage, which are what tell the remaining flags apart. Colours and
// continent never appear: the image already shows the colours, and a continent
// is not something on the flag. With six marks ticked, repeating the colours on
// every cell only restated the chips above.
const MARK_GROUPS = FILTER_GROUPS.filter((group) => group.field === 'tags');
const MAX_FIELD_MARKS = 4;
// However many marks are ticked, the flag still shows two of its own, or the
// line would only repeat the chips above.
const MIN_OWN_MARKS = 2;

function updateFlagMarks(flagCard, flag) {
    const matched = MARK_GROUPS.flatMap((group) => group.values
        .filter((value) => state.filters[group.key].has(value))
        .map((value) => ({ label: t(`${group.key}_${value}`), match: true })));
    const others = MARK_GROUPS.flatMap((group) => group.values
        .filter((value) => flag.tags.includes(value) && !state.filters[group.key].has(value))
        .map((value) => ({ label: t(`${group.key}_${value}`), match: false })));
    const marks = [...matched, ...others.slice(0, Math.max(MIN_OWN_MARKS, MAX_FIELD_MARKS - matched.length))];

    const signature = marks.map((mark) => `${mark.match ? '+' : ''}${mark.label}`).join('|');
    if (flagCard.dataset.marks === signature) {
        return;
    }
    flagCard.dataset.marks = signature;

    const list = flagCard.querySelector('.flag-marks');
    list.replaceChildren(...marks.map((mark) => {
        const item = document.createElement('li');
        item.textContent = mark.label;
        item.classList.toggle('is-match', mark.match);
        return item;
    }));
    list.hidden = marks.length === 0;
}

function buildFlagCards() {
    state.flagCardsByCode = new Map(state.flags.map((flag) => [flag.code, createFlagCard(flag)]));
}

// Render the flag grid by reordering the persistent card nodes (appendChild moves
// an existing node instead of recreating it), so filtering no longer rebuilds
// ~250 cards per interaction. See #142.
export function renderFlagGrid() {
    if (state.filteredFlags.length === 0) {
        flagGrid().replaceChildren();
        // The empty plate offers the way back, not just the news: a Reset in the
        // place the visitor is looking, so a desktop visitor need not go back up
        // to the band for it.
        const noResults = document.createElement('div');
        noResults.className = 'no-results';
        const message = document.createElement('p');
        message.textContent = t('no_results');
        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'modal-btn modal-btn--outline no-results-reset';
        reset.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-rotate-left"></use></svg>';
        reset.append(` ${t('reset_button')}`);
        reset.setAttribute('aria-label', t('reset_button_aria'));
        reset.addEventListener('click', () => {
            resetAllFilters();
            document.getElementById('searchInput').focus();
        });
        noResults.append(message, reset);
        flagGrid().appendChild(noResults);
        updateFlagCounter(0);
        return;
    }

    const visibleCards = new Set();
    state.filteredFlags.forEach((flag, index) => {
        const flagCard = state.flagCardsByCode.get(flag.code);

        // Above-the-fold images load eagerly; the first one is the LCP candidate
        // and gets high fetch priority. Everything below the fold stays lazy.
        // These depend on the card's position, so refresh them on every render.
        const image = flagCard.querySelector('img');
        image.loading = index < EAGER_FLAG_IMAGE_COUNT ? 'eager' : 'lazy';
        if (index === 0) {
            image.setAttribute('fetchpriority', 'high');
        } else {
            image.removeAttribute('fetchpriority');
        }

        updateFlagMarks(flagCard, flag);
        visibleCards.add(flagCard);
        flagGrid().appendChild(flagCard);
    });

    // Detach the cards that fell out of the result set.
    Array.from(flagGrid().children).forEach((child) => {
        if (!visibleCards.has(child)) {
            child.remove();
        }
    });

    updateFlagCounter(state.filteredFlags.length);
}

export function updateFlagCounter(count) {
    const counter = document.getElementById('flagCounter');
    counter.textContent = count === 1
        ? t('flag_counter_one', { count })
        : t('flag_counter_other', { count });
    updateResultsBar(count);
}
