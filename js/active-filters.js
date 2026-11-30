// The active filters as a row of removable chips under the search box. Most of
// the filter buttons sit in "More filters", which starts collapsed, so a value
// turned on there, or by a ?q= link, was active but nowhere to be seen. The row
// shows every active value in one place, in config order, and each chip turns
// its value off.
import { state } from './state.js';
import { t } from './translate.js';
import { FILTER_GROUPS } from './filter-config.js';
import { toggleFilter } from './filters.js';

function chipList() {
    return document.getElementById('activeFilters');
}

export function renderActiveFilters() {
    const list = chipList();
    if (!list) {
        return;
    }

    const chips = FILTER_GROUPS.flatMap((group) => group.values
        .filter((value) => state.filters[group.key].has(value))
        .map((value) => {
            const label = t(`${group.key}_${value}`);
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'active-filter-chip';
            button.dataset.key = group.key;
            button.dataset.value = value;
            if (group.key === 'color') {
                button.dataset.color = value;
            }
            button.setAttribute('aria-label', t('remove_filter_aria', { label }));
            button.innerHTML = '<span class="active-filter-label"></span>'
                + '<svg class="icon" aria-hidden="true"><use href="#i-xmark"></use></svg>';
            button.querySelector('.active-filter-label').textContent = label;

            const item = document.createElement('li');
            item.appendChild(button);
            return item;
        }));

    list.replaceChildren(...chips);
    list.hidden = chips.length === 0;
    list.setAttribute('aria-label', t('active_filters_aria'));
}

export function initActiveFilters() {
    const list = chipList();
    if (!list) {
        return;
    }

    list.addEventListener('click', (event) => {
        const chip = event.target.closest('.active-filter-chip');
        if (!chip) {
            return;
        }
        const index = [...list.querySelectorAll('.active-filter-chip')].indexOf(chip);
        toggleFilter(chip.dataset.key, chip.dataset.value);

        // The chip is gone after the re-render. Keep keyboard focus in the row:
        // on the chip that took its place, else the one before, else the search.
        const remaining = list.querySelectorAll('.active-filter-chip');
        const next = remaining[Math.min(index, remaining.length - 1)];
        (next || document.getElementById('searchInput')).focus();
    });
}
