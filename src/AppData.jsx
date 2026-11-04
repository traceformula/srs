import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { auth, loginWithGoogle, logout } from "./firebase";
import { firestoreStore, localStore, readLocal, clearLocal, SAMPLE } from "./lib/store";
import { dayKey } from "./lib/schedule";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
const GUEST = "srs.guest";
const flag = { get: () => { try { return localStorage.getItem(GUEST) === "1"; } catch { return false; } }, set: (v) => { try { v ? localStorage.setItem(GUEST, "1") : localStorage.removeItem(GUEST); } catch { /* storage unavailable */ } } };

export function AppProvider({ children }) {
  const [authed, setAuthed] = useState(undefined); // undefined while checking, null when signed out
  const [guest, setGuest] = useState(flag.get);
  const [data, setData] = useState({ decks: [], cards: [], stats: {} });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [toast, setToast] = useState(null);
  const store = useRef(null), toastTimer = useRef(0);

  const notify = useCallback((text, ms = 4000) => { setToast(text); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), ms); }, []);

  useEffect(() => auth.onAuthStateChanged((u) => setAuthed(u)), []);

  const mode = authed === undefined ? "checking" : authed ? "cloud" : guest ? "local" : "signedOut";

  const reload = useCallback(async () => {
    if (!store.current) return;
    const asked = store.current; // a slow load must not overwrite data after a sign-out or account switch
    setLoading(true); setLoadError(null);
    try { const d = await asked.load(); if (store.current !== asked) return; setData(d); }
    catch (e) { if (store.current !== asked) return; console.error(e); setLoadError("Your cards could not be loaded. Check your connection and try again."); }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (mode === "checking") return;
    if (mode === "signedOut") { store.current = null; setData({ decks: [], cards: [], stats: {} }); setLoading(false); return; }
    store.current = mode === "cloud" ? firestoreStore(authed.uid) : localStore();
    reload();
  }, [mode, authed, reload]);

  // Screens update at once; a failed save is reported and the true state reloaded.
  const persist = useCallback((p) => { Promise.resolve(p).catch((e) => { console.error(e); notify("That change could not be saved. Reloading your cards."); reload(); }); }, [notify, reload]);

  const actions = useMemo(() => ({
    signIn: async () => { try { const u = await loginWithGoogle(); flag.set(false); setGuest(false); return u; } catch (e) { if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") notify(e?.code === "auth/popup-blocked" ? "Your browser blocked the sign-in window. Allow pop-ups and try again." : "Sign-in did not work. Please try again."); } },
    signOut: async () => { await logout(); },
    useGuest: () => { flag.set(true); setGuest(true); },
    leaveGuest: () => { flag.set(false); setGuest(false); },
    addDeck(name) { const { deck, saved } = store.current.addDeck(name); setData((d) => ({ ...d, decks: [...d.decks, deck] })); persist(saved); return deck; },
    renameDeck(id, name) { setData((d) => ({ ...d, decks: d.decks.map((x) => (x.id === id ? { ...x, name } : x)) })); persist(store.current.renameDeck(id, name)); },
    deleteDeck(id) { setData((d) => ({ ...d, decks: d.decks.filter((x) => x.id !== id), cards: d.cards.filter((c) => c.deckId !== id) })); persist(store.current.deleteDeck(id)); },
    addCards(deckId, rows) { const { cards, saved } = store.current.addCards(deckId, rows); setData((d) => ({ ...d, cards: [...d.cards, ...cards] })); persist(saved); return cards; },
    updateCard(id, patch) { setData((d) => ({ ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) })); persist(store.current.updateCard(id, patch)); },
    deleteCard(id) { setData((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) })); persist(store.current.deleteCard(id)); },
    recordReview(good, delta = 1) {
      const day = dayKey();
      setData((d) => { const s = d.stats[day] || { count: 0, good: 0 }; return { ...d, stats: { ...d.stats, [day]: { count: s.count + delta, good: s.good + (good ? delta : 0) } } }; });
      Promise.resolve(store.current.bumpStat(day, good, delta)).catch((e) => console.warn("Stats not saved", e));
    },
    addSample() { const { deck } = store.current.addDeck(SAMPLE.name); setData((d) => ({ ...d, decks: [...d.decks, deck] })); const { cards, saved } = store.current.addCards(deck.id, SAMPLE.cards); setData((d) => ({ ...d, cards: [...d.cards, ...cards] })); persist(saved); return deck; },
    localDataCount: () => { const l = readLocal(); return l.cards.length; },
    async moveLocalToAccount() { const n = await store.current.importLocal(readLocal()); clearLocal(); await reload(); return n; },
    discardLocal: () => clearLocal(),
  }), [notify, persist, reload]);

  // A card whose deck no longer exists stays stored, but is not scheduled or counted.
  const cards = useMemo(() => { const ids = new Set(data.decks.map((d) => d.id)); return data.cards.filter((c) => ids.has(c.deckId)); }, [data.decks, data.cards]);
  const value = { mode, user: authed, ...data, cards, allCards: data.cards, loading, loadError, reload, toast, notify, actions };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
