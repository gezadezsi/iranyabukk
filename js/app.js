// Public site entry point (also used by the static export). Roam design: design/js/app.js.

// Loaded as an ES module after /vendor/bootstrap/bootstrap.bundle.min.js (navbar collapse,
// dropdowns, modal, offcanvas, accordion; the bundle includes Popper), see layouts/site.blade.php.

const MAP_CONSENT_KEY = 'prom-map-consent'
const TRIP_KEY = 'prom-trip'

const ICONS = {
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    heart: '<path d="M20.8 8.6c0 4.2-8.8 9.5-8.8 9.5S3.2 12.8 3.2 8.6a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z"/>',
}

const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const storage = {
    get(key, fallback) {
        try {
            return JSON.parse(window.localStorage.getItem(key)) ?? fallback
        } catch {
            return fallback
        }
    },
    set(key, value) {
        try {
            window.localStorage.setItem(key, JSON.stringify(value))

            return true
        } catch {
            return false // Private browsing: kept for this page only.
        }
    },
}

/**
 * Interface texts in the page's language (layouts/site.blade.php, #site-strings).
 * t('saveTitle', { title }) replaces :title; unknown keys return the key.
 */
const STRINGS = (() => {
    try {
        return JSON.parse(document.getElementById('site-strings')?.textContent || '{}')
    } catch {
        return {}
    }
})()

const t = (key, replacements = {}) => Object.entries(replacements)
    .reduce((text, [name, value]) => text.replaceAll(`:${name}`, String(value)), STRINGS[key] ?? key)

let toastTimer

function toast(message) {
    let element = document.querySelector('[data-toast]')

    if (! element) return

    element.querySelector('[data-toast-text]').textContent = message
    element.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => element.classList.remove('show'), 2300)
}

/**
 * Site search. The index of the page's language (html[data-search-index], e.g.
 * /en/search-index.json: [{title, url, type, text}]) is loaded the first time
 * the dialog opens, so it also works on the static export.
 */
function setUpSearch() {
    let modal = document.getElementById('search-modal')
    let input = modal?.querySelector('[data-search-input]')
    let results = modal?.querySelector('[data-search-results]')

    if (! input || ! results) return

    let index = null

    let indexUrl = document.documentElement.dataset.searchIndex || '/search-index.json'

    let load = () => index ??= fetch(indexUrl, { headers: { Accept: 'application/json' } })
        .then((response) => (response.ok ? response.json() : []))
        .catch(() => [])

    let render = async () => {
        let query = input.value.trim().toLowerCase()

        if (! query) {
            results.innerHTML = `<p class="text-secondary">${escapeHtml(t('searchHint'))}</p>`

            return
        }

        let entries = await load()

        if (query !== input.value.trim().toLowerCase()) return

        let found = entries
            .filter((entry) => [entry.title, entry.type, entry.text].join(' ').toLowerCase().includes(query))
            .slice(0, 12)

        results.innerHTML = found.length
            ? found.map((entry) => `<a class="search-result" href="${escapeHtml(entry.url)}"><span><strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml([entry.type, entry.text].filter(Boolean).join(' · '))}</small></span>${icon('arrow')}</a>`).join('')
            : `<p class="text-secondary">${escapeHtml(t('noResults'))}</p>`
    }

    modal.addEventListener('show.bs.modal', load)
    modal.addEventListener('shown.bs.modal', () => input.focus())
    input.addEventListener('input', render)
}

/**
 * "My trip": routes saved with a [data-save] heart button, kept in this browser.
 * Each button carries data-save (unique key), data-save-title, data-save-url, data-save-meta.
 */
function setUpTrip() {
    let saved = storage.get(TRIP_KEY, [])

    if (! Array.isArray(saved)) saved = []

    let isSaved = (key) => saved.some((item) => item.key === key)

    let update = () => {
        document.querySelectorAll('[data-trip-count]').forEach((count) => { count.textContent = saved.length })

        document.querySelectorAll('[data-save]').forEach((button) => {
            let on = isSaved(button.dataset.save)
            let title = button.dataset.saveTitle

            button.classList.toggle('is-saved', on)
            button.setAttribute('aria-pressed', String(on))
            button.setAttribute('aria-label', t(on ? 'removeTitle' : 'saveTitle', { title }))
            let label = button.querySelector('[data-save-label]')
            if (label) label.textContent = t(on ? 'saved' : 'save')
        })

        let list = document.querySelector('[data-trip-list]')
        let empty = document.querySelector('[data-trip-empty]')

        if (list) {
            list.innerHTML = saved.map((item) => `<div class="trip-item"><a href="${escapeHtml(item.url)}"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.meta)}</small></a><button type="button" class="btn icon-button" data-trip-remove="${escapeHtml(item.key)}" aria-label="${escapeHtml(t('removeTitle', { title: item.title }))}">${icon('heart')}</button></div>`).join('')
        }

        if (empty) empty.hidden = saved.length > 0
    }

    let persist = (message) => {
        let stored = storage.set(TRIP_KEY, saved)
        update()
        toast(message + (stored ? '' : ' ' + t('sessionOnly')))
    }

    document.addEventListener('click', (event) => {
        let saveButton = event.target.closest('[data-save]')
        let removeButton = event.target.closest('[data-trip-remove]')

        if (saveButton) {
            let key = saveButton.dataset.save

            if (isSaved(key)) {
                saved = saved.filter((item) => item.key !== key)
                persist(t('removed'))
            } else {
                saved = [...saved, { key, title: saveButton.dataset.saveTitle, url: saveButton.dataset.saveUrl, meta: saveButton.dataset.saveMeta || '' }]
                persist(t('added'))
            }
        }

        if (removeButton) {
            saved = saved.filter((item) => item.key !== removeButton.dataset.tripRemove)
            persist(t('removed'))
        }
    })

    update()
}

/**
 * Route list: filter chips (route type, preselected by ?type=…), a difficulty
 * select and a text search over the routes on this page. Without JavaScript all
 * routes are listed and the controls stay hidden.
 */
function setUpDirectory() {
    let directory = document.querySelector('[data-directory]')

    if (! directory) return

    let search = directory.querySelector('[data-directory-search]')
    let difficulty = directory.querySelector('[data-directory-difficulty]')
    let count = directory.querySelector('[data-directory-count]')
    let empty = directory.querySelector('[data-directory-empty]')
    let filter = 'all'

    directory.querySelectorAll('[data-directory-controls]').forEach((controls) => { controls.hidden = false })

    let apply = () => {
        let query = (search?.value || '').trim().toLowerCase()
        let visible = 0

        directory.querySelectorAll('[data-directory-item]').forEach((item) => {
            let matches = (filter === 'all' || item.dataset.filter === filter)
                && (! difficulty?.value || item.dataset.difficulty === difficulty.value)
                && (! query || item.dataset.search.includes(query))

            item.hidden = ! matches
            visible += matches ? 1 : 0
        })

        if (count) count.textContent = t(visible === 1 ? 'result' : 'results', { count: visible })
        if (empty) empty.hidden = visible > 0
    }

    let select = (chip) => {
        filter = chip.dataset.filterChip

        directory.querySelectorAll('[data-filter-chip]').forEach((other) => {
            other.classList.toggle('active', other === chip)
            other.setAttribute('aria-pressed', String(other === chip))
        })

        apply()
    }

    directory.querySelectorAll('[data-filter-chip]').forEach((chip) => chip.addEventListener('click', () => select(chip)))
    search?.addEventListener('input', apply)
    difficulty?.addEventListener('change', apply)

    // Deep link, e.g. a "Cycling routes" menu item pointing to /routes?type=cycling
    let requested = new URLSearchParams(window.location.search).get('type')
    let requestedChip = [...directory.querySelectorAll('[data-filter-chip]')].find((chip) => chip.dataset.filterChip === requested)

    if (requestedChip) select(requestedChip)
}

/**
 * Walking route maps. Leaflet is only downloaded on pages that show a map,
 * and, when consent is required, only after the visitor asks for it (tiles
 * come from a third-party server). The choice is remembered in the browser.
 */
function setUpRouteMaps() {
    let elements = document.querySelectorAll('[data-route-map]')

    if (elements.length === 0) return

    let load = () => import('./route-map.js').then(({ default: initRouteMap }) => elements.forEach(initRouteMap))

    let consentGiven = () => {
        try {
            return window.localStorage.getItem(MAP_CONSENT_KEY) === 'yes'
        } catch {
            return false
        }
    }

    let needsConsent = [...elements].some((element) => element.dataset.consent === '1')

    if (! needsConsent || consentGiven()) {
        elements.forEach((element) => element.querySelector('[data-map-consent]')?.remove())
        load()

        return
    }

    elements.forEach((element) => {
        element.querySelector('[data-map-load]')?.addEventListener('click', () => {
            try {
                window.localStorage.setItem(MAP_CONSENT_KEY, 'yes')
            } catch {
                // Private browsing: show the map for this page only.
            }

            document.querySelectorAll('[data-map-consent]').forEach((notice) => notice.remove())
            load()
        })
    })
}

/**
 * Route image gallery: the thumbnail that opened the modal picks the slide; arrow
 * keys browse while it is open. Bootstrap provides the modal, swipe and controls.
 */
function setUpGallery() {
    let modal = document.querySelector('[data-gallery-modal]')

    if (! modal || ! window.bootstrap) return

    let carouselElement = modal.querySelector('.carousel')
    let carousel = window.bootstrap.Carousel.getOrCreateInstance(carouselElement, { interval: false, ride: false, keyboard: false })
    let slides = [...carouselElement.querySelectorAll('.carousel-item')]
    let counter = modal.querySelector('[data-gallery-counter]')

    let showCount = (index) => {
        if (counter && slides.length > 1) counter.textContent = `${index + 1} / ${slides.length}`
    }

    modal.addEventListener('show.bs.modal', (event) => {
        let index = Math.min(Math.max(Number(event.relatedTarget?.dataset.galleryIndex) || 0, 0), slides.length - 1)

        // Jump without the slide animation.
        slides.forEach((slide, i) => slide.classList.toggle('active', i === index))
        showCount(index)
    })

    carouselElement.addEventListener('slid.bs.carousel', (event) => showCount(event.to))

    modal.addEventListener('keydown', (event) => {
        if (slides.length < 2) return

        if (event.key === 'ArrowLeft') carousel.prev()
        if (event.key === 'ArrowRight') carousel.next()
    })
}

document.addEventListener('DOMContentLoaded', () => {
    setUpSearch()
    setUpTrip()
    setUpDirectory()
    setUpRouteMaps()
    setUpGallery()
})
