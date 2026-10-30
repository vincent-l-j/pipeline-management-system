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
import MeetingFormFields from "../components/meetings/MeetingFormFields";
import {
  type MeetingFormValues,
  meetingFormFromApi,
  meetingPayload,
} from "../components/meetings/meetingForm";
import SaveBar from "../components/ui/SaveBar";
import FormError, { useFormError } from "../components/ui/FormError";
import api from "../services/api";
import { apiErrorMessage } from "../services/apiError";
import { REQUEST_TIMEOUT_MS } from "../services/requestTimeout";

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

function MeetingDetailPage(): React.JSX.Element {
  const { meetingId } = useParams<{ meetingId: string }>();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [failed, setFailed] = useState<boolean>(false);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [editing, setEditing] = useState<boolean>(false);
  const [values, setValues] = useState<MeetingFormValues>(
    {} as MeetingFormValues,
  );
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
    setValues(meetingFormFromApi(meeting));
    setEditing(true);
  }

  async function saveEdits(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!meetingId) return;
    setSaving(true);
    setError(null);
    try {
      const { data } = await api.patch<Meeting>(
        `/meetings/${meetingId}`,
        meetingPayload(values),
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
    setValues({
      ...meetingFormFromApi(meeting),
      summary: parsed.summary,
      key_points: parsed.key_points?.join("\n") ?? "",
      action_items: parsed.action_items?.join("\n") ?? "",
      follow_up_date: parsed.follow_up_date ?? "",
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
            className="inline-block border border-navy-200 text-navy-600 px-4 py-2 rounded-lg text-sm font-medium hover:border-navy-400 transition-colors print:hidden"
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
            className="bg-navy-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-navy-800 transition-colors print:hidden"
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

              <MeetingFormFields
                values={values}
                onChange={(patch) => {
                  setValues((prev) => ({ ...prev, ...patch }));
                }}
                disabled={saving}
                platformPlaceholder="Select platform..."
              />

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

          {/* AI Notetaker import section — a tool, so nothing to put on paper */}
          <div className="print:hidden">
            <AINoteImporter onImport={handleNoteImport} />
          </div>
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
