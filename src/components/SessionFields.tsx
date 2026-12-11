import type { SessionDraft } from "../types";

type Props = {
  value: SessionDraft;
  onChange: (draft: SessionDraft) => void;
};

export default function SessionFields({ value, onChange }: Props) {
  return (
    <div className="field-grid">
      <label>Date<input type="date" value={value.date} onChange={(event) => onChange({ ...value, date: event.target.value })} /></label>
      <label>Start<input type="time" value={value.startTime} onChange={(event) => onChange({ ...value, startTime: event.target.value })} /></label>
      <label>Finish<input type="time" value={value.stopTime} onChange={(event) => onChange({ ...value, stopTime: event.target.value })} /></label>
    </div>
  );
}
