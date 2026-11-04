import { useRef, useState } from "react";

// Ctrl or Cmd + Enter saves, so cards can be added without touching the mouse.
export default function CardForm({ initial, submitLabel, onSubmit, onCancel, keepOpen }) {
  const [question, setQ] = useState(initial?.question || ""), [answer, setA] = useState(initial?.answer || "");
  const first = useRef(null);
  const ready = question.trim() && answer.trim();
  const submit = (e) => { e?.preventDefault(); if (!ready) return; onSubmit({ question: question.trim(), answer: answer.trim() }); if (keepOpen) { setQ(""); setA(""); first.current?.focus(); } };
  const keys = (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e); };
  return (
    <form className="stack" onSubmit={submit} onKeyDown={keys}>
      <label className="field">Question<textarea ref={first} rows={2} value={question} onChange={(e) => setQ(e.target.value)} autoFocus={!keepOpen} /></label>
      <label className="field">Answer<textarea rows={2} value={answer} onChange={(e) => setA(e.target.value)} /></label>
      <div className="row end">
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
        <button className="btn primary" disabled={!ready}>{submitLabel}</button>
      </div>
    </form>
  );
}
