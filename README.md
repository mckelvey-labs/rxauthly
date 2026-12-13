# RxAuthly

RxAuthly is a local-first workflow aid for **prescription prior authorizations**. It is the pharmacy companion to Authly, which covers medical and service prior auths.

Prescriber office staff, nurses, pharmacy technicians, and pharmacists can track a request, the decision clock, tried-and-failed history, plan alternatives, follow-ups, and letter drafts.

It is **not** a HIPAA-covered system. There is no account and no server. Data stays in the browser. Enter initials or an internal reference only.

## Run

```bash
npm install
npm run dev
```

Production build:

```bash
npm test
npm run build
npm run preview
```

The production build is an installable PWA. It works offline after the first load because the queue is stored in `localStorage`.

## Timeframes

Defaults follow general CMS Part D rules and can be edited in Settings. They are planning aids. Verify them against the denial letter, the plan, and current CMS guidance.

- Coverage determination: 72 hours standard, 24 hours expedited, from receipt
- Exceptions (formulary, tiering, step therapy, quantity limit): those same hours, from receipt of the prescriber’s supporting statement
- Redetermination request: 65 calendar days from the denial notice
- Plan redetermination: 7 calendar days standard, 72 hours expedited

Medicare Advantage-PD drug requests generally follow Part D. Commercial and Medicaid clocks do not. The app labels those dates as unverified planning dates. Clocks run on calendar time, including weekends. Independent Review Entity timeframes are not calculated.

## Sample data

The first launch loads fictional cases so the queue, checklist, and letters can be tried. Clear them before any live work. Export JSON for a full backup, or CSV for the request list.
