# Architecture

## Files

```
src/
  manifest.json          ZAF app manifest (ticket_sidebar location)
  translations/en.json   App name + descriptions
  assets/
    iframe.html          Entry point; loads config -> logic -> main
    config.js            Environment-specific values (gitignored)
    logic.js             Pure, unit-tested helpers (no SDK/DOM)
    main.js              Controller: SDK calls, DOM rendering, refresh
    style.css            Zendesk Garden-aligned styling
config/config.example.js Template for config.js
tests/logic.test.js      Unit tests for logic.js
```

## Separation of concerns

- **logic.js** is deliberately free of Zendesk/DOM references. It contains the
  decisions that are easy to get wrong (note precedence, search-query building,
  checkbox parsing, health->color mapping, CSAT windowing) and is fully unit
  tested under Node without a browser.
- **main.js** is the thin controller: it calls the ZAF client, orchestrates the
  parallel loaders, and writes results to the DOM. It imports pure helpers from
  `logic.js` via a global (`window.SnapshotLogic`).

## Request flow

All data calls are read-only `client.request` GETs, authenticated by the
agent's own session (no tokens embedded in the app):

| Row | Endpoint |
|-----|----------|
| note / health / premium | `GET /api/v2/organizations/{id}`, `GET /api/v2/users/{id}` |
| escalations + requester open count | `GET /api/v2/search` (requester, open, form-scoped) |
| org open count | `GET /api/v2/search` (organization, open) |
| bad CSAT | `GET /api/v2/satisfaction_ratings?score=bad&start_time=...` |

## Resilience

- Each loader is independently try/caught; a failure sets one row to a dash.
- The open-ticket row is assembled from two async parts and only leaves the
  loading state when both return.
- A focus/visibility listener re-fetches on return to the ticket, debounced by
  `REFRESH_MIN_MS`; a manual refresh button bypasses the debounce.
