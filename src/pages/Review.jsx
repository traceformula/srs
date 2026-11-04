import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useApp } from "../AppData";
import { GRADES, buildQueue, formatInterval, forecast, preview, schedule } from "../lib/schedule";
import Dialog from "../components/Dialog";
import CardForm from "../components/CardForm";
import Toast from "../components/Toast";

const LABEL = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };
const REQUEUE_GAP = 4; // a forgotten card returns after this many other cards
const REVEAL_GUARD_MS = 300;

export default function Review() {
  const { deckId } = useParams(), nav = useNavigate();
  const { decks, cards, actions } = useApp();
  const deck = decks.find((d) => d.id === deckId);
  // The session is fixed when it starts, so edits made during it cannot reshuffle the queue.
  const [queue, setQueue] = useState(() => buildQueue(deckId === "all" ? cards : cards.filter((c) => c.deckId === deckId)).map((c) => c.id));
  const [total, setTotal] = useState(queue.length);
  const [shown, setShown] = useState(false), [done, setDone] = useState({ count: 0, good: 0 }), [undo, setUndo] = useState(null), [editing, setEditing] = useState(false);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const first = useRef(null), revealedAt = useRef(0);
  let current = byId.get(queue[0]);
  // A card deleted elsewhere simply drops out of the session.
  useEffect(() => { if (queue.length && !byId.has(queue[0])) setQueue((q) => q.slice(1)); }, [queue, byId]);
  useEffect(() => { if (shown) revealedAt.current = performance.now(); }, [shown]);
  useEffect(() => { setTimeout(() => (shown ? first.current : document.getElementById("reveal"))?.focus({ preventScroll: true }), 0); }, [shown, queue]);

  const grade = useCallback((g) => {
    // A double tap on "Show answer" must not also land on a grade button.
    if (!current || !shown || performance.now() - revealedAt.current < REVEAL_GUARD_MS) return;
    const before = { interval: current.interval, ease: current.ease, due: current.due };
    for (const k of ["reps", "lapses", "lastReview"]) before[k] = current[k] ?? null;
    const prevQueue = queue, passed = g !== "again";
    actions.updateCard(current.id, schedule(current, g));
    actions.recordReview(passed);
    setDone((d) => ({ count: d.count + 1, good: d.good + (passed ? 1 : 0) }));
    setUndo({ id: current.id, before, queue: prevQueue, passed, total });
    if (g === "again") { setQueue((q) => { const rest = q.slice(1); rest.splice(Math.min(REQUEUE_GAP, rest.length), 0, q[0]); return rest; }); setTotal((t) => t + 1); }
    else setQueue((q) => q.slice(1));
    setShown(false);
  }, [current, shown, queue, total, actions]);

  const doUndo = useCallback(() => {
    if (!undo) return;
    actions.updateCard(undo.id, undo.before);
    actions.recordReview(undo.passed, -1);
    setDone((d) => ({ count: d.count - 1, good: d.good - (undo.passed ? 1 : 0) }));
    setQueue(undo.queue); setTotal(undo.total); setShown(true); setUndo(null);
  }, [undo, actions]);

  useEffect(() => {
    const onKey = (e) => {
      if (editing || e.metaKey || e.ctrlKey || e.altKey) return;
      // Holding a key must never grade cards you have not seen.
      if (e.repeat) { if (e.key === " " || e.key === "Enter") e.preventDefault(); return; }
      if (e.target instanceof HTMLElement && e.target.closest("textarea,input,dialog")) return;
      if (e.key === "Escape") return nav(deckId === "all" ? "/" : `/decks/${deckId}`);
      if (e.key.toLowerCase() === "u") return doUndo();
      if (!current) return;
      if (e.key.toLowerCase() === "e") { e.preventDefault(); return setEditing(true); }
      if (!shown && (e.key === " " || e.key === "Enter")) { e.preventDefault(); return setShown(true); }
      if (shown && ["1", "2", "3", "4"].includes(e.key)) { e.preventDefault(); grade(GRADES[+e.key - 1]); }
      else if (shown && e.key === " ") { e.preventDefault(); grade("good"); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [current, shown, grade, doUndo, nav, deckId, editing]);

  const exit = deckId === "all" ? "/" : `/decks/${deckId}`;
  const title = deckId === "all" ? "All decks" : deck?.name || "Review";
  const finished = Math.min(100, total ? ((total - queue.length) / total) * 100 : 100);
  const deckCards = useMemo(() => (deckId === "all" ? cards : cards.filter((c) => c.deckId === deckId)), [cards, deckId]);

  return (
    <div className="review">
      <header className="review-top">
        <Link to={exit} className="btn small" aria-label="Exit review">✕</Link>
        <div className="progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(finished)}><div style={{ width: finished + "%" }} /></div>
        <span className="muted small count">{queue.length} left</span>
      </header>

      {current ? (
        <>
          <div className="stage">
            <p className="muted small deck-name">{deckId === "all" ? decks.find((d) => d.id === current.deckId)?.name : title}</p>
            <div className="flash" onClick={() => !shown && setShown(true)}>
              <p className="front">{current.question}</p>
              {shown && <><hr /><p className="back">{current.answer}</p></>}
            </div>
            <div className="row quiet">
              <button className="link small" onClick={() => setEditing(true)}>Edit</button>
              {undo && <button className="link small" onClick={doUndo}>Undo last</button>}
            </div>
          </div>
          <div className="answer-bar">
            {!shown ? <button id="reveal" className="btn primary reveal" onClick={() => setShown(true)}>Show answer <kbd className="hint">Space</kbd></button> : (
              <div className="grades" role="group" aria-label="How well did you remember?">
                {GRADES.map((g, i) => (
                  <button key={g} ref={g === "good" ? first : null} className={"grade " + g} onClick={() => grade(g)}>
                    <b>{LABEL[g]}</b><span>{preview(current, g)}</span><kbd className="hint">{i + 1}</kbd>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="finish">
          <h1>{done.count ? "Session complete" : "Nothing due"}</h1>
          {done.count > 0 ? <p className="lead">You reviewed {done.count} {done.count === 1 ? "card" : "cards"} and remembered {Math.round((done.good / done.count) * 100)}%.</p> : <p className="lead">All caught up here.</p>}
          <NextUp cards={deckCards} />
          <div className="row center-row">
            <Link to={exit} className="btn primary big">Done</Link>
            {undo && <button className="btn big" onClick={doUndo}>Undo last</button>}
          </div>
        </div>
      )}

      {editing && current && <Dialog title="Edit card" onClose={() => setEditing(false)}><CardForm initial={current} submitLabel="Save" onCancel={() => setEditing(false)} onSubmit={(v) => { actions.updateCard(current.id, v); setEditing(false); }} /></Dialog>}
      <Toast />
    </div>
  );
}

function NextUp({ cards }) {
  const days = forecast(cards, 60); let i = 1; while (i < days.length && !days[i]) i++;
  if (i >= days.length) return null;
  return <p className="muted">Next up: {days[i]} {days[i] === 1 ? "card" : "cards"} {i === 1 ? "tomorrow" : `in ${formatInterval(i)}`}.</p>;
}
