/**
 * Copy this file to `src/assets/config.js` and fill in the values for your
 * Zendesk instance. Field IDs are numeric and differ between environments
 * (e.g. sandbox vs production), so keep an environment-specific copy.
 *
 *   cp config/config.example.js src/assets/config.js
 */
window.SNAPSHOT_CONFIG = {
  // Text field key present on BOTH user and organization records.
  NOTE_KEY: 'account_note',

  // Organization field keys.
  HEALTH_KEY: 'account_health',        // free text, e.g. "Green" / "Watch" / "At risk"
  PREMIUM_KEY: 'premium_support',      // checkbox, true = subscribed

  // Numeric custom-field id of the "escalation active" checkbox on tickets.
  ESCALATION_FIELD_ID: 0,              // <-- replace with your field id

  // Only count tickets on this form. Set to '' to count across all forms.
  TICKET_FORM_ID: '',                  // <-- replace with your form id or leave ''

  // Statuses that do NOT count as "open".
  OPEN_EXCLUDE: ['solved', 'closed'],

  // CSAT window, in days.
  CSAT_DAYS: 60,

  // Banner precedence when both org and requester have a note.
  NOTE_PRECEDENCE: 'requester',        // 'requester' | 'organization' | 'stack'

  // Optional: echo the note to the Agent Copilot info bar (if enabled).
  USE_COPILOT_INFOBAR: false,
  COPILOT_KIND: 'notice'               // notice | warning | error
};
