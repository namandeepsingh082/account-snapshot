# Account Snapshot

A **Zendesk Support sidebar app** that gives support agents live, at-a-glance
account context the moment they open a ticket — so they can act on who they're
talking to without hunting across tabs, reports, or other tools.

> This is an independent, portfolio version of a production app I designed and
> shipped. It uses generic field names and placeholder IDs; it contains no
> employer code, credentials, customer data, or internal URLs.

![status](https://img.shields.io/badge/tests-passing-brightgreen)
![framework](https://img.shields.io/badge/Zendesk-ZAF%20v2-blue)
![license](https://img.shields.io/badge/license-MIT-lightgrey)

---

## The problem

When an agent opens a support ticket, the information that determines *how* they
should handle it — is this account escalated, are they unhappy, is this a
premium customer, how many tickets do they have open — is scattered across
different screens. Agents either skip that context (leading to tone-deaf or
mis-prioritized replies) or lose time gathering it manually on every ticket.

**Account Snapshot** pulls that context into one card in the ticket
sidebar, populated automatically on load and refreshed when the agent returns
to the ticket.

## What it shows

| Row | Source | Meaning |
|-----|--------|---------|
| Banner note | text field on org/requester | An account-specific note (e.g. handling instructions) |
| Active escalations | Search API + ticket checkbox field | Requester's open, escalated tickets (form-scoped) |
| Account health | organization field | Health signal, rendered as a colored dot |
| Bad CSAT (60d) | Satisfaction Ratings API | Count of bad ratings by the requester in the window |
| Open tickets | Search API counts | Open ticket count for requester and organization |
| Premium support | organization checkbox field | Whether the account is on a premium tier |

## Architecture & workflow

```
Agent opens ticket
        │
        ▼
ZAF sidebar iframe loads (config.js → logic.js → main.js)
        │
        ├─ client.get(ticket.organization / requester context)
        │
        ├─ parallel, fail-soft loaders ──────────────────────────────┐
        │     GET /organizations/{id}  → org fields (note/health/premium)
        │     GET /users/{id}          → user fields (note)
        │     GET /search  requester open tickets → count + escalations
        │     GET /search  org open tickets       → count
        │     GET /satisfaction_ratings?score=bad → recent bad CSAT
        │                                                             │
        ▼                                                             ▼
Each result updates its own row independently (a failed call → one dash,
the rest still render). Card auto-resizes to content.
        │
        ▼
Re-fetch on tab focus / visibility change (debounced) + manual refresh button.
```

Design principles:

- **Read-only.** The app only issues GET requests and renders text. It never
  writes to a ticket, so it cannot block or corrupt agent work.
- **Fail-soft, per section.** Each row has independent error handling; one
  failing query degrades to a single dash rather than blanking the card.
- **Config-driven.** All environment-specific values (field IDs, form ID) live
  in one config object, so the same code ships to sandbox and production.
- **Testable core.** Pure logic (precedence, query building, field parsing) is
  isolated in `logic.js` and unit-tested; the controller holds only SDK/DOM.

## Tech stack

- **Zendesk App Framework (ZAF) v2** — sidebar-app location, `client.get`,
  `client.request`, `client.invoke('resize' | 'notifyCopilot')`
- **Zendesk REST APIs** — Search, Users, Organizations, Satisfaction Ratings
- **Vanilla JavaScript (ES2020)**, HTML, CSS — no framework, no build step
- **Node.js test runner** (`node --test`) for unit tests
- **GitHub Actions** for CI (syntax check + tests)
- **Zendesk CLI (`zcli`)** for validate/deploy

## Key automation & engineering features

- Automatic, zero-click account context on every ticket open
- Search-driven live counts (exact totals via the API's `count`, not page math)
- Windowed CSAT lookup scoped to the requester
- Auto-refresh on focus/visibility so edits made elsewhere appear without a
  hard reload, with a debounce to avoid redundant calls
- Optional echo of the banner note to the Agent Copilot info bar
- Graceful degradation and observable warnings (`[snapshot]` console logs) for
  quick field-ID troubleshooting

## Setup & installation

**Prerequisites:** a Zendesk Support instance with Agent Workspace, the custom
fields listed below, and Node.js 20+ for tests. Install the Zendesk CLI:

```bash
npm install -g @zendesk/zcli
```

**1. Create the fields in Zendesk** (Admin Center → People / Ticket fields):

| Field | Type | Where |
|-------|------|-------|
| `account_note` | text | user **and** organization |
| `account_health` | text | organization |
| `premium_support` | checkbox | organization |
| escalation flag | checkbox | ticket (note its numeric id) |

**2. Configure:**

```bash
cp config/config.example.js src/assets/config.js
# edit src/assets/config.js — set ESCALATION_FIELD_ID, TICKET_FORM_ID, keys
```

**3. Validate & run locally:**

```bash
npm test                    # unit tests
zcli apps:validate src/     # framework validation
zcli apps:server src/       # serve locally against your instance
```

**4. Deploy:** see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Sample input / output

**Input** (records the app reads):

```jsonc
// organization fields
{ "account_note": "Enterprise — loop in CSM before closing.",
  "account_health": "Watch",
  "premium_support": true }
// requester open tickets (search) → count: 4, one with escalation flag = true
// satisfaction_ratings?score=bad (last 60d) for requester → 2
```

**Output** (rendered card):

```
┌────────────────────────────────────────────┐
│ Enterprise — loop in CSM before closing.     │  ← banner note
├──────────────────────────────────────────────┤
│ Active escalations                        [1] │  ← red pill
│ Account health              ● Watch           │  ← amber dot
│ Bad CSAT (60d)                         [⚠ 2]  │  ← red pill
│ Open tickets           Requester 4 · Org 11   │
│ Premium support                 [Subscribed]  │  ← green pill
└────────────────────────────────────────────┘
```

## Testing

```bash
npm test
```

Pure logic is covered by unit tests (precedence rules, query construction,
checkbox parsing, health mapping, CSAT windowing). CI runs them on every push.

## Challenges & learnings

- **App locations are fixed.** Zendesk apps can only render in defined slots
  (sidebar, top bar, nav bar, editor, modal) — not arbitrary points in the
  ticket UI. I learned to choose placement around the platform's constraints
  rather than fighting them, and to distinguish the panel icon asset
  (`logo-small.png`) from the marketplace logo.
- **Search is eventually consistent.** Counts can briefly lag a very recent
  change, and searches run under the viewing agent's permissions — so I treat
  the numbers as near-real-time and documented that behavior explicitly.
- **Fail-soft matters in production.** Because a wrong field ID fails silently
  (a dash), I built per-section isolation and observable logs so a
  misconfiguration degrades gracefully and is quick to diagnose.
- **Separate the testable core.** Moving pure logic out of the SDK/DOM
  controller made the important behavior unit-testable without a headless
  browser — a small change that made the project far easier to verify.

## License

MIT — see [LICENSE](LICENSE).
