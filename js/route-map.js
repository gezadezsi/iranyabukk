import * as L from '../vendor/leaflet/leaflet.esm.js'

// Leaflet measures its panes when the map is created, so its CSS must be applied first.
await loadStylesheet(new URL('../vendor/leaflet/leaflet.css', import.meta.url).href)

// Roam palette (public/css/roam.css)
const TRACK = '#306747'
const START = '#d9fa68'
const FINISH = '#ff9878'
const OUTLINE = '#111a19'

/**
 * Turns a [data-route-map] element into a Leaflet map with the route's track.
 *
 * Data attributes: data-track (JSON [[lat, lng], ...]), data-tile-url,
 * data-attribution. The map is drawn into [data-map-canvas].
 */
export default function initRouteMap(element) {
    if (element.dataset.mapReady) return

    let points = JSON.parse(element.dataset.track || '[]')
    let canvas = element.querySelector('[data-map-canvas]')

    if (points.length < 2 || ! canvas) return

    element.dataset.mapReady = '1'
    canvas.replaceChildren()

    let map = L.map(canvas, { scrollWheelZoom: false })

    L.tileLayer(element.dataset.tileUrl, {
        maxZoom: 19,
        attribution: element.dataset.attribution,
    }).addTo(map)

    let line = L.polyline(points, { color: TRACK, weight: 5, opacity: 0.9 }).addTo(map)

    let marker = (point, color, label) => L.circleMarker(point, {
        radius: 8, color: OUTLINE, weight: 3, fillColor: color, fillOpacity: 1,
    }).bindTooltip(label).addTo(map)

    let strings = siteStrings()

    marker(points[points.length - 1], FINISH, strings.finish ?? 'Finish')
    marker(points[0], START, strings.start ?? 'Start')

    map.fitBounds(line.getBounds(), { padding: [24, 24] })

    // Scroll-zoom only after the visitor interacts with the map, so the page scrolls normally.
    map.once('click focus', () => map.scrollWheelZoom.enable())
}

/** Interface texts of the page's language (layouts/site.blade.php, #site-strings). */
function siteStrings() {
    try {
        return JSON.parse(document.getElementById('site-strings')?.textContent || '{}')
    } catch {
        return {}
    }
}

function loadStylesheet(href) {
    if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve()

    return new Promise((resolve) => {
        let link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.onload = resolve
        link.onerror = resolve // Draw the map anyway; it is usable, just unstyled.
        document.head.append(link)
    })
}
