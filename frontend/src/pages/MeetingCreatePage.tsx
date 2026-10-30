/**
 * Create a new meeting record linked to a pitch.
 * Form captures title, date, time, platform, pitch link,
 * and optionally summary/key points/action items/follow-up.
 */

import { useState, useEffect, useCallback, FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AxiosError } from "axios";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import api from "../services/api";
import { REQUEST_TIMEOUT_MS } from "../services/requestTimeout";
import Combobox from "../components/ui/Combobox";
import SaveBar from "../components/ui/SaveBar";
import FormError, { useFormError } from "../components/ui/FormError";
import { labelClass } from "../components/ui/formStyles";
import MeetingFormFields from "../components/meetings/MeetingFormFields";
import {
  type MeetingFormValues,
  meetingPayload,
  newMeetingForm,
} from "../components/meetings/meetingForm";

interface Pitch {
  id: string;
  title: string;
}

interface MeetingResponse {
  id: string;
}

interface ApiErrorResponse {
  detail?: string;
}

export default function MeetingCreatePage(): React.JSX.Element {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [pitches, setPitches] = useState<Pitch[]>([]);
  const [pitchesFailed, setPitchesFailed] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useFormError();

  const [values, setValues] = useState<MeetingFormValues>(newMeetingForm);
  const [pitchId, setPitchId] = useState<string>(
    searchParams.get("pitch_id") ?? "",
  );

  const loadPitches = useCallback((): void => {
    setPitchesFailed(false);
    api
      .get<Pitch[]>("/pitches", { timeout: REQUEST_TIMEOUT_MS })
      .then(({ data }) => {
        setPitches(data);
      })
      .catch(() => {
        setPitchesFailed(true);
      });
  }, []);

  useEffect(loadPitches, [loadPitches]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload = {
      ...meetingPayload(values),
      pitch_id: pitchId,
      transcript_path: null,
    };

    try {
      const { data } = await api.post<MeetingResponse>("/meetings", payload);
      void navigate(`/meetings/${data.id}`);
    } catch (err) {
      const axiosError = err as AxiosError<ApiErrorResponse>;
      setError(axiosError.response?.data.detail ?? "Failed to create meeting");
      setSaving(false);
    }
  };

  return (
    <Layout>
      <PageHeader
        title="Log New Meeting"
        description="Record a meeting linked to a pitch"
      />

      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="max-w-2xl space-y-5"
      >
        <FormError error={error} />

        <MeetingFormFields
          values={values}
          onChange={(patch) => {
            setValues((prev) => ({ ...prev, ...patch }));
          }}
          pitchField={
            <div>
              <label htmlFor="meeting-pitch" className={labelClass}>
                Linked Pitch *
              </label>
              <Combobox
                id="meeting-pitch"
                placeholder="Search pitches..."
                required
                value={pitchId}
                options={pitches.map((p: Pitch) => ({
                  value: p.id,
                  label: p.title,
                }))}
                onChange={setPitchId}
                emptyMessage="No pitches match"
              />
              {pitchesFailed && (
                <p className="mt-2 text-sm text-navy-700">
                  We couldn&apos;t load the pitches.{" "}
                  <button
                    type="button"
                    onClick={loadPitches}
                    className="font-medium text-navy-900 underline hover:text-navy-700 print:hidden"
                  >
                    Try again
                  </button>
                </p>
              )}
            </div>
          }
        />

        <SaveBar>
          <button
            type="submit"
            disabled={saving}
            className="bg-navy-900 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-navy-800 transition-colors disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Meeting"}
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate("/meetings");
            }}
            className="border border-navy-200 text-navy-600 px-6 py-2.5 rounded-lg text-sm font-medium hover:border-navy-400 transition-colors"
          >
            Cancel
          </button>
        </SaveBar>
      </form>
    </Layout>
  );
}
