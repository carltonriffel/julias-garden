# Julia’s Garden

A watercolor garden planner: draw beds to scale, plant them at the right spacing, and see what needs doing this week.

Open `index.html`, or use the GitHub Pages site. There is nothing to build, but the folders have to stay together.

## Pages
- **Garden**: the map, with a panel for whatever is selected. Change the spacing, planting date or harvest date and everything linked to it follows. The slider under the map shows the garden on any day of the year.
- **Plant** (in the Garden toolbar) turns the panel into a searchable plant list. Tap a plant and then the map, or drag it onto a bed. Opened from a bed, each tap adds a row there.
  A planting can have several rows: use the Rows slider, or drag a corner of its box. Longer adds plants, deeper adds rows.
  **Build** has fences, edging, teepees and other structures, and trees. **Ground** paints grass, dirt, wood chips, woods and more. The map has no edge: drag open ground to look around, pinch or scroll to zoom, and Fit to see everything.
- **Schedule**: a timeline of every planting (drag a bar to move it), a month view, and a to-do list.
- **Plants**: spacing and timing guides. Star the ones wanted in this garden and they lead its plant list. Add your own plants here too.
- **Journal**: watering and harvests, with totals by year.

Switch gardens and seasons at the top. Each garden has its own soil and frost dates.

## How dates are worked out
`plan()` in `js/core.js` starts from a planting date: the one chosen, or the first good day after the garden's last frost. Seed starting, sprouting, harvest and the day the bed is free are counted from it. Setting any of those moves the planting date instead. Watering comes from root depth and soil.

Press ⌘K or `/` to type a command, such as `Add 2 rows of carrots in Kitchen`. On the map, Tab reaches each item and the arrow keys move it.

## Weather
Each garden can have a ZIP code. Typing an address works too, but only its ZIP code is kept or sent. Frost dates come from up to 30 years of daily lows at nearby stations at a similar height, weighted by distance ([NOAA records](https://www.rcc-acis.org)), with [Open-Meteo](https://open-meteo.com) records as a fallback. The forecast is also from Open-Meteo, which is free for non-commercial use. It holds back suggested dates for tender plants, warns about cold nights, and counts rain as watering.

A link ending in `#zip=` and a ZIP code sets up a garden that has no place yet.

## Where the garden is saved
In the browser, under `gardenbook:v3`. Data from earlier versions (`v1`, `v2`) is copied across once and never changed.

To share gardens between devices, open Menu → Sync between devices. It uses one secret gist and a GitHub token with only the `gist` permission. The token is kept in the browser’s storage, which every site on the same `github.io` address can read. A secret gist is unlisted, not private: anyone with its link can read it.

## Code
- `js/plants.js`: plant data and name matching
- `js/looks.js`: draws each plant
- `js/scenery.js`: draws ground, fences, edging and structures
- `js/core.js`: saving, merging, spacing, timing and seasons, with no page code
- `js/weather.js`: frost dates and forecast
- `js/sync.js`: sync through GitHub
- `js/app.js`: the page

When any file in `js` or `css` changes, raise the `?v=` number on the links in `index.html`, so browsers fetch the new files together.

Tests: `node --test`
