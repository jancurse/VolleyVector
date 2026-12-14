# 006 · Security header

Branch: `006-security-header` · Status: planned

## Goal

Send a Content-Security-Policy header, so a malicious script that gets into the page has no easy way to send data out.
The likeliest way in is a compromised npm package in the build.

It protects the Gemini key a coach pastes for **Draft with AI** ([task 004](004-app-integration.md)), and every user's sign-in session, which the Supabase client keeps in `localStorage`.
So it serves the whole app and can be cut from `main` and merged there, apart from the rest of this project.

## Scope

### The policy

- A Content-Security-Policy on every page of the app.
- **Connections** only to the app itself, the Supabase project, and Google's Gemini API. Cut from `main` before task 004 lands, the Gemini host is added with task 004.
- **Scripts** only from the app and YouTube's player.
- **Frames** only from YouTube, **fonts and styles** only from the app and Google Fonts, and **images** only from the app.
- No other site may frame the app or receive its forms.

### To look into

Two features conflict with such a policy:

- **The dashboard's PDF export.** It relies on an inline script, which the policy forbids.
- **Images from other sites in notes.** The policy forbids them, because an image address can carry data out.

### Checks

- Every flow of the app works under the policy, with no violation reported: sign-in, a board and its share link, a note, the tracker with a YouTube video and with a local file, **Draft with AI**, the dashboard and report with their HTML and PDF exports, the print views, and JSON export and import.
- The policy cannot fall out of step with the page it protects without a test failing.
- A mistake in the policy on the live site must not lock users out of a feature.

### Out of scope

- A script that sends the page to another address with data attached. A header cannot stop that.
- Browser extensions, and keys held on a server.

## Inputs

- `public/_headers`, where the site's headers live, and `index.html`.
- `src/stats/usePlayer.ts`, the one script loaded from another site, and `src/stats/draftModel.ts` for the Gemini host.
- `src/stats/StatsPage.tsx` for the PDF export, and `src/ui/Markdown.tsx` for images in notes.

## Spending

- $0. The check of **Draft with AI** stops at the request leaving the browser, with no key.

## Done when

- The header is enforced on the live site and every flow in the checks works there.
- Results says what was decided for the PDF export and for images from other sites, and why.
- The user guide tells users of any change they can see.
- `docs/architecture.md` names the header under deployment.

## Results

The session fills this in at the end: what was built, what worked, what didn't, and follow-ups.
Add anything that matters beyond this task to ../log.md.
