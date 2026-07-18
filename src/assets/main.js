/**
 * Account Snapshot — Zendesk ticket sidebar app.
 *
 * On ticket load, reads organization/requester fields and runs read-only
 * Search / Satisfaction Ratings queries, then renders a compact account
 * context card. Every section loads independently and fails soft.
 *
 * Config lives in config.js (see config/config.example.js). Pure logic lives
 * in logic.js (unit-tested). This file is the controller: SDK + DOM only.
 */

const CFG = window.SNAPSHOT_CONFIG;
const L = window.SnapshotLogic;
const client = ZAFClient.init();

const ROWS = [
  { key: 'note', hidden: true }, // banner note handled separately
  { key: 'escalations', label: 'Active escalations' },
  { key: 'health', label: 'Account health' },
  { key: 'csat', label: `Bad CSAT (${CFG.CSAT_DAYS}d)` },
  { key: 'open', label: 'Open tickets' },
  { key: 'premium', label: 'Premium support' }
];

const REFRESH_MIN_MS = 3000;
let lastRefresh = 0;
const openState = { req: undefined, org: undefined };

init();

function init() {
  buildSkeleton();
  wireRefreshTriggers();
  refresh(true);
}

async function refresh(force) {
  const now = Date.now();
  if (!force && now - lastRefresh < REFRESH_MIN_MS) return;
  lastRefresh = now;
  try {
    const ctx = await client.get([
      'ticket.organization.id',
      'ticket.organization.name',
      'ticket.requester.id',
      'ticket.requester.email'
    ]);
    const org = { id: ctx['ticket.organization.id'], name: ctx['ticket.organization.name'] };
    const req = { id: ctx['ticket.requester.id'], email: ctx['ticket.requester.email'] };

    resetRows();
    loadFields(org, req);
    loadRequesterTickets(req);
    loadOrgTickets(org);
    loadCsat(req);
  } catch (err) {
    console.warn('[snapshot] refresh failed', err);
  }
}

function wireRefreshTriggers() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh(false);
  });
  window.addEventListener('focus', () => refresh(false));
  const btn = document.getElementById('refresh');
  if (btn) btn.addEventListener('click', () => refresh(true));
}

/* ---------- loaders ---------- */

async function loadFields(org, req) {
  const [orgFields, userFields] = await Promise.all([
    fetchFields('organizations', org.id, 'organization_fields'),
    fetchFields('users', req.id, 'user_fields')
  ]);

  renderNote(L.resolveBanner(orgFields[CFG.NOTE_KEY], userFields[CFG.NOTE_KEY], CFG.NOTE_PRECEDENCE));

  const health = (orgFields[CFG.HEALTH_KEY] || '').toString().trim();
  setRow('health', health ? healthNode(health) : '\u2014', health ? '' : 'muted');

  const premium = L.isChecked(orgFields[CFG.PREMIUM_KEY]);
  setRow('premium', tag(premium ? 'Subscribed' : 'Not subscribed', premium ? 'green' : 'grey'));
}

async function loadRequesterTickets(req) {
  if (!req.email) return finishOpen('req', null, () => setRow('escalations', '\u2014', 'muted'));
  try {
    const res = await search(`type:ticket requester:${req.email} ${L.openFilter(CFG.OPEN_EXCLUDE, CFG.TICKET_FORM_ID)}`);
    const escalated = (res.results || []).filter((t) => L.isEscalated(t, CFG.ESCALATION_FIELD_ID)).length;
    setRow('escalations', escalated > 0 ? tag(String(escalated), 'red') : '0', escalated > 0 ? '' : 'muted');
    setOpenPart('req', res.count);
  } catch (err) {
    console.warn('[snapshot] requester tickets failed', err);
    setRow('escalations', '\u2014', 'muted');
    setOpenPart('req', null);
  }
}

async function loadOrgTickets(org) {
  if (!org.name) return setOpenPart('org', null);
  try {
    const res = await search(`type:ticket organization:"${org.name}" ${L.openFilter(CFG.OPEN_EXCLUDE, CFG.TICKET_FORM_ID)}`);
    setOpenPart('org', res.count);
  } catch (err) {
    console.warn('[snapshot] org tickets failed', err);
    setOpenPart('org', null);
  }
}

async function loadCsat(req) {
  try {
    const start = L.sinceEpoch(CFG.CSAT_DAYS);
    const res = await client.request({
      url: `/api/v2/satisfaction_ratings.json?score=bad&start_time=${start}&sort_order=desc`,
      type: 'GET'
    });
    const mine = (res.satisfaction_ratings || []).filter((r) => r.requester_id === req.id).length;
    if (mine > 0) setRow('csat', tag(`\u26a0 ${mine}`, 'red'));
    else setRow('csat', 'None', 'muted');
  } catch (err) {
    console.warn('[snapshot] csat failed (satisfaction may be off / restricted)', err);
    setRow('csat', '\u2014', 'muted');
  }
}

/* ---------- Zendesk requests ---------- */

async function search(query) {
  return client.request({ url: `/api/v2/search.json?query=${encodeURIComponent(query)}`, type: 'GET' });
}

async function fetchFields(resource, id, container) {
  if (!id) return {};
  try {
    const res = await client.request({ url: `/api/v2/${resource}/${id}.json`, type: 'GET' });
    const record = res[resource.slice(0, -1)];
    return (record && record[container]) || {};
  } catch (err) {
    console.warn(`[snapshot] failed reading ${resource}/${id}`, err);
    return {};
  }
}

/* ---------- open-count row (two async parts) ---------- */

function setOpenPart(which, value) {
  openState[which] = value;
  const fmt = (v) => (v === null || v === undefined ? '\u2014' : String(v));
  const done = openState.req !== undefined && openState.org !== undefined;
  setRow('open', `Requester ${fmt(openState.req)} \u00b7 Org ${fmt(openState.org)}`, done ? '' : 'loading');
}

function finishOpen(which, value, sideEffect) {
  if (sideEffect) sideEffect();
  setOpenPart(which, value);
}

/* ---------- rendering ---------- */

function resetRows() {
  openState.req = undefined;
  openState.org = undefined;
  ROWS.filter((r) => !r.hidden).forEach((r) => {
    const el = document.getElementById(`val-${r.key}`);
    if (el) {
      el.className = 'value loading';
      el.replaceChildren();
      el.textContent = '\u2026';
    }
  });
}

function buildSkeleton() {
  const wrap = document.getElementById('rows');
  wrap.innerHTML = '';
  ROWS.filter((r) => !r.hidden).forEach((r) => {
    const row = document.createElement('div');
    row.className = 'row';
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = r.label;
    const val = document.createElement('span');
    val.className = 'value loading';
    val.id = `val-${r.key}`;
    val.textContent = '\u2026';
    row.append(label, val);
    wrap.appendChild(row);
  });
  resize();
}

function setRow(key, value, cls) {
  const el = document.getElementById(`val-${key}`);
  if (!el) return;
  el.className = `value ${cls || ''}`.trim();
  el.replaceChildren();
  if (value instanceof Node) el.appendChild(value);
  else el.textContent = value;
  resize();
}

function renderNote(text) {
  const el = document.getElementById('note');
  const t = (text || '').trim();
  el.hidden = !t;
  if (t) el.textContent = t;
  resize();
  notifyCopilot(t);
}

function tag(text, variant) {
  const s = document.createElement('span');
  s.className = `tag${variant ? ' tag-' + variant : ''}`;
  s.textContent = text;
  return s;
}

function healthNode(text) {
  const wrap = document.createElement('span');
  wrap.className = 'pulse';
  const dot = document.createElement('span');
  dot.className = `dot dot-${L.healthColor(text)}`;
  const label = document.createElement('span');
  label.textContent = text;
  wrap.append(dot, label);
  return wrap;
}

function notifyCopilot(text) {
  if (!CFG.USE_COPILOT_INFOBAR) return;
  const t = (text || '').trim();
  const args = t ? [t, CFG.COPILOT_KIND] : ['', 'clear'];
  client.invoke('notifyCopilot', ...args).catch((err) => console.warn('[snapshot] notifyCopilot unavailable', err));
}

function resize() {
  requestAnimationFrame(() => {
    client.invoke('resize', { width: '100%', height: `${document.body.scrollHeight}px` });
  });
}
