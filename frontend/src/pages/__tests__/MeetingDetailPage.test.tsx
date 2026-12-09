import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MeetingDetailPage from "../MeetingDetailPage";
import { createApiMocks } from "../../test/mocks/api";
import { REQUEST_TIMEOUT_MS } from "../../services/requestTimeout";

vi.mock("../../services/api", () => ({
  default: { get: vi.fn(), patch: vi.fn() },
}));

const apiMocks = createApiMocks();

vi.mock("../../components/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const mockUser = { id: "u1", display_name: "Alice Admin", role: "admin" };
vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, logout: vi.fn() }),
}));

const MEETING = {
  id: "m1",
  title: "Discovery call",
  meeting_date: "2026-05-20",
  meeting_time: "14:30:00",
  platform: "zoom",
  summary: "Talked soil",
  key_points: "Sensors\nDrones",
  action_items: "Send deck",
  follow_up_date: "2026-06-01",
  recording_link: "https://example.com/rec",
  transcript_path: null,
  ai_import_status: null,
  pitch_id: "p1",
  created_at: "2026-05-20T00:00:00Z",
};

const RESPONSES: Record<string, unknown> = {
  "/meetings/m1": MEETING,
  "/meetings/m1/attendees": [],
  "/contacts": [],
  "/users/directory": [],
};

beforeEach(() => {
  apiMocks.get.mockImplementation((url: string) => {
    const data = RESPONSES[url];
    return data === undefined
      ? Promise.reject(new Error(`no fixture for ${url}`))
      : Promise.resolve({ data });
  });
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/meetings/m1"]}>
      <Routes>
        <Route path="/meetings/:meetingId" element={<MeetingDetailPage />} />
        <Route path="/meetings" element={<p>Meetings list</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** The url and body of the one PATCH sent, leaving its request options aside. */
function patched(): unknown[] {
  expect(apiMocks.patch.mock).toHaveBeenCalledTimes(1);
  return apiMocks.patch.mock.mock.calls[0].slice(0, 2);
}

async function openEditor() {
  const user = userEvent.setup();
  renderPage();
  await user.click(await screen.findByRole("button", { name: "Edit Meeting" }));
  return user;
}

describe("MeetingDetailPage's edit form", () => {
  it("names the title field by its label", async () => {
    await openEditor();

    expect(screen.getByLabelText("Meeting Title *")).toHaveValue(
      "Discovery call",
    );
  });

  it("saves a changed title when Enter is pressed in it", async () => {
    apiMocks.patch.mockResolvedValue({
      data: { ...MEETING, title: "Kick-off" },
    });
    const user = await openEditor();
    const title = screen.getByLabelText("Meeting Title *");

    await user.clear(title);
    await user.type(title, "Kick-off{Enter}");

    expect(patched()).toEqual([
      "/meetings/m1",
      expect.objectContaining({ title: "Kick-off" }),
    ]);
  });

  it("closes and shows the saved title once the save succeeds", async () => {
    apiMocks.patch.mockResolvedValue({
      data: { ...MEETING, title: "Renamed by the server" },
    });
    const user = await openEditor();

    await user.type(screen.getByLabelText("Meeting Title *"), "{Enter}");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Renamed by the server",
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByLabelText("Meeting Title *"),
      ).not.toBeInTheDocument();
    });
  });

  it.each([
    ["Summary", "Talked soil"],
    ["Key Points", "Sensors\nDrones"],
    ["Action Items", "Send deck"],
    ["Follow-up Date", "2026-06-01"],
    ["Recording Link", "https://example.com/rec"],
  ])(
    "names %s by its label and fills it from the meeting",
    async (label, value) => {
      await openEditor();

      expect(screen.getByLabelText(label)).toHaveValue(value);
    },
  );

  it("clears an emptied follow-up date and recording link", async () => {
    apiMocks.patch.mockResolvedValue({ data: MEETING });
    const user = await openEditor();

    await user.clear(screen.getByLabelText("Follow-up Date"));
    await user.clear(screen.getByLabelText("Recording Link"));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(patched()).toEqual([
      "/meetings/m1",
      expect.objectContaining({ follow_up_date: null, recording_link: null }),
    ]);
  });

  it("clears emptied notes rather than storing them blank", async () => {
    apiMocks.patch.mockResolvedValue({ data: MEETING });
    const user = await openEditor();

    await user.clear(screen.getByLabelText("Summary"));
    await user.clear(screen.getByLabelText("Key Points"));
    await user.clear(screen.getByLabelText("Action Items"));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(patched()).toEqual([
      "/meetings/m1",
      expect.objectContaining({
        summary: null,
        key_points: null,
        action_items: null,
      }),
    ]);
  });
  it("adds a line, rather than saving, when Enter is pressed in the notes", async () => {
    const user = await openEditor();
    const summary = screen.getByLabelText("Summary");

    await user.type(summary, "{Enter}More");

    expect(summary).toHaveValue("Talked soil\nMore");
    expect(apiMocks.patch.mock).not.toHaveBeenCalled();
  });

  it("names Date, Time and Platform by their labels and fills them", async () => {
    await openEditor();

    expect(screen.getByLabelText("Date *")).toHaveValue("2026-05-20");
    expect(screen.getByLabelText("Time")).toHaveValue("14:30");
    expect(screen.getByLabelText("Platform")).toHaveValue("zoom");
  });

  it("saves a changed date, time and platform and shows what was saved", async () => {
    apiMocks.patch.mockResolvedValue({
      data: {
        ...MEETING,
        meeting_date: "2026-05-21",
        meeting_time: "09:15:00",
        platform: "phone",
      },
    });
    const user = await openEditor();

    fireEvent.change(screen.getByLabelText("Date *"), {
      target: { value: "2026-05-21" },
    });
    fireEvent.change(screen.getByLabelText("Time"), {
      target: { value: "09:15" },
    });
    await user.selectOptions(screen.getByLabelText("Platform"), "phone");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(patched()).toEqual([
      "/meetings/m1",
      expect.objectContaining({
        meeting_date: "2026-05-21",
        meeting_time: "09:15",
        platform: "phone",
      }),
    ]);
    await waitFor(() => {
      expect(
        screen.getAllByRole("definition").map((dd) => dd.textContent),
      ).toEqual(expect.arrayContaining(["2026-05-21", "09:15:00", "Phone"]));
    });
  });

  it("clears an emptied time", async () => {
    apiMocks.patch.mockResolvedValue({ data: MEETING });
    const user = await openEditor();

    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(patched()).toEqual([
      "/meetings/m1",
      expect.objectContaining({ meeting_time: null }),
    ]);
  });

  it("shows no platform chosen for a meeting recorded without one", async () => {
    RESPONSES["/meetings/m1"] = { ...MEETING, platform: null };
    try {
      await openEditor();

      const platform = screen.getByLabelText<HTMLSelectElement>("Platform");
      expect(platform).toHaveValue("");
      expect(platform.selectedOptions[0]).toHaveTextContent(
        "Select platform...",
      );
    } finally {
      RESPONSES["/meetings/m1"] = MEETING;
    }
  });

  it("offers no way to change the meeting's pitch, and never sends one", async () => {
    apiMocks.patch.mockResolvedValue({ data: MEETING });
    const user = await openEditor();

    expect(
      screen.queryByRole("combobox", { name: "Linked Pitch *" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(patched()[1]).not.toHaveProperty("pitch_id");
  });

  it("shows and announces why a save was refused, keeping the changes", async () => {
    apiMocks.patch.mockRejectedValue({
      response: { status: 422, data: { detail: "Bad date" } },
    });
    const user = await openEditor();
    await user.type(screen.getByLabelText("Meeting Title *"), " two");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Bad date");
    expect(screen.getByLabelText("Meeting Title *")).toHaveValue(
      "Discovery call two",
    );
  });

  it("renders a validation failure's list of errors as text", async () => {
    apiMocks.patch.mockRejectedValue({
      response: {
        status: 422,
        data: { detail: [{ msg: "Input should be a valid date" }] },
      },
    });
    const user = await openEditor();

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Input should be a valid date",
    );
  });

  it("drops the refusal once a later save succeeds", async () => {
    apiMocks.patch.mockRejectedValue({
      response: { status: 422, data: { detail: "Bad date" } },
    });
    const user = await openEditor();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    await screen.findByRole("alert");

    apiMocks.patch.mockResolvedValue({ data: MEETING });
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: "Edit Meeting" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("drops the refusal when the edit is cancelled", async () => {
    apiMocks.patch.mockRejectedValue({
      response: { status: 422, data: { detail: "Bad date" } },
    });
    const user = await openEditor();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByLabelText("Meeting Title *")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit Meeting" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("allows one save at a time", async () => {
    apiMocks.patch.mockReturnValue(new Promise(() => undefined));
    const user = await openEditor();

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    expect(screen.getByLabelText("Meeting Title *")).toBeDisabled();
  });
});

describe("MeetingDetailPage's load", () => {
  /** Fails the meeting's GET with `error`, leaving the rest answered. */
  function failMeeting(error: Error) {
    apiMocks.get.mockImplementation((url: string) =>
      url === "/meetings/m1"
        ? Promise.reject(error)
        : Promise.resolve({ data: RESPONSES[url] }),
    );
  }

  it("says the meeting couldn't load, and loads it on a retry", async () => {
    failMeeting(new Error("timeout of 15000ms exceeded"));
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText("We couldn't load this meeting."),
    ).toBeInTheDocument();
    apiMocks.get.mockImplementation((url: string) =>
      Promise.resolve({ data: RESPONSES[url] }),
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Discovery call" }),
    ).toBeInTheDocument();
  });

  it("says a missing meeting wasn't found and links back, staying put", async () => {
    failMeeting(
      Object.assign(new Error("Request failed with status code 404"), {
        response: { status: 404, data: { detail: "Not found" } },
      }),
    );
    renderPage();

    expect(await screen.findByText("Meeting not found.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to Meetings" }),
    ).toHaveAttribute("href", "/meetings");
    expect(screen.queryByText("Meetings list")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
  });

  it("gives up on the load and the save after the request timeout", async () => {
    apiMocks.patch.mockResolvedValue({ data: MEETING });
    const user = await openEditor();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(apiMocks.get.mock).toHaveBeenCalledWith("/meetings/m1", {
      timeout: REQUEST_TIMEOUT_MS,
    });
    expect(apiMocks.patch.mock).toHaveBeenCalledWith(
      "/meetings/m1",
      expect.anything(),
      { timeout: REQUEST_TIMEOUT_MS },
    );
  });
});
