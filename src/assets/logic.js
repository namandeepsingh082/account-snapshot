/**
 * Pure helper logic for Account Snapshot.
 *
 * Kept free of any Zendesk SDK / DOM references so it can be unit-tested
 * under Node. Exposed as `window.SnapshotLogic` in the browser and as a CommonJS
 * module for the test runner (UMD-style wrapper below).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SnapshotLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  /**
   * Choose which banner note to show when both org and requester have one.
   * @param {string} orgText
   * @param {string} userText
   * @param {'requester'|'organization'|'stack'} precedence
   */
  function resolveBanner(orgText, userText, precedence) {
    const org = (orgText || '').trim();
    const user = (userText || '').trim();
    if (precedence === 'organization') return org || user;
    if (precedence === 'stack') return [user, org].filter(Boolean).join('\n\n');
    return user || org; // default: requester wins
  }

  /**
   * Build the Zendesk Search query fragment for "open" tickets, optionally
   * scoped to a single ticket form.
   * @param {string[]} excludeStatuses statuses that do NOT count as open
   * @param {string|number} [formId]
   */
  function openFilter(excludeStatuses, formId) {
    const parts = (excludeStatuses || []).map((s) => `-status:${s}`);
    if (formId) parts.push(`ticket_form_id:${formId}`);
    return parts.join(' ');
  }

  /**
   * Does a ticket (as returned by the Search API) have the escalation
   * checkbox custom field set to true?
   * @param {object} ticket
   * @param {number} fieldId
   */
  function isEscalated(ticket, fieldId) {
    const fields = (ticket && ticket.custom_fields) || [];
    const f = fields.find((x) => x.id === fieldId);
    return !!(f && (f.value === true || f.value === 'true'));
  }

  /**
   * Map a free-text health value to a color token for the status dot.
   * @param {string} text
   * @returns {'green'|'amber'|'red'|'grey'}
   */
  function healthColor(text) {
    const t = (text || '').toLowerCase();
    if (t.includes('green') || t.includes('healthy')) return 'green';
    if (t.includes('yellow') || t.includes('amber') || t.includes('watch')) return 'amber';
    if (t.includes('red') || t.includes('risk')) return 'red';
    return 'grey';
  }

  /** Interpret a checkbox-style value as a boolean. */
  function isChecked(value) {
    return value === true || value === 'true';
  }

  /** Epoch seconds for "n days ago", used to window the CSAT lookup. */
  function sinceEpoch(days, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    return Math.floor(now / 1000) - days * 86400;
  }

  return { resolveBanner, openFilter, isEscalated, healthColor, isChecked, sinceEpoch };
});
