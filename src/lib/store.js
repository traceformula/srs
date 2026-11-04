// Two interchangeable stores: Firestore for signed-in users, the browser for guests.
// Firestore paths and field names are the same ones earlier versions used, so existing
// decks and cards load unchanged. Reviews only add fields; nothing is ever renamed.
import { collection, doc, getDocs, query, where, writeBatch, setDoc, updateDoc, deleteDoc, increment } from "firebase/firestore";
import { db } from "../firebase";

const newCard = (deckId, { question, answer }, now = new Date().toISOString()) => ({ deckId, question, answer, interval: 1, ease: 2.5, due: now, createdAt: now });
const BATCH = 400;

export function firestoreStore(uid) {
  const col = (n) => collection(db, `users/${uid}/${n}`);
  const list = async (n) => (await getDocs(col(n))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const inBatches = async (items, apply) => { for (let i = 0; i < items.length; i += BATCH) { const b = writeBatch(db); items.slice(i, i + BATCH).forEach((x) => apply(b, x)); await b.commit(); } };
  return {
    kind: "cloud",
    async load() {
      const [decks, cards] = await Promise.all([list("decks"), list("cards")]);
      // Stats are extras: a failure here must never block access to decks and cards.
      let stats = {}; try { for (const s of await list("stats")) stats[s.id] = s; } catch { stats = {}; }
      return { decks, cards, stats };
    },
    addDeck(name) { const ref = doc(col("decks")), deck = { name }; return { deck: { id: ref.id, ...deck }, saved: setDoc(ref, deck) }; },
    renameDeck: (id, name) => updateDoc(doc(col("decks"), id), { name }),
    // Asks the server which cards are in the deck, so ones added on another device go too.
    async deleteDeck(id) { const snap = await getDocs(query(col("cards"), where("deckId", "==", id))); await inBatches(snap.docs.map((d) => d.id), (b, c) => b.delete(doc(col("cards"), c))); await deleteDoc(doc(col("decks"), id)); },
    // Reuses the guest ids, so retrying after a failure overwrites instead of duplicating.
    async importLocal({ decks, cards, stats }) {
      const okId = (v) => typeof v === "string" && /^[\w-]{1,128}$/.test(v);
      const known = new Set(decks.filter((d) => okId(d.id)).map((d) => d.id));
      const fields = ["deckId", "question", "answer", "interval", "ease", "due", "reps", "lapses", "lastReview", "createdAt"];
      // Nothing is left behind: a card whose deck is gone goes into a recovery deck.
      const RECOVERED = "guest-recovered";
      const moving = cards.map((c) => (known.has(c.deckId) ? c : { ...c, deckId: RECOVERED }));
      const outDecks = decks.filter((d) => known.has(d.id)).map((d) => ({ id: d.id, name: String(d.name ?? "") }));
      if (moving.some((c) => c.deckId === RECOVERED)) outDecks.push({ id: RECOVERED, name: "Recovered cards" });
      await inBatches(outDecks, (b, d) => b.set(doc(col("decks"), d.id), { name: d.name }));
      await inBatches(moving, (b, c) => b.set(okId(c.id) ? doc(col("cards"), c.id) : doc(col("cards")), Object.fromEntries(fields.filter((k) => c[k] !== undefined).map((k) => [k, c[k]]))));
      try { for (const [day, s] of Object.entries(stats || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(day) && s?.count > 0) await setDoc(doc(col("stats"), day), { count: increment(s.count), good: increment(s.good || 0) }, { merge: true }); } catch (e) { console.warn("Stats not moved", e); }
      return moving.length;
    },
    addCards(deckId, rows) { const cards = rows.map((r) => ({ id: doc(col("cards")).id, ...newCard(deckId, r) })); return { cards, saved: inBatches(cards, (b, { id, ...data }) => b.set(doc(col("cards"), id), data)) }; },
    updateCard: (id, patch) => updateDoc(doc(col("cards"), id), patch),
    deleteCard: (id) => deleteDoc(doc(col("cards"), id)),
    bumpStat: (day, good, delta = 1) => setDoc(doc(col("stats"), day), { count: increment(delta), good: increment(good ? delta : 0) }, { merge: true }),
  };
}

const KEY = "srs.local.v1";
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export function readLocal() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.decks) && Array.isArray(v.cards)) return { decks:v.decks, cards:v.cards, stats:v.stats || {} }; } catch { /* storage unavailable */ } return { decks: [], cards: [], stats: {} }; }
export const clearLocal = () => { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } };

export function localStore() {
  let s = readLocal();
  const save = () => { localStorage.setItem(KEY, JSON.stringify(s)); };
  // Re-read first, so one tab can never overwrite what another tab just saved.
  const run = (fn) => { try { s = readLocal(); fn(); save(); return Promise.resolve(); } catch (e) { return Promise.reject(e); } };
  return {
    kind: "local",
    async load() { s = readLocal(); return { decks: s.decks.slice(), cards: s.cards.slice(), stats: { ...s.stats } }; },
    addDeck(name) { const deck = { id: uuid(), name }; return { deck, saved: run(() => { s.decks.push(deck); }) }; },
    renameDeck: (id, name) => run(() => { s.decks = s.decks.map((d) => (d.id === id ? { ...d, name } : d)); }),
    deleteDeck: (id) => run(() => { s.decks = s.decks.filter((d) => d.id !== id); s.cards = s.cards.filter((c) => c.deckId !== id); }),
    addCards(deckId, rows) { const cards = rows.map((r) => ({ id: uuid(), ...newCard(deckId, r) })); return { cards, saved: run(() => { s.cards.push(...cards); }) }; },
    updateCard: (id, patch) => run(() => { s.cards = s.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)); }),
    deleteCard: (id) => run(() => { s.cards = s.cards.filter((c) => c.id !== id); }),
    bumpStat: (day, good, delta = 1) => run(() => { const d = s.stats[day] || { count: 0, good: 0 }; s.stats[day] = { count: d.count + delta, good: d.good + (good ? delta : 0) }; }),
  };
}

export const SAMPLE = {
  name: "The solar system",
  cards: [
    ["Which planet has a day longer than its year?", "Venus. It rotates in 243 Earth days and orbits in 225."],
    ["How long does sunlight take to reach Earth?", "About 8 minutes 20 seconds."],
    ["Which planet would float in water?", "Saturn. It is less dense than water."],
    ["Which planet spins on its side?", "Uranus, tilted about 98°."],
    ["What share of the solar system's mass is in the Sun?", "About 99.86%."],
    ["Which moon is larger than the planet Mercury?", "Jupiter's moon Ganymede."],
  ].map(([question, answer]) => ({ question, answer })),
};
