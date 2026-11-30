# 002 — Analytics with consent gating

- **Status:** implemented
- **Date:** 2026-07-07 (retroactive spec; GA4 DebugView event check still pending → not yet "verified")
- **Spec:** 002
- **Supersedes / superseded-by:** —

## Intent

Consent-respecting analytics (GA4 + Microsoft Clarity) that load in
Consent Mode v2 denied-by-default state and only activate after
explicit opt-in, with the whole subsystem self-disabling when no
analytics IDs are configured.

## Behavioral Requirements

### Enablement gating
1. `analyticsEnabled = GA_ID !== '' || CLARITY_ID !== ''`
   (`src/lib/analytics.ts`).
2. WHEN both IDs are empty THEN `<Analytics>` returns null (no scripts)
   AND `<ConsentBanner>` never becomes visible.
3. WHEN only one ID is set THEN only that tool's script injects.

### Consent-mode defaults
4. GA init calls `gtag('consent','default', {...all four keys
   'denied'})` BEFORE `gtag('config', GA_ID, { send_page_view:false })`.
5. Clarity bootstrap calls `clarity('consent', false)` immediately.
6. `send_page_view:false` — page views are dispatched manually only.

### Consent persistence & update
7. Consent stored at `localStorage['cv-analytics-consent']` as
   `'granted' | 'denied'`; any other value reads as null.
8. `updateConsent(granted)` updates all four gtag consent keys and
   `clarity('consent', granted)`; all calls optional-chained so they
   no-op before scripts load.
9. On mount, stored consent is replayed via `updateConsent` — a
   returning visitor's choice re-applies every page load.

### Banner
10. WHEN `analyticsEnabled && getConsent() === null` THEN banner shows
    (first visit only). Accept/Decline persist + update + hide.
    Buttons ≥44 px tap targets; `role="dialog"`.

### Custom events
11. Manual `page_view` fires on every `pathname` change, guarded by
    `GA_ID`.
12. `trackEvent(name, params?)` fires to both gtag and clarity,
    optional-chained, SSR-guarded.
13. Event names are snake_case — **GA4 rejects hyphens**. Known
    events: `resume_download` (`{location}`), `chat_open`,
    `chat_offline_fallback_sent`, `page_view`.
    _2026-10-27, amended by spec 008: `chat_open` also fires from the
    home pane's first typed character, once per pane mount (008 Req 9)._
14. `<ResumeDownloadLink>` wraps `<a href="/resume.pdf" download>` and
    fires `resume_download` on click; client component so it embeds in
    server components (`Hero.tsx` location="hero", home page
    location="home-cta").

## Non-goals

- No analytics collection without explicit opt-in.
- No banner or scripts when IDs are unset.
- No hyphenated event names.
- No GA auto page-view.
- No server-side analytics (static export).

## Interface contract

| Env var | Unset behavior |
|---|---|
| `NEXT_PUBLIC_GA_ID` | No GA scripts; gtag calls no-op |
| `NEXT_PUBLIC_CLARITY_ID` | No Clarity script; clarity calls no-op |
| (both unset) | `<Analytics>` null; banner never shown |

## Verification

1. Unset both IDs, `pnpm run build`, grep `out/` for
   `googletagmanager|clarity.ms` → absent (Req 2).
2. With IDs set + cleared localStorage: no analytics network hits
   before Accept; `gtag('consent','default'…)` all denied (Req 4).
3. Accept → `localStorage['cv-analytics-consent'] === 'granted'`;
   reload → banner stays hidden, consent replayed (Reqs 7-10).
4. Click resume link / open chat → `resume_download` / `chat_open`
   visible in GA4 DebugView (Reqs 13-14). MANUAL — pending.
5. Navigate routes → exactly one `page_view` per change (Req 11).

## Open questions

- [ ] GA4 DebugView confirmation of custom events (blocks "verified").

## Amendment 2026-12-01: Clarity loads only after consent

- **Amendment status:** implemented (approved by Davit and merged 2026-12-01)

**Why:** a Lighthouse run on the live site (2026-11-30, fresh profile,
banner never clicked) recorded 8 third-party cookies from `clarity.ms`
and `c.bing.com`, although Req 5 signals `consent` false. That breaks
the intent "only activate after explicit opt-in" and scores Best
Practices 77.

### Requirements (replace Req 5; narrow Reqs 8, 9 and 12 for Clarity)

A1. WHEN stored consent is not `'granted'` (unset or `'denied'`) THEN no
    Clarity script element exists and the page sends no request to
    `clarity.ms` or `c.bing.com`.
A2. WHEN the visitor clicks Accept and `CLARITY_ID` is set THEN the
    Clarity script is injected without a reload, with `consent` true
    queued before the script runs.
A3. WHEN stored consent is `'granted'` on load THEN Clarity loads after
    mount, as in A2.
A4. The Clarity script is injected at most once per page load.
A5. `updateConsent(false)` calls `clarity('consent', false)` only if
    Clarity is already loaded; it never loads it.
A6. `trackEvent` calls made before Clarity is loaded are not sent to
    Clarity and are not replayed later.
A7. GA behaviour does not change: `gtag.js` still loads before consent in
    denied mode (Reqs 4, 6, 8, 9, 11).

### Verification (replaces step 2)

2a. IDs set, cleared storage, load `/` and `/projects`: no request to
    `clarity.ms` or `c.bing.com`, no Clarity `<script>` (A1).
2b. Click Accept: one Clarity tag request, no reload (A2, A4).
2c. Reload with `'granted'`: banner hidden, one Clarity tag request
    (A3, A4). Navigate to `/projects` and back: still one.
2d. Cleared storage, click Decline, reload: no Clarity request (A1, A5).
2e. GA: `gtag('consent','default', …)` all denied before Accept (A7).
2f. Lighthouse on the deployed site: `third-party-cookies` and
    `inspector-issues` pass.

Step 2's old wording "no analytics network hits before Accept" never
matched GA, which loads in denied mode; 2a and 2e replace it.

### Non-goals

- No control to withdraw consent after the banner is gone (none exists
  today).
- No change to the banner text or layout.
