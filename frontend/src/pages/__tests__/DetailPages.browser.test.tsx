import { commands, page, userEvent } from "vitest/browser";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactElement } from "react";
import MeetingDetailPage from "../MeetingDetailPage";
import PitchDetailPage from "../PitchDetailPage";
import { createApiMocks } from "../../test/mocks/api";
import { unobscured } from "../../test/unobscured";

vi.mock("../../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  listAttachments: vi.fn().mockResolvedValue([]),
  uploadAttachment: vi.fn(),
  downloadAttachment: vi.fn(),
  deleteAttachment: vi.fn(),
}));

const apiMocks = createApiMocks();

// Admin, so the pitch header carries every action it can show, Delete included.
const mockUser = { id: "u1", display_name: "Alice Admin", role: "admin" };
vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, logout: vi.fn() }),
}));

// Short on purpose: the actions alone are wider than a phone, so an ordinary
// title already overflows and a long one would hide that.
const PITCH = {
  id: "p1",
  title: "Sep pitch",
  short_description: "Soil carbon measured from the air.",
  current_stage: "initial_screen",
  is_confidential: false,
  lead_id: "u1",
  organisation_id: null,
  contact_ids: [],
};

const MEETING = {
  id: "m1",
  title: "Discovery call",
  meeting_date: "2026-05-20",
  meeting_time: null,
  platform: "teams",
  summary: null,
  key_points: null,
  action_items: null,
  follow_up_date: null,
  recording_link: null,
  transcript_path: null,
  ai_import_status: null,
  pitch_id: "p1",
  created_at: "2026-05-20T00:00:00Z",
};

const RESPONSES: Record<string, unknown> = {
  "/pitches/p1": PITCH,
  "/users/directory": [{ id: "u1", display_name: "Alice Admin" }],
  "/meetings?pitch_id=p1": [],
  "/pitches/p1/assessments": [],
  "/pitches/p1/timeline": { events: [] },
  "/contacts": [],
  "/meetings/m1": MEETING,
  "/meetings/m1/attendees": [],
};

// See PitchCreatePage.browser.test.tsx: the page settles outside act().
beforeAll(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = false;
});

beforeEach(() => {
  apiMocks.get.mockImplementation((url: string) => {
    const data = RESPONSES[url];
    return data === undefined
      ? Promise.reject(new Error(`no fixture for ${url}`))
      : Promise.resolve({ data });
  });
});

afterEach(async () => {
  cleanup();
  // Media emulation and scroll outlive the test that set them.
  await commands.emulateMedia("screen");
  window.scrollTo(0, 0);
});

function viewportOverflow(): number {
  const root = document.documentElement;
  return root.scrollWidth - root.clientWidth;
}

const DETAIL_PAGES: [
  name: string,
  path: string,
  route: string,
  element: ReactElement,
  title: string,
  actions: string[],
][] = [
  [
    "Pitch detail",
    "/pitches/p1",
    "/pitches/:pitchId",
    <PitchDetailPage />,
    PITCH.title,
    ["Edit", "Log Meeting", "New Assessment", "Delete"],
  ],
  [
    "Meeting detail",
    "/meetings/m1",
    "/meetings/:meetingId",
    <MeetingDetailPage />,
    MEETING.title,
    ["Edit Meeting", "Back to Meetings"],
  ],
];

async function show(
  path: string,
  route: string,
  element: ReactElement,
  title: string,
) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={route} element={element} />
      </Routes>
    </MemoryRouter>,
  );
  await expect
    .element(page.getByRole("heading", { name: title, level: 1 }))
    .toBeVisible();
}

// The assessment detail page has the same header shape; its own browser test
// covers it.
describe("detail pages on a 360px screen", () => {
  it("runs at the width the mobile layout was designed for", () => {
    expect(window.innerWidth).toBe(360);
  });

  it.each(DETAIL_PAGES)(
    "%s does not overflow the viewport",
    async (_name, path, route, element, title) => {
      await show(path, route, element, title);

      expect(viewportOverflow()).toBeLessThanOrEqual(0);
    },
  );

  it.each(DETAIL_PAGES)(
    "%s keeps every header action on screen",
    async (_name, path, route, element, title, actions) => {
      await show(path, route, element, title);

      for (const name of actions) {
        const { left, right } = page
          .getByRole("main")
          .getByText(name, { exact: true })
          .element()
          .getBoundingClientRect();
        expect(left, name).toBeGreaterThanOrEqual(0);
        expect(right, name).toBeLessThanOrEqual(window.innerWidth);
      }
    },
  );
});

describe("the meeting edit form on a 360px screen", () => {
  // Wider than half the viewport is what a field cannot be while a second
  // column sits beside it, which is the squeeze the collapse exists to undo.
  it.each([
    "Meeting Title *",
    "Date *",
    "Time",
    "Platform",
    "Summary",
    "Key Points",
    "Action Items",
    "Follow-up Date",
    "Recording Link",
  ])("gives %s a column to itself", async (label) => {
    await show(
      "/meetings/m1",
      "/meetings/:meetingId",
      <MeetingDetailPage />,
      MEETING.title,
    );
    await userEvent.click(page.getByRole("button", { name: "Edit Meeting" }));

    expect(
      page.getByLabelText(label).element().getBoundingClientRect().width,
    ).toBeGreaterThan(window.innerWidth / 2);
  });

  it("does not scroll sideways with the form open", async () => {
    await editMeeting();

    expect(viewportOverflow()).toBeLessThanOrEqual(0);
  });

  it("shows the save action before the form has been scrolled at all", async () => {
    await editMeeting();
    // Without a form taller than the screen there is nothing to pin.
    expect(document.documentElement.scrollHeight).toBeGreaterThan(
      window.innerHeight,
    );

    const { top, bottom } = page
      .getByRole("button", { name: "Save Changes" })
      .element()
      .getBoundingClientRect();

    expect(window.scrollY).toBe(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  // Tapped from the foot of the form, the banner above the first field is
  // off-screen; the reason has to come to the user.
  it("shows why a save was refused without the form being scrolled back up", async () => {
    apiMocks.patch.mockRejectedValue({
      response: { status: 422, data: { detail: "Bad date" } },
    });
    await editMeeting();
    window.scrollTo(0, document.documentElement.scrollHeight);

    await commands.tap('button[type="submit"]');

    const alert = page.getByRole("alert");
    await expect.element(alert).toHaveTextContent("Bad date");
    expect(unobscured(alert.element())).toEqual({
      inViewport: true,
      onTop: true,
    });
  });

  it("does not print the save bar", async () => {
    await editMeeting();
    const bar = page.getByTestId("save-bar").element();

    await commands.emulateMedia("print");

    expect(bar.checkVisibility()).toBe(false);
  });
});

async function editMeeting() {
  await show(
    "/meetings/m1",
    "/meetings/:meetingId",
    <MeetingDetailPage />,
    MEETING.title,
  );
  await userEvent.click(page.getByRole("button", { name: "Edit Meeting" }));
}

describe("printing a detail page", () => {
  it.each(DETAIL_PAGES)(
    "%s leaves its header actions off the paper",
    async (_name, path, route, element, title, actions) => {
      await show(path, route, element, title);
      const controls = actions.map((name) =>
        page.getByRole("main").getByText(name, { exact: true }).element(),
      );

      await commands.emulateMedia("print");

      for (const [i, control] of controls.entries()) {
        expect(control.checkVisibility(), actions[i]).toBe(false);
      }
    },
  );

  // Each entry is a row that navigates, and on paper a count over an empty
  // card contradicts itself.
  it("prints the pitch's meetings and assessments, not just their counts", async () => {
    const responses: Record<string, unknown> = {
      ...RESPONSES,
      "/meetings?pitch_id=p1": [MEETING],
      "/pitches/p1/assessments": [
        {
          id: "a1",
          pitch_id: "p1",
          version: 1,
          assessment_date: "2026-05-27",
          recommendation: "proceed",
        },
      ],
    };
    apiMocks.get.mockImplementation((url: string) =>
      Promise.resolve({ data: responses[url] }),
    );
    await show(
      "/pitches/p1",
      "/pitches/:pitchId",
      <PitchDetailPage />,
      PITCH.title,
    );
    const meeting = page.getByText(MEETING.title).element();
    const assessment = page.getByText("v1", { exact: true }).element();

    await commands.emulateMedia("print");

    expect(meeting.checkVisibility()).toBe(true);
    expect(assessment.checkVisibility()).toBe(true);
  });

  // The importer's only content on paper was the button that opens it, so the
  // card printed as a bordered strip with nothing in it.
  it("Meeting detail prints no empty card where the note importer sits", async () => {
    await show(
      "/meetings/m1",
      "/meetings/:meetingId",
      <MeetingDetailPage />,
      MEETING.title,
    );
    const importer = page
      .getByRole("button", { name: /Import Meeting Notes/ })
      .element().parentElement;

    await commands.emulateMedia("print");

    expect(importer?.checkVisibility()).toBe(false);
  });
});
