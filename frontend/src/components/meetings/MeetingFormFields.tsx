/**
 * The meeting fields shared by the logging and editing forms.
 *
 * Presentational and fully controlled: it fetches nothing, renders no `<form>`
 * element and no submit button. The owning page holds the state and decides what
 * a save means (POST vs PATCH), as `PitchFormFields` does for pitches.
 *
 * The pitch picker comes in through `pitchField` rather than living here: only
 * logging a meeting chooses a pitch, and it needs a list this component would
 * otherwise have to fetch.
 */

import { ReactNode } from "react";
import { MeetingFormValues } from "./meetingForm";
import OptionSelect, { type SelectOption } from "../ui/OptionSelect";
import { inputClass, labelClass } from "../ui/formStyles";

const PLATFORMS: readonly SelectOption[] = [
  { value: "teams", label: "Microsoft Teams" },
  { value: "zoom", label: "Zoom" },
  { value: "in_person", label: "In Person" },
  { value: "phone", label: "Phone" },
  { value: "other", label: "Other" },
];

interface MeetingFormFieldsProps {
  values: MeetingFormValues;
  onChange: (patch: Partial<MeetingFormValues>) => void;
  disabled?: boolean;
  /** Rendered straight after the title. */
  pitchField?: ReactNode;
  /**
   * A blank first platform option. Editing passes one so a meeting recorded
   * without a platform shows none chosen; logging omits it and starts on a real
   * platform.
   */
  platformPlaceholder?: string;
}

export default function MeetingFormFields({
  values,
  onChange,
  disabled = false,
  pitchField,
  platformPlaceholder,
}: MeetingFormFieldsProps): React.JSX.Element {
  return (
    <>
      <div>
        <label htmlFor="meeting-title" className={labelClass}>
          Meeting Title *
        </label>
        <input
          id="meeting-title"
          type="text"
          required
          disabled={disabled}
          value={values.title}
          onChange={(e) => {
            onChange({ title: e.target.value });
          }}
          placeholder="e.g. Discovery call with AgriTech Co"
          className={inputClass}
        />
      </div>

      {pitchField}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="meeting-date" className={labelClass}>
            Date *
          </label>
          <input
            id="meeting-date"
            type="date"
            required
            disabled={disabled}
            value={values.meeting_date}
            onChange={(e) => {
              onChange({ meeting_date: e.target.value });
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
            disabled={disabled}
            value={values.meeting_time}
            onChange={(e) => {
              onChange({ meeting_time: e.target.value });
            }}
            className={inputClass}
          />
        </div>
        <OptionSelect
          id="meeting-platform"
          label="Platform"
          value={values.platform}
          options={PLATFORMS}
          placeholder={platformPlaceholder}
          disabled={disabled}
          onChange={(platform) => {
            onChange({ platform });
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
          disabled={disabled}
          value={values.summary}
          onChange={(e) => {
            onChange({ summary: e.target.value });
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
          disabled={disabled}
          value={values.key_points}
          onChange={(e) => {
            onChange({ key_points: e.target.value });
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
          disabled={disabled}
          value={values.action_items}
          onChange={(e) => {
            onChange({ action_items: e.target.value });
          }}
          placeholder="Next steps and tasks (one per line)..."
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="meeting-follow-up-date" className={labelClass}>
            Follow-up Date
          </label>
          <input
            id="meeting-follow-up-date"
            type="date"
            disabled={disabled}
            value={values.follow_up_date}
            onChange={(e) => {
              onChange({ follow_up_date: e.target.value });
            }}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="meeting-recording-link" className={labelClass}>
            Recording Link
          </label>
          <input
            id="meeting-recording-link"
            type="text"
            disabled={disabled}
            value={values.recording_link}
            onChange={(e) => {
              onChange({ recording_link: e.target.value });
            }}
            placeholder="URL to recording..."
            className={inputClass}
          />
        </div>
      </div>
    </>
  );
}
