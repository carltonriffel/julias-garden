# Julia’s Garden

A watercolor garden planner: draw beds to scale, plant them at the right spacing, and see what needs doing this week.

Open `index.html`, or use the GitHub Pages site. There is nothing to build, but the folders have to stay together.

## Pages
- **This week**: what to start, plant, water and pick, counted from your frost dates.
- **Garden**: the map. Choose a season at the top. “Start next year” keeps beds, trees and perennials.
- **Calendar**: a month view, or a list for editing dates and counts.
- **Plants**: spacing and timing guides. Add your own plants here too.
- **Journal**: watering and harvests, with totals by year.

Press ⌘K or `/` to type a command, such as `Add 2 rows of carrots in Kitchen`. On the map, Tab reaches each item and the arrow keys move it.

## Where the garden is saved
In the browser, under `gardenbook:v2`. The first version’s data (`gardenbook:v1`) is copied across once and never changed.

To share a garden between devices, open Menu → Sync between devices. It uses one secret gist and a GitHub token with only the `gist` permission. The token is kept in the browser’s storage, which every site on the same `github.io` address can read. A secret gist is unlisted, not private: anyone with its link can read it.

## Code
- `js/plants.js`: plant data and name matching
- `js/looks.js`: draws each plant
- `js/core.js`: saving, merging, spacing, timing and seasons, with no page code
- `js/sync.js`: sync through GitHub
- `js/app.js`: the page

Tests: `node --test`
