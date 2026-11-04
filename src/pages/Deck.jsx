import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useApp } from "../AppData";
import Dialog, { Confirm } from "../components/Dialog";
import CardForm from "../components/CardForm";
import { formatInterval, isDue, isNew, normalize } from "../lib/schedule";
import { parseCards, toCsv } from "../lib/transfer";
import { download, safeName } from "../lib/download";

const dueLabel = (c) => { if (isNew(c)) return "New"; if (isDue(c)) return "Due now"; const days = Math.ceil((new Date(c.due) - Date.now()) / 86400000); return days <= 0 ? "Later today" : "In " + formatInterval(days); };

export default function Deck() {
  const { deckId } = useParams(), nav = useNavigate();
  const { decks, cards, actions, notify } = useApp();
  const deck = decks.find((d) => d.id === deckId);
  const [q, setQ] = useState(""), [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null), [removing, setRemoving] = useState(null), [dlg, setDlg] = useState(null);
  const [name, setName] = useState(deck?.name || ""), [paste, setPaste] = useState("");
  const dc = useMemo(() => cards.filter((c) => c.deckId === deckId), [cards, deckId]);
  const shown = useMemo(() => { const w = q.trim().toLowerCase(); return dc.filter((c) => (filter === "all" || (filter === "due" && isDue(c)) || (filter === "new" && isNew(c))) && (!w || (c.question || "").toLowerCase().includes(w) || (c.answer || "").toLowerCase().includes(w))); }, [dc, q, filter]);
  if (!deck) return <Navigate to="/" replace />;
  const due = dc.filter((c) => isDue(c)).length;
  const parsed = paste ? parseCards(paste) : { cards: [], skipped: 0 };
  const readFile = async (e) => { const f = e.target.files[0]; if (f) setPaste(await f.text()); e.target.value = ""; };

  return (
    <div className="stack gap">
      <div className="deck-head">
        <div><Link to="/" className="muted small">← All decks</Link><h1>{deck.name || "Untitled deck"}</h1><p className="muted small">{dc.length} {dc.length === 1 ? "card" : "cards"} · {due} due</p></div>
        {due > 0 && <Link to={`/review/${deckId}`} className="btn primary big">Review {due}</Link>}
      </div>

      <section className="panel"><h2 className="label">Add a card</h2><CardForm submitLabel="Add card" keepOpen onSubmit={(c) => actions.addCards(deckId, [c])} /><p className="muted small">Tip: press Ctrl or ⌘ + Enter to add quickly.</p></section>

      <section>
        <div className="row wrap between">
          <input type="search" className="grow" aria-label="Search cards" placeholder="Search this deck" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg" role="group" aria-label="Filter cards">
            {[["all", "All"], ["due", "Due"], ["new", "New"]].map(([k, l]) => <button key={k} className={"btn small" + (filter === k ? " on" : "")} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
        </div>
        {shown.length === 0 && <p className="empty muted">{dc.length ? "No cards match." : "No cards yet. Add your first one above."}</p>}
        <ul className="cards">
          {shown.map((c) => (
            <li key={c.id} className="card-row">
              <div className="card-text"><p className="q">{c.question}</p><p className="a">{c.answer}</p><p className="meta"><span className={isDue(c) ? "tag hot" : "tag"}>{dueLabel(c)}</span>{normalize(c).lapses > 0 && <span className="muted"> · forgotten {normalize(c).lapses}×</span>}</p></div>
              <div className="row"><button className="btn small" onClick={() => setEditing(c)}>Edit</button><button className="btn small" onClick={() => setRemoving(c)}>Delete</button></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="row wrap">
        <button className="btn small" onClick={() => setDlg("import")}>Import</button>
        <button className="btn small" disabled={!dc.length} onClick={() => download(safeName(deck.name) + ".csv", toCsv(dc), "text/csv")}>Export CSV</button>
        <button className="btn small" onClick={() => { setName(deck.name); setDlg("rename"); }}>Rename</button>
        <button className="btn small" onClick={() => setDlg("delete")}>Delete deck</button>
      </section>

      {editing && <Dialog title="Edit card" onClose={() => setEditing(null)}><CardForm initial={editing} submitLabel="Save" onCancel={() => setEditing(null)} onSubmit={(v) => { actions.updateCard(editing.id, v); setEditing(null); }} /></Dialog>}
      {removing && <Confirm title="Delete this card?" body={removing.question} action="Delete card" onClose={() => setRemoving(null)} onConfirm={() => { actions.deleteCard(removing.id); setRemoving(null); notify("Card deleted."); }} />}
      {dlg === "delete" && <Confirm title={`Delete "${deck.name}"?`} body={`This permanently deletes the deck and its ${dc.length} ${dc.length === 1 ? "card" : "cards"}. Export first if you might want them.`} action="Delete deck" onClose={() => setDlg(null)} onConfirm={() => { actions.deleteDeck(deckId); nav("/"); notify("Deck deleted."); }} />}
      {dlg === "rename" && <Dialog title="Rename deck" onClose={() => setDlg(null)}><form className="stack" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { actions.renameDeck(deckId, name.trim()); setDlg(null); } }}><label className="field">Name<input value={name} autoFocus maxLength={120} onChange={(e) => setName(e.target.value)} /></label><div className="row end"><button type="button" className="btn" onClick={() => setDlg(null)}>Cancel</button><button className="btn primary" disabled={!name.trim()}>Save</button></div></form></Dialog>}
      {dlg === "import" && (
        <Dialog title="Import cards" onClose={() => { setDlg(null); setPaste(""); }}>
          <p className="small muted">Paste one card per line as question, then a tab or comma, then answer. Anki's text export works.</p>
          <label className="field">Cards<textarea rows={7} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Capital of Japan\tTokyo\n\"Largest planet\",Jupiter"} /></label>
          <label className="btn small file">Choose a file<input type="file" accept=".txt,.csv,.tsv,text/plain,text/csv" onChange={readFile} /></label>
          <p className="small" role="status">{paste ? `${parsed.cards.length} cards ready${parsed.skipped ? `, ${parsed.skipped} lines skipped` : ""}.` : ""}</p>
          <div className="row end"><button className="btn" onClick={() => { setDlg(null); setPaste(""); }}>Cancel</button><button className="btn primary" disabled={!parsed.cards.length} onClick={() => { actions.addCards(deckId, parsed.cards); notify(`Imported ${parsed.cards.length} cards.`); setPaste(""); setDlg(null); }}>Import</button></div>
        </Dialog>
      )}
    </div>
  );
}
