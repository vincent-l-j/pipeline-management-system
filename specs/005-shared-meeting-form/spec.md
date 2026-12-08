# Feature Specification: One Meeting Form for Logging and Editing

**Feature Branch**: `005-shared-meeting-form`

**Created**: 2026-11-09

**Status**: Draft

**Input**: GitHub issue #190, "The meeting edit form has drifted from the create form". The
form that logs a meeting and the form that edits one are written separately and have drifted:
the edit form can't change a meeting's date, time or platform, says nothing when a save is
refused, has labels that name no field, doesn't save on Enter, and doesn't pin its actions on a
phone. Both forms should draw their shared fields from one place, so the next change to one
reaches the other. A meeting's pitch stays fixed once logged.

## User Scenarios & Testing _(mandatory)_

The users are Rozetta staff who log and edit meeting records: admins and assessors. Each story
below is a thin slice through both forms, built in order, and each leaves both forms working.

### User Story 1 - Save an edit from the keyboard, through the shared form (Priority: P1)

An editor opens a meeting, chooses Edit, changes the title and presses Enter. The change is
saved, as it is when logging a new meeting. The title field is the same field in both forms.

**Why this priority**: It is the thinnest change that puts both forms on one set of fields and
makes the edit form a real form. Every later story moves more fields onto that path.

**Independent Test**: Open a meeting, choose Edit, find the title field by its label, change
it, press Enter, and check the new title is saved and shown. Log a new meeting and check the
title field behaves as before.

**Acceptance Scenarios**:

1. **Given** a meeting being edited, **When** the editor looks for the title field by its
   label, **Then** they find it.
2. **Given** a changed title, **When** the editor presses Enter in the title field, **Then** the
   meeting is saved with the new title, the form closes, and the page shows the new title.
3. **Given** the form for logging a new meeting, **When** a user fills it in and saves,
   **Then** it behaves exactly as before this feature.

---

### User Story 2 - Every notes field is named and clears when emptied (Priority: P1)

An editor working through a meeting's notes (summary, key points, action items, follow-up date,
recording link) can reach each field by its label, including with a screen reader. Emptying an
optional field and saving clears it on the meeting.

**Why this priority**: Unnamed fields are an accessibility defect today, and these fields are
the bulk of what an editor changes.

**Independent Test**: In the edit form, find each notes field by its label. Empty the follow-up
date and recording link, save, and check both are gone from the meeting.

**Acceptance Scenarios**:

1. **Given** a meeting being edited, **When** the editor looks for Summary, Key Points, Action
   Items, Follow-up Date or Recording Link by label, **Then** each one is found.
2. **Given** a meeting with a follow-up date and a recording link, **When** the editor empties
   both and saves, **Then** the meeting has neither.
3. **Given** the form for logging a new meeting, **When** a user fills in the same fields,
   **Then** they look and behave as before.

---

### User Story 3 - Change a meeting's date, time and platform (Priority: P1)

An editor who logged a meeting with the wrong date, time or platform can correct it in the edit
form. Today they can't: the details card shows these values read-only. The edit form never
offers to change the meeting's pitch.

**Why this priority**: It is the one capability the edit form is missing outright, and the
reason a refactor becomes a feature.

**Independent Test**: Edit a meeting, change its date, time and platform, save, reload the
page, and check all three show the new values. Check the edit form offers no pitch picker and
the logging form still does.

**Acceptance Scenarios**:

1. **Given** a meeting being edited, **When** the form opens, **Then** Date, Time and Platform
   show the meeting's current values.
2. **Given** a changed date, time and platform, **When** the editor saves and reloads the page,
   **Then** the meeting shows the new date, time and platform.
3. **Given** a meeting with a time, **When** the editor empties the time and saves, **Then**
   the meeting has no time.
4. **Given** a meeting recorded with no platform, **When** the editor opens the edit form,
   **Then** Platform shows that none is chosen, rather than showing a platform the meeting
   doesn't have.
5. **Given** a meeting being edited, **When** the editor looks over the form, **Then** there is
   no way to change the meeting's pitch.
6. **Given** the form for logging a new meeting, **When** a user opens it, **Then** it still
   finds a pitch by typing and still starts on Microsoft Teams, with no blank platform.

---

### User Story 4 - A refused edit says why, and the actions stay within reach on a phone (Priority: P2)

An editor whose save is refused sees the reason straight away, on a phone too, and a screen
reader announces it. On a phone the Save and Cancel actions are pinned to the bottom of the
screen, as they are when logging a meeting.

**Why this priority**: Today a refused save looks like nothing happened. It matters most on a
phone, where the form is long, but the fields work without it.

**Independent Test**: At 360px wide, edit a meeting so the save is refused. Check the reason is
on screen without scrolling and is announced, and that Save is visible before any scrolling.

**Acceptance Scenarios**:

1. **Given** a save the server refuses, **When** the editor saves, **Then** the server's reason
   is shown in the form and announced to assistive technology, and the form stays open with the
   editor's changes.
2. **Given** a 360px-wide screen, **When** a save is refused, **Then** the reason is visible
   without the editor scrolling.
3. **Given** a screen narrower than the medium breakpoint, **When** the edit form opens,
   **Then** Save and Cancel are pinned to the bottom of the screen and visible before any
   scrolling.
4. **Given** a refused save, **When** the editor corrects it and saves again, **Then** the
   reason disappears.
5. **Given** the page is printed, **When** the edit form is open, **Then** the pinned actions
   don't print.

---

### User Story 5 - Both forms fit a phone and the logging form looks unchanged on desktop (Priority: P2)

On a 360px screen both forms are a single column, with no sideways scrolling. On a desktop the
logging form looks exactly as it did.

**Why this priority**: The earlier stories must not break the layout either form already has.
This story pins it.

**Independent Test**: At 360px, open both forms and check every field has a column to itself
and nothing scrolls sideways. At desktop width, compare the logging form with before.

**Acceptance Scenarios**:

1. **Given** a 360px-wide screen, **When** either form opens, **Then** every field takes the
   full width and the page doesn't scroll sideways.
2. **Given** a desktop-width screen, **When** the logging form opens, **Then** its fields sit in
   the same rows and order as before this feature.

---

### User Story 6 - Both meeting pages say so when they can't load (Priority: P3)

A user whose meeting page, or the logging form's list of pitches, fails to load (or takes too
long) is told so and can try again. Today the meeting page sends them back to the meetings list
without a word, and the logging form shows an empty pitch search.

**Why this priority**: The constitution requires a page this feature touches to design its
error state (A5). It is the last slice because the forms work without it.

**Independent Test**: Make the meeting load fail and check the page says it couldn't load the
meeting and offers to try again, and that trying again once the server answers shows the
meeting. Do the same for the logging form's pitch list.

**Acceptance Scenarios**:

1. **Given** the meeting can't be loaded, or hasn't loaded within 15 seconds, **When** a user
   opens the meeting page, **Then** it says it couldn't load the meeting and offers "Try
   again", which loads it once the server answers.
2. **Given** the meeting doesn't exist, **When** a user opens its page, **Then** it says the
   meeting wasn't found and links back to the meetings list.
3. **Given** the pitch list can't be loaded, or hasn't loaded within 15 seconds, **When** a
   user opens the logging form, **Then** the pitch field says the pitches couldn't be loaded
   and offers "Try again".
4. **Given** a save that hasn't been answered within 15 seconds, **When** the editor is
   waiting, **Then** the save is refused with a reason, as in User Story 4.

---

### Edge Cases

- Cancelling an edit discards every change, including date, time and platform, and clears any
  refusal reason shown.
- A meeting's stored time includes seconds. The edit form shows it to the minute and doesn't
  change it unless the editor does.
- Pressing Enter in a multi-line notes field adds a line rather than saving.
- An editor who saves twice quickly sends one save at a time: Save is disabled while saving.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The logging form and the edit form MUST draw every field they share (title,
  date, time, platform, summary, key points, action items, follow-up date, recording link) from
  one definition. Neither form may define those fields itself.
- **FR-002**: The logging form MUST let the user choose the meeting's pitch, as today. The edit
  form MUST NOT offer a way to change it.
- **FR-003**: The edit form MUST let an editor change a meeting's date, time and platform, and
  a saved change MUST persist.
- **FR-004**: Every field in the edit form MUST be named by its visible label for assistive
  technology.
- **FR-005**: Pressing Enter in a single-line field of the edit form MUST save, as it does in
  the logging form.
- **FR-006**: Emptying an optional field (time, summary, key points, action items, follow-up
  date, recording link) and saving MUST clear it on the meeting.
- **FR-007**: A meeting with no platform MUST show no platform chosen in the edit form.
- **FR-008**: When a save is refused, the edit form MUST show the reason, announce it to
  assistive technology, keep it visible without scrolling at 360px, and keep the editor's
  changes.
- **FR-009**: Below the medium breakpoint, the edit form's Save and Cancel actions MUST be
  pinned to the bottom of the screen, and they MUST NOT print.
- **FR-010**: At 360px both forms MUST be a single column with no sideways scrolling. At and
  above the medium breakpoint the logging form MUST look as it does today.
- **FR-011**: The meeting page's load, the logging form's pitch list and the edit form's save
  MUST give up after 15 seconds. A failed or abandoned load MUST say what couldn't be loaded
  and offer to try again. A meeting that doesn't exist MUST say so and link back to the
  meetings list.

### Key Entities

- **Meeting**: unchanged. Its title, date, time, platform, notes, follow-up date and recording
  link are editable, as the server already allows. Its pitch is fixed once logged.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: An editor can correct a meeting's date, time or platform in one edit, with no
  need to delete the meeting and log it again.
- **SC-002**: Every field in the edit form, 9 of 9, is reachable by its label with a screen
  reader. Today none are.
- **SC-003**: 100% of refused edits show their reason to the editor. Today none do.
- **SC-004**: A change to any shared field is made in one place and reaches both forms.

## Assumptions

- No server change is needed: the server already accepts a new date, time and platform for a
  meeting, and has no way to change its pitch.
- Who may edit a meeting is unchanged: the server allows admins and assessors. Whether the Edit
  button should be hidden from viewers is out of scope.
- The pitch forms' shared-fields component is the model to follow, and is unchanged.
