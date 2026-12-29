# 014 - Chat Markdown on demand, CSS motion instead of framer-motion

- **Status:** implemented (2026-12-30, branch `perf/lazy-chat`, not merged or deployed); verification step 10 waits for the deploy
- **Date:** 2026-12-29
- **Spec:** 014
- **Supersedes / superseded-by:** - (amends 008 Req 11 and Req 19, see "Amendments"; 001 Req 24 is unchanged)

## Intent

Every page downloads the chat's Markdown renderer and an animation
library, although most visitors never open the chat. Load the Markdown
renderer only when a message has to be shown, and replace the animation
library with CSS, so each page downloads about 40% less JavaScript.

## Measurements behind this spec

Prototypes built from `main` (db1acb3) with dummy env values, 2026-12-29.
Compressed (brotli 5) JavaScript requested before any interaction; `/`
and `/projects` load the same amount.

| Build | JavaScript | Change |
| ----- | ---------- | ------ |
| today | 199.5 KB | - |
| A: Markdown on demand, framer-motion stays | 159.1 KB | -40.4 KB |
| B: A, plus the panel on demand, form fade removed | 118.7 KB | -80.8 KB |
| **C (this spec): A, plus CSS motion, no framer-motion** | **121.0 KB** | **-78.5 KB** |

C is chosen over B: 2.3 KB more, but the panel stays in the page, so
there is no wait on the first click, no focus race and no panel that can
fail to load.

Expect less data, not a visibly faster page. On `/projects` with the CPU
slowed 4 times, script time was 148 ms today and 134 ms in B (ranges
overlap; C was not measured), and Lighthouse is already 100.

## Behavioral Requirements

### Markdown on demand

1. WHEN `/` loads with no stored conversation, or any other page loads
   with or without one, THEN the browser requests no file containing
   `react-markdown` or `remark-gfm`.

2. WHEN one of these happens for the first time in a page's life THEN
   the Markdown file is requested, once unless it fails (Req 6): (a) the pane on `/` has stored
   messages to show; (b) the visitor types the first character in the
   pane (008 Req 9); (c) the panel opens.

3. WHEN a message has to be shown and the Markdown file is not ready
   THEN its text shows at once as plain text with line breaks kept, and
   is replaced by the formatted version when the file is ready. The
   welcome message has no Markdown, so it is plain text always and looks
   the same as today.

4. WHEN plain text is replaced by formatted text THEN the pane's log and
   the panel's list are again scrolled to the bottom, the pane keeps its
   360px box (008 Req 3), and nothing outside the pane moves.

5. WHEN stored messages are formatted, in the pane or in the panel, THEN
   a screen reader is not told about them as new content: the live region
   stays off until the update after the file is ready or has failed.
   WHEN the visitor sends before that THEN the live region turns on with
   the send, so the answer is always announced; hearing a restored row
   twice is accepted, missing an answer is not.

6. WHEN the Markdown file cannot be loaded (offline, or a tab left open
   across a deploy) THEN messages stay readable as plain text, sending
   and streaming keep working, nothing throws, and the next message or
   panel opening tries again.

7. WHEN a message is formatted, the visitor's or the assistant's, THEN
   the result is the same as today in both views: same elements, classes, links and GFM support, still
   through `react-markdown` and `remark-gfm` only (001 Req 24).

### CSS motion

8. WHEN the panel opens or closes THEN it fades, moves 16px and scales
   from or to 0.98, as today, in CSS and within 300 ms. The spring's
   slight overshoot is not reproduced.

9. WHEN the panel closes THEN focus returns to the pill at once (008
   Req 10), the panel takes no clicks or focus while it fades, and it is
   removed from the page afterwards even if the animation never runs or
   is interrupted. Opening it again during the fade works.

10. WHEN `prefers-reduced-motion: reduce` is set THEN the panel appears
    and disappears without moving or scaling, and the success message
    without scaling.

11. WHEN the contact form is sent successfully THEN the form is replaced
    by the success message, which fades in. The form no longer fades in
    on page load or fades out before the message.

12. WHEN JavaScript is off or has not run yet THEN the contact form is
    visible. (Today the exported HTML has `opacity:0` on the form, so
    without JavaScript it is an empty space. Confirmed in a browser
    2026-12-29.)

13. WHEN this ships THEN `framer-motion` is imported nowhere in `src/`
    and is removed from `package.json` and `pnpm-lock.yaml`.

## Non-goals

- Loading the panel, the pill or the whole chat on demand (option B).
- Any change to sending, fallback, probes, history, analytics or copy.
- The chat pill covering the footer icons on `/projects`: separate fix.
- Unused images, WebP cache time, the chat gateway switch (011).

## Interface contract

- **Env vars, endpoints:** none added or changed.
- **Dependencies:** removes `framer-motion`; adds none.
- **Files expected to change:** `src/components/LlmChat.tsx`,
  `src/components/ContactForm.tsx`, `src/components/chat/ChatPane.tsx`,
  `src/components/chat/parts.tsx`, `src/app/globals.css`,
  `package.json`, `pnpm-lock.yaml`; new files for the Markdown renderer
  and its loader under `src/components/chat/`.
- **Artifacts:** `out/` gains at least one JavaScript file that no HTML
  file references.

## Amendments

- **008 Req 11:** Markdown is unchanged once loaded; before that the
  text shows plain (Req 3).
- **008 Req 19:** "existing open and close animation stays as today"
  becomes Req 8 to 10 here.

## Verification

Local build of the branch and of `main` with the same dummy env values,
in a browser with every outside host blocked.

1. `pnpm run build`, `tsc --noEmit` and `eslint src` pass;
   `grep -rn framer-motion src package.json pnpm-lock.yaml` finds
   nothing, and the lockfile diff removes only `framer-motion` and
   packages nothing else needs (Req 13).
2. Empty storage, `/` and `/projects`: JavaScript requested before any
   interaction is at most 125 KB with the method above, and no requested
   file contains the Markdown renderer. `/projects` with stored history:
   the same until the panel opens (Req 1, 2).
3. Stored history with bold, a list, a link, inline and fenced code and
   a table: the resulting message HTML in the pane and in the panel is
   identical to `main`; one request for the file (Req 2, 7).
4. The same with the file delayed 2 s: plain text first, then formatted;
   log and list end at the bottom; `aria-live` is still `off` at the
   moment the rows change and `polite` after; a send during the wait
   turns it on (this last part needs step 6's OK);
   no layout shift outside the pane (Req 3, 4, 5).
5. The same with the file blocked: plain text stays, no page error;
   unblock, reopen the panel, formatted (Req 6).
6. Mocked chat reply on a local test host, a test message typed into the
   local pane and panel: streaming, stop, and formatting work; the file
   is requested on the first character; also with the file blocked
   (Req 2, 6, 7). **Needs Davit's OK**, because of the standing rule
   "never send text in the chat field". Nothing leaves the machine.
7. Panel on `/projects`: open, close with the button and with Escape,
   reopen during the fade, navigate to `/` while open; focus lands in
   the field, then on the pill; the panel leaves the page. Repeat with
   reduced motion and with CSS animations disabled (Req 8, 9, 10).
8. Contact form with a mocked 200 reply: success message shows
   with `role="status"`; with JavaScript off the form is visible (Req 11, 12).
9. The browser steps in the Verification sections of 004, 005, 006, 007
   and 012 that can run locally give the same results as on `main`.
10. After deploy: Lighthouse three times on `/` and `/projects`, medians
    no worse than the 2026-12-01 results.

## Open questions

None. Answered by Davit on 2026-12-30:

- Option C, with `framer-motion` removed from the project.
- The local test in Verification 6 may type a test message into the chat
  field against a mocked reply. Local copy only: the rule "never send
  text in the chat field" still holds for the live site.

## Implementation notes

Checked on 2026-12-30 on a local production build in headless Chromium
156, with every outside host blocked and the chat and contact endpoints
mocked. Nothing was sent anywhere.

- JavaScript per page (brotli 5), `/` and `/projects`: 199.5 KB before,
  121.4 KB after.
- Steps 1 to 9 pass. In step 9 the only red checks (005.16, 006.7) are
  also red on `main` and come from the test script, not the site.
- `globals.css` did not change: the fades are Tailwind utilities with
  `starting:`. They carry the important modifier because the unlayered
  `* { transition: ... }` rule in `globals.css` beats every utility.
- Browsers without `@starting-style` show the panel and the success
  message at once, without the opening fade.
- The offline card and typing dots stay in `chat/parts.tsx`; the Markdown
  code is in `chat/MarkdownText.tsx`, loaded by `chat/useMarkdown.tsx`.
- Not checked: Safari, Firefox, a real phone, a screen reader.
