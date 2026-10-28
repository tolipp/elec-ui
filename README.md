# ELEC Next – UI-Prototyp

Clickable frontend prototype for the ELEC replacement (Term Paper, Enterprise IT Architectures, UZH HS2026).
Modelled on the current masks (Archive.zip: Generic-Entry, Mask 1–4, Example-WP).

## Run

```bash
npm install
npm start          # http://localhost:4200
```

Angular 22 needs Node ≥ 22. `node@24` is a dev dependency, so `npm start` / `npm run build` use it even if the system Node is older.

## What it shows

| Core function (case) | Where |
|---|---|
| Display cases per inbox, search, filter, sort | Inbox page, sidebar (Meine Inbox, Warteliste, team inboxes, Gesamtliste) |
| Process case | Case page: action groups from the process definition, actions call target systems (IDC, LZ PV, BZ BW) via WorkPerformer (simulated, incl. failure + retry) |
| Forward case | Inbox toolbar (multi-select) or case menu `⋮` |
| Merge case | Inbox toolbar (≥ 2 selected) or case menu (same Abrechnungs-Nr.) |
| Create new case | Inbox toolbar ✎, or "ZAS-Auszug beauftragen" as sub-case |
| Set case pending / resume | Action "Fall pendent setzen" or case menu; pending cases go to Warteliste |
| Documents and attributes | Right panel: Dokumente (viewer), Partnerdaten, Informationen zum Fall, Notizen, Fall-Historie |
| Next case ("Nächsten Fall holen") | 🏃 icon: claims the highest-priority unassigned case |

Only the assignee can execute actions ("Fall übernehmen"); pending, archived and merged cases are read-only.

## Architecture ideas it demonstrates

- **Parameterised UI.** [`public/config/processes.json`](public/config/processes.json) defines each process: steps, action groups, actions (kind, target system) and context fields. The case page has no process-specific code; adding one of the ~180 processes is config only.
- **API-first.** [`CaseApi`](src/app/core/case-api.service.ts) is an in-memory mock; each method is commented with the REST endpoint it stands for. In the real system it is replaced by a client generated from the OpenAPI contract of the Java EE backend.
- **One component library.** Angular Material with one theme ([`styles.scss`](src/styles.scss)), shared panel and dialogs in [`shared/`](src/app/shared).
- **SSO, tenant, environment.** Header shows tenant (SVA Zürich first), environment badge (DEV/TEST/PROD) and SSO user. Login itself is not implemented.

## Structure

```
src/app/
  core/      model.ts, case-api.service.ts (mock API), mock-data.ts (fictitious data)
  inbox/     inbox list with toolbar, filter, sort, preview panel
  case/      case processing page (action groups)
  shared/    case-panel (right panel), dialogs (forward, pending, merge, new case, document)
public/config/processes.json   process definitions
```

## Not in scope

No backend, no persistence (reload resets data), no real SSO, DMS or WorkPerformer calls. All data is invented.
