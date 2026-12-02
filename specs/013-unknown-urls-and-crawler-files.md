# 013 — Real 404s for unknown URLs, robots.txt and sitemap

- **Status:** verified (live checks 2026-12-01)
- **Date:** 2026-12-01
- **Spec:** 013
- **Supersedes / superseded-by:** — (removes the unknown-route fallback
  that spec 008 Req 5 and verification step 6 mention)

## Intent

Unknown URLs answer as "not found" instead of showing the home page, and
crawlers get a real `robots.txt` and sitemap.

## Behavioral Requirements

1. WHEN a requested path matches no file, no directory and no `.html`
   sibling THEN the host answers HTTP 404 with the body of `/404.html`.
2. WHEN `/`, `/projects`, `/about`, `/experience`, `/skills`,
   `/contact`, `/resume.pdf`, `/og.png` or any file under `/_next/` and
   `/images/` that exists is requested THEN it answers 200 as before.
3. The HTTPS redirect, the trailing-slash redirect and the
   `/name` → `/name.html` rewrite do not change.
4. WHEN `/robots.txt` is requested THEN it answers 200 as plain text,
   allows all crawlers and names the sitemap URL.
5. WHEN `/sitemap.xml` is requested THEN it answers 200 and lists exactly
   `https://davit.yedigaryan.pro/` and
   `https://davit.yedigaryan.pro/projects` (the redirect stubs are
   `noindex`).

## Non-goals

- No custom 404 page design: the page Next.js already emits is used.
- No `llms.txt`, AI catalog, security headers or cache-rule changes.

## Interface contract

- **Files/artifacts:** `out/.htaccess` (fallback rule removed,
  `ErrorDocument 404 /404.html` kept), `out/robots.txt`,
  `out/sitemap.xml`, `out/404.html`.

## Verification

1. Build; `out/` holds the four files above.
2. Serve `out/` with local Apache using `out/.htaccess`: unknown paths
   (`/nope`, `/nope/deeper`, `/images/nope.png`) give 404 with the
   `404.html` body (Req 1); the Req 2 paths give 200; `/projects/` gives
   301 (Req 3). The HTTPS redirect is not exercised locally.
3. `curl -i` on `/robots.txt` and `/sitemap.xml` (Reqs 4, 5).
4. After deploy, repeat steps 2 and 3 against the live host (it runs
   LiteSpeed, so local Apache is not proof).
5. Lighthouse on the deployed site: `robots-txt` passes or is not
   applicable; `llms-txt` and `ard-schema` are not applicable.

### Verification results (2026-12-01)

Steps 1-3 passed on local Apache before merge. After deploy of `deploy`
d975e75, step 4 passed on the live LiteSpeed host: unknown paths, missing
images and JS files answer 404 with the `404.html` body; the Req 2 paths
answer 200; trailing slash and plain http answer 301; `robots.txt` and
`sitemap.xml` answer 200. Step 5: Lighthouse 13.6.0 on `/`, median of 3
mobile and 3 desktop, scored 100 in all five categories. Only the home
page was rerun.

## Open questions

- [ ] None blocking.
