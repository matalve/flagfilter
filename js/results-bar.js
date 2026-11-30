// Phone-only results bar: the count of matching flags, a button that jumps to
// them, and Reset, fixed to the bottom of the screen. On a phone the filters
// fill the first screens and the header counter is out of view, so a tap on a
// filter gave no visible answer. The bar is the visible half; the header
// counter stays the live region for screen readers at every width.
import { state } from './state.js';
import { t } from './translate.js';
import { FILTER_GROUPS } from './filter-config.js';
import { resetAllFilters } from './filters.js';

function hasActiveCriteria() {
    if (state.search && state.search.trim() !== '') {
        return true;
    }
    return Boolean(state.filters) && FILTER_GROUPS.some((group) => state.filters[group.key]?.size > 0);
}

export function updateResultsBar(count) {
    const show = document.getElementById('resultsBarShow');
    const reset = document.getElementById('resultsBarReset');
    if (!show || !reset) {
        return;
    }

    let label;
    if (count === 0) {
        label = t('results_bar_none');
    } else if (count === 1) {
        label = t('results_bar_show_one', { count });
    } else {
        label = t('results_bar_show_other', { count });
    }
    show.querySelector('.results-bar-label').textContent = label;
    show.disabled = count === 0;

    reset.hidden = !hasActiveCriteria();
    reset.querySelector('.results-bar-reset-label').textContent = t('reset_button');
    reset.setAttribute('aria-label', t('reset_button_aria'));
}

export function initResultsBar() {
    const show = document.getElementById('resultsBarShow');
    const reset = document.getElementById('resultsBarReset');
    if (!show || !reset) {
        return;
    }

    show.addEventListener('click', () => {
        const grid = document.getElementById('flagGrid');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        grid.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        // Hand focus to the first result, so a keyboard or screen-reader user
        // lands where a sighted user is now looking.
        grid.querySelector('.learn-more-btn')?.focus({ preventScroll: true });
    });

    reset.addEventListener('click', resetAllFilters);
}
