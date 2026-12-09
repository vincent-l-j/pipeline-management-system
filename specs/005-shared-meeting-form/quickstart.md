# Quickstart: validate One Meeting Form for Logging and Editing

Prerequisites and the browser setup are in `docs/agents/local-testing.md`. The commands are
the root `package.json` scripts.

## Suites

Run `cd frontend && npm test` and `npm run test:browser`, then, from the root, `npm run
lint`, `npm run typecheck` and `npm run format:check`.

## On the running stack

Drive with the `drive-app` skill, signed in as an admin or assessor.

1. **360px.** Open a meeting and choose Edit Meeting.
   - Every field is found by its label.
   - Date, Time and Platform each take the full width.
   - Save and Cancel are pinned at the bottom before any scrolling (US1-1, US2-1, US4-3, US5-1).
2. Change the title and press Enter in it. The meeting saves, the form closes, and the header
   shows the new title (US1-2).
3. Edit again. Change the date, time and platform, save, and reload. The details card shows
   all three new values (US3-2).
4. Edit again and empty Time, Follow-up Date and Recording Link, then save. The details card
   shows none of them (US2-2, US3-3).
5. On a meeting with no platform (`UPDATE meetings SET platform = NULL WHERE id = '<id>'` in the
   local database), open Edit. Platform shows "Select platform..." (US3-4).
6. Edit, then make the save fail: route `PATCH /api/meetings/*` to a 422 with Playwright's
   `page.route`.
   - The reason shows above the fields, on screen without scrolling.
   - The form stays open with the changes (US4-1, US4-2).
   - Saving again once the route is let through clears it (US4-4).
7. Route `GET /api/meetings/<id>` to fail and reload. The page says it couldn't load the
   meeting and offers "Try again", which recovers once the route is let through (US6-1). Open
   `/meetings/<random uuid>`: "Meeting not found." with a link back (US6-2).
8. Open `/meetings/new` with `GET /api/pitches` routed to fail. The pitch field says the
   pitches couldn't be loaded, with "Try again" (US6-3).
9. **Desktop (1280px).** Open `/meetings/new` and compare with `main`. Same rows, same order,
   same look (US5-2). Log a meeting end to end, finding its pitch by typing (US1-3, US3-6).
