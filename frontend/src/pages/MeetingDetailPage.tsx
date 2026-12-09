/**
 * Meeting detail page — view and edit a single meeting record.
 * Shows meeting info, attendees, and provides the AI notetaker import.
 */

import { useState, useEffect, useCallback, type FormEvent } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import MeetingAttendees from "../components/meetings/MeetingAttendees";
import AINoteImporter from "../components/meetings/AINoteImporter";
import type { ParsedNotes } from "../components/meetings/AINoteImporter";
import OptionSelect, { type SelectOption } from "../components/ui/OptionSelect";
import SaveBar from "../components/ui/SaveBar";
import FormError, { useFormError } from "../components/ui/FormError";
import { inputClass, labelClass } from "../components/ui/formStyles";
import api from "../services/api";
import { apiErrorMessage } from "../services/apiError";
import { REQUEST_TIMEOUT_MS } from "../services/requestTimeout";

const PLATFORMS: readonly SelectOption[] = [
  { value: "teams", label: "Microsoft Teams" },
  { value: "zoom", label: "Zoom" },
  { value: "in_person", label: "In Person" },
  { value: "phone", label: "Phone" },
  { value: "other", label: "Other" },
];

const PLATFORM_LABELS: Record<string, string> = {
  teams: "Microsoft Teams",
  zoom: "Zoom",
  in_person: "In Person",
  phone: "Phone",
  other: "Other",
};

interface Meeting {
  id: string;
  title: string;
  meeting_date: string;
  meeting_time: string | null;
  platform: string | null;
  summary: string | null;
  key_points: string | null;
  action_items: string | null;
  follow_up_date: string | null;
  recording_link: string | null;
  transcript_path: string | null;
  ai_import_status: string | null;
  pitch_id: string;
  created_at: string;
}

interface EditForm {
  title: string;
  meeting_date: string;
  meeting_time: string;
  platform: string;
  summary: string;
  key_points: string;
  action_items: string;
  follow_up_date: string;
  recording_link: string;
}

function MeetingDetailPage(): React.JSX.Element {
  const { meetingId } = useParams<{ meetingId: string }>();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [failed, setFailed] = useState<boolean>(false);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [editing, setEditing] = useState<boolean>(false);
  const [editForm, setEditForm] = useState<EditForm>({} as EditForm);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useFormError();

  const load = useCallback((): void => {
    if (!meetingId) {
      void navigate("/meetings");
      return;
    }
    setLoading(true);
    setFailed(false);
    setNotFound(false);
    api
      .get<Meeting>(`/meetings/${meetingId}`, { timeout: REQUEST_TIMEOUT_MS })
      .then(({ data }) => {
        setMeeting(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        const status = (err as { response?: { status?: number } }).response
          ?.status;
        if (status === 404) setNotFound(true);
        else setFailed(true);
        setLoading(false);
      });
  }, [meetingId, navigate]);

  useEffect(load, [load]);

  function startEditing(): void {
    if (!meeting) return;
    setEditForm({
      title: meeting.title,
      meeting_date: meeting.meeting_date,
      // The API stores seconds; the time input edits to the minute.
      meeting_time: meeting.meeting_time?.slice(0, 5) ?? "",
      platform: meeting.platform ?? "",
      summary: meeting.summary ?? "",
      key_points: meeting.key_points ?? "",
      action_items: meeting.action_items ?? "",
      follow_up_date: meeting.follow_up_date ?? "",
      recording_link: meeting.recording_link ?? "",
    });
    setEditing(true);
  }

  async function saveEdits(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!meetingId) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...editForm,
        meeting_time: editForm.meeting_time || null,
        platform: editForm.platform || null,
        summary: editForm.summary || null,
        key_points: editForm.key_points || null,
        action_items: editForm.action_items || null,
        follow_up_date: editForm.follow_up_date || null,
        recording_link: editForm.recording_link || null,
      };
      const { data } = await api.patch<Meeting>(
        `/meetings/${meetingId}`,
        payload,
        { timeout: REQUEST_TIMEOUT_MS },
      );
      setMeeting(data);
      setEditing(false);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to save meeting"));
    }
    setSaving(false);
  }

  function handleNoteImport(parsed: ParsedNotes): void {
    if (!meeting) return;
    setEditForm({
      title: meeting.title,
      meeting_date: meeting.meeting_date,
      meeting_time: meeting.meeting_time?.slice(0, 5) ?? "",
      platform: meeting.platform ?? "",
      summary: parsed.summary,
      key_points: parsed.key_points?.join("\n") ?? "",
      action_items: parsed.action_items?.join("\n") ?? "",
      follow_up_date: parsed.follow_up_date ?? "",
      recording_link: meeting.recording_link ?? "",
    });
    setEditing(true);
  }

  if (loading) {
    return (
      <Layout>
        <p className="text-navy-400">Loading meeting...</p>
      </Layout>
    );
  }

  if (notFound) {
    return (
      <Layout>
        <div className="bg-white rounded-xl border border-navy-100 p-6 text-center">
          <p className="text-navy-700 mb-3">Meeting not found.</p>
          <Link
            to="/meetings"
            className="inline-block border border-navy-200 text-navy-600 px-4 py-2 rounded-lg text-sm font-medium hover:border-navy-400 transition-colors"
          >
            Back to Meetings
          </Link>
        </div>
      </Layout>
    );
  }

  if (failed || !meeting) {
    return (
      <Layout>
        <div className="bg-white rounded-xl border border-navy-100 p-6 text-center">
          <p className="text-navy-700 mb-3">
            We couldn&apos;t load this meeting.
          </p>
          <button
            type="button"
            onClick={load}
            className="bg-navy-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-navy-800 transition-colors"
          >
            Try again
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <PageHeader
        title={meeting.title}
        description={`${meeting.meeting_date} · ${meeting.platform ? (PLATFORM_LABELS[meeting.platform] ?? meeting.platform) : "Unknown platform"}`}
        action={
          <div className="flex flex-wrap gap-2">
            {!editing && (
              <button
                onClick={startEditing}
                className="bg-navy-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-navy-800 transition-colors"
              >
                Edit Meeting
              </button>
            )}
            <Link
              to="/meetings"
              className="border border-navy-200 text-navy-600 px-4 py-2 rounded-lg text-sm font-medium hover:border-navy-400 transition-colors"
            >
              Back to Meetings
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content — left 2 columns */}
        <div className="lg:col-span-2 space-y-6">
          {editing ? (
            /* Edit mode */
            <form
              onSubmit={(e) => {
                void saveEdits(e);
              }}
              className="bg-white rounded-xl border border-navy-100 p-6 space-y-4"
            >
              <FormError error={error} />

              <h2 className="text-lg font-semibold text-navy-900">
                Edit Meeting Details
              </h2>

              <div>
                <label htmlFor="meeting-title" className={labelClass}>
                  Meeting Title *
                </label>
                <input
                  id="meeting-title"
                  type="text"
                  required
                  disabled={saving}
                  value={editForm.title}
                  onChange={(e) => {
                    setEditForm((prev) => ({ ...prev, title: e.target.value }));
                  }}
                  placeholder="e.g. Discovery call with AgriTech Co"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="meeting-date" className={labelClass}>
                    Date *
                  </label>
                  <input
                    id="meeting-date"
                    type="date"
                    required
                    disabled={saving}
                    value={editForm.meeting_date}
                    onChange={(e) => {
                      setEditForm((prev) => ({
                        ...prev,
                        meeting_date: e.target.value,
                      }));
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="meeting-time" className={labelClass}>
                    Time
                  </label>
                  <input
                    id="meeting-time"
                    type="time"
                    disabled={saving}
                    value={editForm.meeting_time}
                    onChange={(e) => {
                      setEditForm((prev) => ({
                        ...prev,
                        meeting_time: e.target.value,
                      }));
                    }}
                    className={inputClass}
                  />
                </div>
                {/* A blank option, so a meeting recorded without a platform
                    shows none chosen rather than the first one. */}
                <OptionSelect
                  id="meeting-platform"
                  label="Platform"
                  disabled={saving}
                  value={editForm.platform}
                  options={PLATFORMS}
                  placeholder="Select platform..."
                  onChange={(platform) => {
                    setEditForm((prev) => ({ ...prev, platform }));
                  }}
                />
              </div>

              <div>
                <label htmlFor="meeting-summary" className={labelClass}>
                  Summary
                </label>
                <textarea
                  id="meeting-summary"
                  rows={3}
                  disabled={saving}
                  value={editForm.summary}
                  onChange={(e) => {
                    setEditForm((prev) => ({
                      ...prev,
                      summary: e.target.value,
                    }));
                  }}
                  placeholder="Brief summary of the meeting..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="meeting-key-points" className={labelClass}>
                  Key Points
                </label>
                <textarea
                  id="meeting-key-points"
                  rows={3}
                  disabled={saving}
                  value={editForm.key_points}
                  onChange={(e) => {
                    setEditForm((prev) => ({
                      ...prev,
                      key_points: e.target.value,
                    }));
                  }}
                  placeholder="Main discussion points (one per line)..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="meeting-action-items" className={labelClass}>
                  Action Items
                </label>
                <textarea
                  id="meeting-action-items"
                  rows={3}
                  disabled={saving}
                  value={editForm.action_items}
                  onChange={(e) => {
                    setEditForm((prev) => ({
                      ...prev,
                      action_items: e.target.value,
                    }));
                  }}
                  placeholder="Next steps and tasks (one per line)..."
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="meeting-follow-up-date"
                    className={labelClass}
                  >
                    Follow-up Date
                  </label>
                  <input
                    id="meeting-follow-up-date"
                    type="date"
                    disabled={saving}
                    value={editForm.follow_up_date}
                    onChange={(e) => {
                      setEditForm((prev) => ({
                        ...prev,
                        follow_up_date: e.target.value,
                      }));
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="meeting-recording-link"
                    className={labelClass}
                  >
                    Recording Link
                  </label>
                  <input
                    id="meeting-recording-link"
                    type="text"
                    disabled={saving}
                    value={editForm.recording_link}
                    onChange={(e) => {
                      setEditForm((prev) => ({
                        ...prev,
                        recording_link: e.target.value,
                      }));
                    }}
                    placeholder="URL to recording..."
                    className={inputClass}
                  />
                </div>
              </div>

              <SaveBar>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-navy-900 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-navy-800 transition-colors disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setEditing(false);
                  }}
                  className="border border-navy-200 text-navy-600 px-5 py-2 rounded-lg text-sm font-medium hover:border-navy-400 transition-colors"
                >
                  Cancel
                </button>
              </SaveBar>
            </form>
          ) : (
            /* View mode */
            <>
              {/* Summary */}
              <div className="bg-white rounded-xl border border-navy-100 p-6">
                <h2 className="text-sm font-semibold text-navy-500 uppercase tracking-wide mb-3">
                  Summary
                </h2>
                <p className="text-sm text-navy-800 whitespace-pre-wrap">
                  {meeting.summary ?? "No summary recorded."}
                </p>
              </div>

              {/* Key Points */}
              <div className="bg-white rounded-xl border border-navy-100 p-6">
                <h2 className="text-sm font-semibold text-navy-500 uppercase tracking-wide mb-3">
                  Key Points
                </h2>
                {meeting.key_points ? (
                  <div className="text-sm text-navy-800 whitespace-pre-wrap">
                    {meeting.key_points}
                  </div>
                ) : (
                  <p className="text-sm text-navy-400">
                    No key points recorded.
                  </p>
                )}
              </div>

              {/* Action Items */}
              <div className="bg-white rounded-xl border border-navy-100 p-6">
                <h2 className="text-sm font-semibold text-navy-500 uppercase tracking-wide mb-3">
                  Action Items
                </h2>
                {meeting.action_items ? (
                  <div className="text-sm text-navy-800 whitespace-pre-wrap">
                    {meeting.action_items}
                  </div>
                ) : (
                  <p className="text-sm text-navy-400">
                    No action items recorded.
                  </p>
                )}
              </div>
            </>
          )}

          {/* AI Notetaker import section */}
          <AINoteImporter onImport={handleNoteImport} />
        </div>

        {/* Sidebar — right column */}
        <div className="space-y-6">
          {/* Meeting details card */}
          <div className="bg-white rounded-xl border border-navy-100 p-6">
            <h2 className="text-sm font-semibold text-navy-500 uppercase tracking-wide mb-3">
              Details
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-navy-400">Date</dt>
                <dd className="text-navy-900 font-medium">
                  {meeting.meeting_date}
                </dd>
              </div>
              {meeting.meeting_time && (
                <div>
                  <dt className="text-navy-400">Time</dt>
                  <dd className="text-navy-900">{meeting.meeting_time}</dd>
                </div>
              )}
              <div>
                <dt className="text-navy-400">Platform</dt>
                <dd className="text-navy-900">
                  {meeting.platform
                    ? (PLATFORM_LABELS[meeting.platform] ?? "-")
                    : "-"}
                </dd>
              </div>
              {meeting.follow_up_date && (
                <div>
                  <dt className="text-navy-400">Follow-up Date</dt>
                  <dd className="text-navy-900 font-medium">
                    {meeting.follow_up_date}
                  </dd>
                </div>
              )}
              {meeting.recording_link && (
                <div>
                  <dt className="text-navy-400">Recording</dt>
                  <dd>
                    <a
                      href={meeting.recording_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-navy-600 underline hover:text-navy-900"
                    >
                      View recording
                    </a>
                  </dd>
                </div>
              )}
              {meeting.ai_import_status && (
                <div>
                  <dt className="text-navy-400">AI Import</dt>
                  <dd className="text-navy-900 capitalize">
                    {meeting.ai_import_status}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Attendees */}
          <MeetingAttendees meetingId={meetingId ?? ""} />
        </div>
      </div>
    </Layout>
  );
}

export default MeetingDetailPage;
