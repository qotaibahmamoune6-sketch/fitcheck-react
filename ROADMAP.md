# FitCheck — Roadmap

## Project
Fashion social network built with React and Vite.

This folder (`fitcheck-react/`) is a new React version. The original FitCheck app (vanilla HTML/CSS/JS, phases 1-35, Supabase accounts, live at https://fitcheck-ply0.netlify.app) is in `../fitcheck/` and is unchanged.

## Technology
- React 19
- Vite 8
- JavaScript
- CSS
- Lucide React (icons)

## Phase 1 — Repository foundation

Status: ✅ Done (2026-12-21) — built, linted and tested in a browser. Not deployed.

Files:
- index.html
- src/main.jsx
- src/App.jsx
- src/index.css
- src/looks.js (fictional outfit illustrations)
- public/favicon.svg
- ROADMAP.md

Included:
- Initial application structure
- Purple and lavender visual identity
- Responsive navigation: sidebar on desktop, bottom bar up to 650 px
- Demo outfit cards
- Basic like and save interactions
- One reaction per outfit (🔥 💯 🧊 💀), tap again to remove it
- Placeholder screens (Home, Shoot, Collections, Profile)

Changes to the supplied starter code, and why:
- **No public like counts, no "TRENDING / POPULAR / NEW LOOK" labels.** The project rule is no popularity ranking of people. The like button is a toggle without a number. The image label now shows the story format (Mstory / Dstory).
- **Unsplash photos replaced by illustrated outfits** (`src/looks.js`, reused from the original app). The prototype uses fictional data only, so no photos of real people. No image is loaded from another site any more.
- **Accessibility fixes** (WCAG AA):
  - Contrast: muted greys and purple text darkened; banner and card gradients darkened so the white text stays readable.
  - Targets and text: every button is at least 44 px, and no text is smaller than 11 px.
  - Labels and states: labels on icon-only buttons (notifications, save, like, reactions), and `aria-pressed` on toggles.
  - Navigation and messages: `aria-current` on the active tab, and the toast is a polite live region.
- **Layout fix found during testing.** At 768 px, the sidebar plus two columns made the cards too narrow: the 💀 button was clipped and the story label overlapped the save button. The grid now uses one column between 651 and 900 px.

Verification (real results):
- `npm install`, `npm install lucide-react`: OK, 0 vulnerabilities.
- `npm run build`: OK (JS 235.6 kB, gzip 74.4 kB).
- `npm run lint` (oxlint): 0 warnings.
- Browser test (Playwright + axe-core), at 7 widths: 320, 390, 700, 768, 901, 1050 and 1280 px.

| Pass | Result | Notes |
|---|---|---|
| 1st | 42/43 | The single failure was a test error: it read "12:00" in the story labels as a counter. |
| 2nd | 43/43 | |
| 3rd | 71/71 | After the 768 px layout fix, with 3 extra widths. |

What the browser test checks:
- no console error, and no request to another site (fonts aside);
- images displayed, no horizontal scroll, buttons ≥ 44 px, text ≥ 11 px;
- navigation visible, and the page bottom not hidden by the bottom bar;
- axe 0 violations;
- like, save and remove, one reaction per outfit, navigation to every screen;
- keyboard: 29 stops, each with a visible focus.

Known limitations:
- No authentication or database. Everything is lost on reload.
- No real publication or story expiration. The Mstory / Dstory labels are static demo text.
- No persistent collections. Collections only shows a count.
- No real user accounts or social feed.
- The like button sits on every card. In the original app, Like / Skip lives in Discover only (decision D19, still to confirm).
- Not deployed. The live site is still the original app.

## Phase 2 — Design from the presentation board

Status: ✅ Done (2026-12-21) — built, linted and tested in a browser. Not deployed.

Source: the FitCheck design board (brand + 6 screens), approved by the owner with the Followers / Following counts kept.

Files:
- src/App.jsx (rewritten: 6 screens + Home)
- src/index.css (rewritten: design tokens from the board)
- src/data.js (new: fictional looks, stories, profile)
- src/Logo.jsx (new: F + hanger logo)

Included:
- Design system: Syne (headings) + Manrope (interface), palette #A66BFF / #C9A8FF / #FAF9FF / #17151F / #E9DFFF, purple text #6B35D9 for contrast.
- Layout: one phone-width column (max 480 px), centered on large screens, floating bottom bar (Home, Discover, + Publish, Collections, Profile). The desktop sidebar is gone.
- **Welcome**: logo, wordmark, slogans, Get Started / Sign In. Sign In says honestly that accounts are not connected in this version.
- **Discover**: stories row, one large look card (occasion, Mstory/Dstory + time left, author, audience), swipe right = Like, left = Skip (90 px threshold), visible Skip / Like buttons, Save and React on the card, an empty state at the end of the pile.
- **Home**: the Squad's looks, one under the other.
- **Publish**: pick a look, occasion (School / Beach / Party / Other), Mstory / Dstory, Squad / Public. Squad is the default: nothing becomes public without an explicit choice. Mstory is closed after noon (local time; `?heure=14` simulates it).
- **Collections**: Saved Looks banner + School / Beach / Party / Saved Looks albums, each one opens.
- **Profile**: photo, pseudo, bio, Looks / Followers / Following, Outfits and Collections tabs. A published look appears here and in its album.
- **Reactions**: a bottom sheet (native `<dialog>`: focus kept inside, Escape closes). One reaction per look; choosing it again removes it. Choice between "Show my name" and "React anonymously".

Verification (real results):
- `npm run build`: OK (JS 250.8 kB, gzip 78.3 kB). `npm run lint`: 0 warnings.
- Browser test `react2.cjs` (Playwright + axe-core) at 320, 390, 768 and 1280 px, on every screen and the sheet: no horizontal scroll, targets ≥ 44 px, text ≥ 11 px, images displayed, axe 0 violations, nothing hidden under the bottom bar, no request to another site (fonts aside). Plus the full journey: like, skip, mouse swipes both ways (and a short swipe that does nothing), save, one reaction, anonymous send, remove, Escape, end of pile, collections, publishing (Squad default, explicit Public), Mstory closed at 14:00, keyboard.

| Pass | Result | Notes |
|---|---|---|
| 1st | stopped | At 320 px the stories row pushed the page sideways; axe asked for the scrollable stories row to be focusable; the React button on the card did not open the sheet (the swipe captured the click). |
| 2nd | 216/216 | After the three fixes. |

Known limitations:
- **Followers / Following are fictional fixed numbers.** Kept at the owner's request. They go against the "no popularity ranking" rule and decision D20; to be reviewed before any real launch, since the audience can include minors.
- **"React anonymously" only hides the name from the author on screen.** In a real service the server would still know who reacted (needed for moderation and abuse reports). That must be said to users.
- Photos are illustrations; no camera or upload (photo storage, phase 36 of the original app, is not authorized yet).
- Everything is in memory: lost on reload. No accounts, no expiry, no server.
- Not deployed. The live site is still the original app.

## Phase 3 — Purple presentation board (chosen design)

Status: ✅ Done (2026-12-21) — built, linted and tested in a browser. Not deployed. Replaces the phase 2 look.

Source: the purple FitCheck board picked by the owner ("the app must be identical to the board"), starting with sign-in and home.

Included:
- Logo: a hanger whose hook and bars draw an F; italic "FitCheck" wordmark; font Plus Jakarta Sans.
- Dark screens: Welcome, Sign In, Home, Discover, Reactions. Light screens: Publish, Mes Looks, Profile. Bottom bar with labels: Home, Discover, Shoot, Collections, Profile.
- **Welcome**: large hero image, logo, "Your Style. Your Community.", Get Started →, Sign In.
- **Sign In** (new, not on the board): e-mail + "Send me a link", or a password. It says plainly that accounts are not connected in this version and that nothing was sent; "Continue in demo" goes to Home.
- **Home (Accueil)**: FitCheck title, + (publish), stories row with "Your Story", posts with author, time left, audience, Mstory/Dstory tag, the photo opens full screen, a row of 4 reactions (one per look, tap again removes).
- **Discover**: search by pseudo, bell, For You / School / Beach / Party filters, card with time left, counter (1/5), author + occasion, + (save), Pass ✕ / Like ♥ / ⚡ (opens the reactions), swipe left/right.
- **Publish**: big photo with pencil, Occasion, Format (Mstory/Dstory), Audience (Squad by default / Public), Publish ➤.
- **Mes Looks**: + button, My Collections / Saved, albums School, Beach, Party, Tenues à refaire, with "…" button.
- **Profile**: photo, pseudo, bio, Looks / Followers / Following, Edit Profile (edits the bio), Looks / Collections / Stories tabs.
- **Reactions**: the look full screen, vertical 🔥 💯 🧊 💀 bar, "React with your identity?" switch; the last choice is kept.

Differences from the board, and why:
- **Photos of real people → illustrations.** The prototype uses fictional data only. The layout is ready for real photos once photo storage is authorized.
- **No verified badge (✓) next to pseudos.** FitCheck does not verify identities; the badge would claim something false and create a status ranking. Awaiting a decision.
- **No phone status bar** (9:41, battery): the real phone draws it.
- **Bell, "…" album options, Settings**: buttons are there as on the board, but they only say "not built yet". What they should do is not in the plan; awaiting a decision.
- **⚡ button**: its meaning is not in the plan; here it opens the reactions.
- **Followers 12.5K**: fictional number, kept at the owner's request (see phase 2 limitation).

Verification (real results):
- `npm run build`: OK. `npm run lint`: 0 warnings.
- Browser test `react3.cjs` at 320, 390, 768 and 1280 px on all 8 screens: no horizontal scroll, targets ≥ 44 px, text ≥ 11 px, images shown, axe 0 violations, nothing under the bottom bar, no console error, no request to another site (fonts aside). Plus the journeys: sign-in (required e-mail, password switch, honest message), home reactions and save, full-screen reactions with and without name, Escape, Discover like/pass/swipes/filter/search, Mes Looks, publishing (Squad default, Public by explicit choice, Mstory closed at 14:00), Edit Profile, keyboard.

| Pass | Result | Notes |
|---|---|---|
| 1st | stopped | Test error: "Fire" matched 6 buttons (home + full screen). |
| 2nd | 243/243 | Selector limited to the full-screen view. |

## Phase 4 — Real accounts (Supabase)

Status: ✅ Done (2026-12-21) — built, linted, tested in a browser against the real server. Not deployed.

Same Supabase project as the original app (`fitcheck`, EU region, decisions D21–D23). Nothing changed on the server.

Files:
- src/cloud.js (new): session, sign-in link, password, sign-out, profile, stories, publishing. Direct HTTP, no library.
- src/Auth.jsx (new): Create your account, Sign In, Check your e-mail.
- src/App.jsx: three modes. Guest (Welcome and account screens only, no member content), Demo (fictional data, "Demo" badge), Signed in (server data only).

Included:
- **Create your account** (Get Started): e-mail, pseudo (checked on the server), month and year of birth, FitCheck rules to accept. Under 15: refused, nothing sent, nothing kept (D22). Only the age band is stored.
- **Sign In**: e-mail link by default, "I have a password" (D23). An unknown address gets the same answer as a known one.
- **Check your e-mail**: resend after 60 s. Back from the link: signed in, address cleaned; expired link: clear message.
- **Session**: kept on the device, renewed automatically; if the server refuses it, back to Sign In with a message.
- **Home / Discover** when signed in: the stories the server allows (Squad, Public, expiry decided by the server).
- **Publish** when signed in: saved on the server (format, audience, occasion, description); Mstory refused near noon and limit of 10 per 24 h, with clear messages.
- **Profile** when signed in: real pseudo, bio saved on the server, gear → My account (e-mail, age band, optional password, sign out). The "react with your identity" choice is saved on the server.
- **Explore the demo** link on Welcome (fictional data, nothing sent).

Differences and limits:
- **Photos are not sent** (photo storage not authorized): signed-in stories show "Photo not shared yet".
- **Followers / Following are hidden when signed in.** There is no follow feature on the server; showing numbers would be false. The demo still shows the fictional ones.
- **Occasions**: the server keeps the original list. School = École, Beach = Plage, Party = Soirée, Other = Week-end (Sport is shown as Other).
- Reactions, likes and saved looks are not stored on the server yet (lost on reload), as in the original app.
- "Tenues à refaire" album is empty when signed in (no server album yet).
- **E-mail links**: the Supabase "Site URL / Redirect URLs" must include the address where this app will be served, and the built-in mail service is limited. Real reception of an e-mail was not tested.

Verification (real results):
- `npm run build`: OK. `npm run lint`: 0 warnings.
- `react4.cjs` against the real server with the test accounts (test.cyd 18+, test.bao 15-17): 45/45 on the 2nd run. It checks sign-up checks (empty form, under 15 with no request sent, pseudo already taken), wrong password, neutral answer for an unknown address, password sign-in, no fictional data when signed in, publishing Public and Squad, test.bao sees the Public story but not the Squad one, bio saved and read back after reload, My account, sign-out (session erased, stays signed out after reload), refused token, expired link, demo.
- 1st run: 44/45. The expired-link check failed because the test only changed the `#` of the address (no reload); with a real load it passes.
- Test data removed afterwards (the 2 test stories of each run, test.cyd bio reset).
- `react3.cjs` (demo, 4 widths, all screens + sign-up/sign-in screens): 264/264, after 3 fixes (Demo badge outside the main region, test that measured the checkbox without its 48 px label, Publish → Back now goes Home). Also fixed: the birth year field went past the card edge (seen on a screenshot; a check now covers it).

## Phase 5 — Figma board (green)

Source: Figma file `WVFoDwI8NJvF9sDLaHdVjD`, node `2:2` ("FitCheck — Mobile concept board"), sent by the user on 2026-12-21 to be copied. It replaces the purple board: palette #F7F8F2 / #192B23 / mint #C6EFDA / deep green #335D46, Inter, French labels.

Copied from the board: Publier, Fil (Home), Mes Looks, the bottom navigation (Fil, Découvrir, Publier, Looks, Profil), the hanger-and-check logo on a mint tile, and the 7 photos (compressed to JPEG in `src/assets/figma`, 688 KB).

Not on the board, moved onto the green palette without other changes: Welcome, sign-in and sign-up, Découvrir, Profil, full-screen reactions. Their texts are still in English, apart from the reaction screen.

Differences from the board, and why:
- No phone status bar or frame: they belong to the device.
- Targets are 44 px (the bell button is 42×39 on the board) and text is at least 11 px (the board uses 10–10.5 px in the nav and the time pill).
- Publier keeps an optional description field. It is the photo's alt text, read by screen readers. The occasion must be chosen before publishing.
- Mes Looks shows School, Beach and Tenues à refaire as on the board. Party and Enregistrés (saved looks) follow below, because otherwise those looks would have no place.
- "+ Nouvelle collection" and the bell only say "pas encore disponible". Creating collections is a new function and needs a decision.
- The demo badge sits above the title, in the space the board gives the status bar.
- Mstory is greyed out in the afternoon. The text "Visible pendant 24 h" for Dstory matches the server (24 h).

Photos: they show realistic people. Where they come from (AI-generated or real people, and the rights to use them) is **not known**. They appear only in demo mode. Before any public deployment, confirm that they are generated or licensed with consent. Signed-in mode still shows "Photo pas encore partagée", because photo storage is not authorized.

Verified results (2026-12-21, local build):
- `react5.cjs` (demo, 320 / 390 / 768 / 1280 px): 272 PASS, 0 FAIL. Covers axe, 44 px targets, 11 px text, no horizontal scroll, nothing hidden under the nav, Fil (stories, one look at a time, Passer / J'aime / swipe, one reaction per look, save), Publier (occasion required, Squad by default, Mstory closed at 14 h) and Mes Looks.
- Live accounts test (`react6.cjs`, Supabase): 45 PASS, 0 FAIL. Test data deleted afterwards (2 stories, bio reset).
- Not verified at the time: the deployed site, real e-mail reception.

## Publication on GitHub Pages (2026-12-21)

- Repository: `qotaibahmamoune6-sketch/fitcheck-react` (private). The `.github/workflows/pages.yml` workflow builds and publishes on every push to `main`.
- Address: https://qotaibahmamoune6-sketch.github.io/fitcheck-react/ (public, even though the repository is private). `vite.config.js` reads `VITE_BASE` for the `/fitcheck-react/` sub-path.
- Home-screen app: `manifest.webmanifest`, icons 192/512/maskable, `apple-touch-icon`, phone meta tags.
- Checked online: the page, the photos, the manifest and its icons load without errors. Demo mode checked; signed-in mode not checked there yet.
- To do on the user's side: add this address to Supabase (Authentication > URL Configuration > Redirect URLs) so that e-mail links come back to it.

## Phase 6 — Everything in French, collections (phases 24-25 of the plan)

Decisions taken alone (the user gave free rein, 2026-12-21):
- All screens are in French: welcome, sign-in, sign-up, e-mail check, Découvrir, Profil, Mon compte, error messages, toasts, reaction names (Feu, Parfait, Frais, Iconique) and photo descriptions. Only the album names shown on the Figma board (School, Beach) stay as they are.
- Welcome slogan: "Share • Ask • Style", taken from the Figma board.
- **Search by pseudo removed from Découvrir.** Phase 27 of the validated plan rules out searching for people (privacy, minors). Filtering by occasion stays.
- **Collections (phases 24-25, already validated in the plan):** "+ Nouvelle collection" creates a private collection (1 to 30 characters, no duplicate, case ignored, error tied to the field). An open collection can be renamed. The bookmark on Fil and Découvrir now opens a sheet: "Enregistrés", a check box for each collection, and a new collection created there is checked straight away. No collection deletion yet (phase 44).
- Collections and saved looks stayed in the browser (lost on reload). Since phases 37-39 they are on the server when signed in.

Verified results (2026-12-21, local):
- `react7.cjs` (demo, 4 widths, axe included, plus the collection sheet and an open collection): 289 PASS, 0 FAIL.
- Live accounts test in French (`react8.cjs`): 45 PASS, 0 FAIL. Test data deleted (4 stories over 2 runs, bio reset).

- **Reactions: name hidden by default (phase 23 of the plan).** The switch "Réagir avec ton identité ?" now starts turned off, as on the server (`show_name_with_reactions` defaults to false). Before this, the demo started with it turned on. The last choice is still kept. Reaction counts for the author: not done, because reactions are not saved yet (phase 38).
- **Unexpected error (phase 28):** a French screen, "Oups, quelque chose a planté", with a "Recharger la page" button instead of a blank page. Nothing is sent. Not tested by forcing a real error.
- After these two changes: `react7.cjs` 290 PASS, 0 FAIL.

- **Other people's profiles (phase 26 of the plan):** on Fil, touching the author of a look opens their profile: avatar, @pseudo, the looks you are allowed to see right now (each opens full screen). No counters, no follow button. "Retour" brings you back to the same look. `react7.cjs`: 297 PASS, 0 FAIL.
- Collection sheet: the privacy note appeared twice; one copy removed.

## Phases 37-39 — Choices kept on the server (2026-12-21)

**Phase 36 (photo storage) is set aside, on the user's decision (2026-12-21):** no real photos are sent. The demo keeps its current images; signed-in stories keep the "Photo pas encore partagée" placeholder.

Done, signed in only (the demo still keeps everything in the tab):
- **37, J'aime / Passer:** one decision per look and per person (`swipes`, key viewer + story). A new choice replaces the old one. Looks already decided on an earlier visit are left out of Fil; "Revoir les looks" shows them again. Only the person who swiped can read it: the author never sees who passed.
- **38, reactions:** one per person and per story (`reactions`). The server copies the "Réagir avec ton identité ?" setting itself, and changing the setting applies to reactions already sent. Limit: 60 reactions sent or changed per hour (removing one is not counted). The author reads them only through `reactions_on_my_story`: the kind of each reaction, and a pseudo only when that person chose to show it. **This also closes phase 23:** in Profil → Stories, touching one of your stories opens "Réactions sur ta …" (count per reaction, names that were chosen). No ranking, no total across people.
- **39, Enregistrés and collections:** `saved_looks`, `collections` (1-30 characters, unique per person regardless of case, 50 maximum) and `collection_items`. Readable and changeable by their owner only.

Rules (migrations in `supabase/migrations/`):
- You can like, react, save or file a look only if the stories rules let you see it (audience, Squad, expiry, moderation). You cannot like or react to your own looks.
- Once a story expires, it disappears from Enregistrés and collections at once. The rows stay in the database until the story is deleted (purge not done yet).
- The screen changes immediately; if the server refuses or the connection is down, it goes back and says so.
- A first version of the tables linked them to `profiles`; the API then refused the stories list (several possible links between stories and profiles), and Fil showed "Les looks n'ont pas pu être chargés" for signed-in people for a few minutes, on GitHub Pages and on the old Netlify app. Fixed on the server by linking the new tables to the account (`auth.users`) instead; the React app also names the link explicitly.

Limits:
- Deleting a collection is not offered (phase 44 decision still open).
- Who passed or liked is private, but these rows are kept as long as the story exists; the database backups keep copies for their own duration.
- The reaction limit and the 50-collection limit are guesses for the pilot, not measured.

Tests (live, test accounts, fictional data, cleaned up afterwards):
- `react9.cjs`: 37 PASS, 0 FAIL. Like, reaction, save and a new collection from the sheet; everything is back after a reload; the liked look does not come back in Fil; renaming (duplicate refused, also by the server); access refused for a Squad story you cannot see, for someone else's collection, for your own story, for visitors; the author sees 1 🔥 without a name, then the name once chosen, then anonymous again; reaction removed; Passer replaces J'aime; offline: the change is undone and explained.
- `react8.cjs` (accounts, publishing): 45 PASS, 0 FAIL. `react7.cjs` (demo, 4 widths, axe): 297 PASS, 0 FAIL.
- Not checked with axe: the new "Réactions sur ta …" sheet (same components as the collections sheet).

## Phase 40 — Access rules review (2026-12-21)

Every table was checked against the rules; the summary is in `docs/ACCESS.md` (in French).

Fixed on the server:
- **No member directory.** Any signed-in account could list every pseudo and bio. A profile is now readable only by its owner, by people who can see one of that person's stories, and by the owner of a Squad that person is in.
- **The author's time zone is hidden** (it was readable by anyone seeing the story: a rough location). The stories API now returns only the columns the app shows.
- **Squad stories are shared only within the same age band (proposal D24).** Adding someone from the other band is accepted, so nobody can probe someone's age, but their Squad stories stay unshared. The app explains this to everyone.
- Squad: 50 members at most; index for the "am I in their Squad?" check.

Added in the app: **managing the Squad** (it was impossible before, so Squad stories were visible to their author only). "Ajouter à ma Squad" / "Retirer de ma Squad" on someone's profile (opened from one of their looks); the list with "Retirer" in Profil → Réglages → Mon compte. Still no search by name (original choice). The account panel text now says what is stored on the server.

Decision taken without the user (carte blanche, 2026-12-21), to confirm: **D24, Squad stories not shared between 15-17 and 18+.**

Tests: `react10.cjs` (access matrix + Squad screens + axe): 41 PASS, 0 FAIL. Regression: `react7` 297, `react8` 45, `react9` 37, all PASS. Test data deleted afterwards.

Limits: see `docs/ACCESS.md` → "Limites" (no blocking yet, public stories visible across ages, declared age, `pseudo_available`, team access, leaked-password protection off).

## Phase 41 — Reporting (2026-12-21/22)

- **Where:** a flag button on each look in Fil and in the full-screen view (reachable from Discover), and "Signaler ce profil" on someone's profile.
- **Sheet:** a required reason (sexual content, harassment, hate, violence, someone in danger, spam, fake account, other), optional details (300 characters, with a warning not to write personal information), and "@x ne saura pas qui a signalé".
- **Help numbers** (France): 112 for immediate danger, always shown. If "someone is in danger" is chosen, also 3114 (suicide prevention, 24/7, free), 3018 (online harassment) and 119 (child or teen in danger).
- **Honest message:** while this is a prototype, no moderation team is in place. The report is recorded, with **no guaranteed handling time**. In the demo: "rien n'est envoyé".
- A reported look is no longer shown to the person who reported it, even after a reload.

Server (`supabase/migrations/20261221220000_reports.sql`):
- table `reports`: reporter, story (optional), reported person, reason, details, status `open` / `handled` / `dismissed`, plus fields for the moderator's decision (phase 43).
- You can only report what you can see (a visible story by that same person, or a profile you can read), never yourself.
- One open report per person and per target; 20 reports per 24 h. The status and decision fields are set by the server only.
- The reporter can read back only the id, target, reason, status and date of their own reports. The reported person sees nothing. Nobody can delete a report through the API.
- The reported person is linked to the account (`auth.users`), not to `profiles`, so the stories list keeps a single stories ↔ profiles link (the trap from phase 37).

Not done, and why:
- **Nobody handles the reports yet**: that is phase 43 (moderation tools), and it needs **D4, who moderates during the pilot**. Until then they are only visible in the Supabase dashboard, by the team.
- No notification to the team when a report arrives.
- If the reported account is deleted, its reports go with it (to review in phase 44).

Tests: `react11.cjs`: 38 PASS, 0 FAIL. Covered:
- demo at 320 and 390 px, with no overflow, targets of at least 44 px and axe;
- the reason is required, the help numbers show, Escape closes the sheet;
- a report from the profile and one from the full-screen view;
- a real report recorded with its details trimmed (checked in the database), and the look hidden after a reload;
- the server refuses: a duplicate, reporting yourself, a Squad story you cannot see, a mismatched story and person, a status set by the client, an unknown reason, details that are too long, a visitor;
- the reported person reads nothing, and the reporter does not read back the details.

Regression, all PASS: `react7` 297, `react8` 45, `react9` 37, `react10` 41. `react10` first failed twice only because test.ana had reached the limit of 10 stories per 24 h, because of old test stories ("e2e …" from the original app's tests). They were deleted, and it passed again.

## Phase 42 — Blocking (2026-12-23)

- **Where:** "Bloquer @x" on someone's profile (opened from one of their looks), and a "Bloquer aussi @x" box in the report sheet.
- **Before blocking**, a sheet explains what happens: @x no longer sees your looks or reacts to them, you no longer see theirs, you leave each other's Squad, your reactions to each other are removed, and they are not told but may notice. It also gives 112 / 3018 and the advice to talk to a trusted adult.
- **Undo:** "Comptes bloqués" with "Débloquer" in Profil → Réglages (signed in and demo). Unblocking does not put anyone back in a Squad.

Server (`supabase/migrations/20261223090000_blocks.sql`, then a fix in `…091000_blocks_no_recursion.sql`):
- `blocks` table, readable only by the blocker; 200 blocks at most; you cannot block yourself or block on someone else's behalf.
- The stories rule gets its third condition (docs/DATA.md §4): **no block in either direction**. Everything that depends on seeing a story (reacting, liking, saving, filing, reporting a story) is therefore refused too.
- On block: removed from each other's Squad, and reactions between them deleted. A blocked person who tries to add the blocker to their Squad gets no error, but the add does nothing.
- The blocker can still read the blocked profile (to unblock or report it). The blocked person can no longer read the blocker's profile.
- The first version made Postgres refuse every block with "infinite recursion" (the profiles rule read `blocks`, whose rule reads `profiles`). Found by the test, fixed with a server function, before anything was published.

Limits:
- The blocked person can notice the block (looks gone), and can create another account: blocking is no protection against someone determined. Reporting and moderation (phase 43) remain necessary.
- Swipes (likes/passes) between the two are kept but no longer used. Stories they saved before the block disappear from their collections while the block lasts.

Tests: `react12.cjs`: 33 PASS, 0 FAIL. Covered:
- in the demo: the sheet and axe, the looks gone, the list, unblocking, and report plus block in one go;
- with real accounts: stories hidden both ways (Squad included), each other removed from the Squad, reactions removed;
- what the server refuses or hides: the blocked person cannot read the block, nor the blocker's profile, nor re-add them to a Squad, nor react; no saving a blocked person's look; no blocking yourself or on someone else's behalf;
- what stays possible: reporting the blocked profile;
- after a reload, Fil has nothing of the blocked person; the "Comptes bloqués" list passes axe; unblocking makes the looks visible again but does not bring the Squad back;
- offline: the failure is shown and the sheet stays open.

Regression, all PASS: `react7` 297, `react8` 45, `react9` 37, `react10` 41, `react11` 38. Test data deleted afterwards.

## Remaining phases

Follows the plan of the original app (its ROADMAP, phase tracking table). Done in React: 21-28, 33-35, 37-42.

Set aside: **36, photo storage** (user's decision).

Next: **43, moderation tools**. It needs **D4, who moderates during the pilot**: the tools can be built, but someone has to be given the moderator role.
