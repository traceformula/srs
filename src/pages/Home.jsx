import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../AppData";
import { buildQueue, dayKey, forecast, isDue, isNew, streak } from "../lib/schedule";
import { download } from "../lib/download";
import { toBackup } from "../lib/transfer";

function Forecast({ cards }) {
  const days = useMemo(() => forecast(cards, 14), [cards]), max = Math.max(1, ...days);
  const label = (i) => { if (i === 0) return "Today"; if (i === 1) return "Tomorrow"; const d = new Date(); d.setDate(d.getDate() + i); return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
  return (
    <div className="forecast" role="img" aria-label={`Cards due over the next 14 days. Today ${days[0]}, tomorrow ${days[1]}.`}>
      {days.map((n, i) => (
        <div className="bar-wrap" key={i} title={`${label(i)}: ${n}`}>
          <span className="bar-n">{n || ""}</span>
          <div className={"bar" + (i === 0 ? " today" : "")} style={{ height: `${n ? Math.max(6, (n / max) * 100) : 2}%` }} />
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { decks, cards, allCards, stats, mode, actions, notify } = useApp();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [localCount, setLocalCount] = useState(() => (mode === "cloud" ? actions.localDataCount() : 0));
  const [moving, setMoving] = useState(false);
  const dueAll = useMemo(() => buildQueue(cards).length, [cards]);
  const today = stats[dayKey()]?.count || 0, run = useMemo(() => streak(stats), [stats]);

  const add = (e) => { e.preventDefault(); const n = name.trim(); if (!n) return; const d = actions.addDeck(n); setName(""); nav(`/decks/${d.id}`); };
  const move = async () => { setMoving(true); try { const n = await actions.moveLocalToAccount(); setLocalCount(0); notify(`Moved ${n} cards to your account.`); } catch (e) { console.error(e); notify("Could not move those cards. They are still in this browser."); } setMoving(false); };

  return (
    <div className="stack gap">
      {mode === "local" && <p className="notice">You are in guest mode, so cards stay in this browser only. <button className="link" onClick={actions.signIn}>Sign in</button> to sync them across devices, or <button className="link" onClick={actions.leaveGuest}>go back</button>.</p>}
      {localCount > 0 && <p className="notice">This browser has {localCount} guest cards. <button className="link" disabled={moving} onClick={move}>{moving ? "Moving…" : "Move them to your account"}</button></p>}

      <section className="summary">
        <div>
          <div className="big-num">{dueAll}</div>
          <div className="muted">{dueAll === 1 ? "card due now" : "cards due now"}</div>
          {dueAll > 0 ? <Link to="/review/all" className="btn primary big start">Start review</Link> : <p className="muted small start">{cards.length ? "All caught up. Come back later." : "Create a deck to begin."}</p>}
        </div>
        <dl className="mini">
          <div><dd>{run}</dd><dt>day streak</dt></div>
          <div><dd>{today}</dd><dt>reviewed today</dt></div>
          <div><dd>{cards.length}</dd><dt>total cards</dt></div>
        </dl>
      </section>

      {cards.length > 0 && <section><h2 className="label">Next 14 days</h2><Forecast cards={cards} /></section>}

      <section>
        <h2 className="label">Decks</h2>
        {decks.length === 0 && <div className="empty"><p>No decks yet.</p><button className="btn" onClick={() => { const d = actions.addSample(); nav(`/decks/${d.id}`); }}>Add a sample deck</button></div>}
        <ul className="decks">
          {decks.slice().sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""))).map((d) => {
            const dc = cards.filter((c) => c.deckId === d.id), due = dc.filter((c) => isDue(c)).length, fresh = dc.filter(isNew).length;
            return (
              <li key={d.id} className="deck">
                <Link to={`/decks/${d.id}`} className="deck-main">
                  <b>{d.name || "Untitled deck"}</b>
                  <span className="muted small">{dc.length} {dc.length === 1 ? "card" : "cards"}{fresh ? ` · ${fresh} new` : ""}</span>
                </Link>
                {due > 0 ? <Link to={`/review/${d.id}`} className="btn primary">Review {due}</Link> : <span className="muted small done">{dc.length ? "Done" : "Empty"}</span>}
              </li>
            );
          })}
        </ul>
        <form className="row add-deck" onSubmit={add}>
          <input aria-label="New deck name" placeholder="New deck name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          <button className="btn" disabled={!name.trim()}>Add deck</button>
        </form>
      </section>

      {cards.length > 0 && <p className="muted small"><button className="link" onClick={() => download(`srs-backup-${dayKey()}.json`, toBackup(decks, allCards), "application/json")}>Download a backup of everything</button></p>}
    </div>
  );
}
