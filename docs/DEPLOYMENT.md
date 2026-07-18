# Deployment

## Option A — Upload as a private app (simplest)

1. Zip the contents of `src/` so `manifest.json` is at the archive root:
   ```bash
   cd src && zip -r ../account-snapshot.zip . -x '*.DS_Store' && cd ..
   ```
   (Make sure `assets/config.js` exists first — see README setup.)
2. In Zendesk: **Admin Center → Apps and integrations → Apps → Zendesk Support
   apps → Upload private app**.
3. To update later, use **Update** on the existing app (keeps it as one app and
   busts the asset cache).

## Option B — Zendesk CLI

```bash
zcli login -i
zcli apps:validate src/
zcli apps:create src/     # first time
zcli apps:update src/     # subsequent updates
```

## Environments

Field and form IDs are numeric and differ between sandbox and production. Keep
an environment-specific `config.js` (it is gitignored). Recommended: commit
`config.example.js` only, and generate `config.js` per environment in your
pipeline from environment variables.

## Post-deploy checklist

- [ ] Custom fields exist with matching keys/IDs in the target environment
- [ ] `ESCALATION_FIELD_ID` and `TICKET_FORM_ID` set for that environment
- [ ] Verify rendering under a non-admin agent role (permissions affect counts)
- [ ] Spot-check counts against a known account
- [ ] (If used) Agent Copilot enabled for the info-bar echo
