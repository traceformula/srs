import { test } from "node:test";
import assert from "node:assert/strict";
import { schedule, normalize, isDue, isNew, buildQueue, forecast, streak, dayKey, preview, formatInterval } from "./schedule.js";
import { parseCards, toCsv } from "./transfer.js";

const NOW = new Date(2026, 10, 4, 15, 30);
const dayOf = (iso) => { const d = new Date(iso); return [d.getFullYear(), d.getMonth(), d.getDate()]; };
const legacy = (o = {}) => ({ deckId: "d", question: "q", answer: "a", interval: 1, ease: 2.5, due: new Date(2026, 10, 1).toISOString(), ...o });

test("a card from the old app reads correctly", () => {
  assert.deepEqual(normalize(legacy()), { interval: 1, ease: 2.5, reps: 0, lapses: 0 });
  assert.equal(normalize(legacy({ interval: 15 })).reps, 2);
  assert.equal(isNew(legacy()), true);
  assert.equal(isNew(legacy({ interval: 15 })), false);
});
test("damaged values fall back safely", () => {
  assert.deepEqual(normalize({ interval: "x", ease: null, reps: -3, lapses: NaN }), { interval: 1, ease: 2.5, reps: 0, lapses: 0 });
  assert.equal(normalize({ ease: 99 }).ease, 3.5);
  assert.equal(normalize({ ease: 0.1 }).ease, 1.3);
  assert.equal(isDue({ due: "garbage" }, NOW), true);
  assert.equal(isDue({}, NOW), true);
});
test("new card learning steps", () => {
  assert.equal(schedule(legacy(), "good", NOW).interval, 1);
  assert.equal(schedule(legacy(), "easy", NOW).interval, 4);
  const one = schedule(legacy(), "good", NOW);
  assert.equal(one.reps, 1);
  assert.equal(schedule({ ...one }, "good", NOW).interval, 6);
});
test("good grows the gap and medium no longer stalls", () => {
  let c = legacy({ interval: 10, reps: 3 }); const seen = [];
  for (let i = 0; i < 6; i++) { c = { ...c, ...schedule(c, "good", NOW) }; seen.push(c.interval); }
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1], seen.join());
  assert.deepEqual(seen.slice(0, 3), [25, 63, 158]);
});
test("hard grows slowly, easy grows fastest, and ordering always holds", () => {
  for (const interval of [1, 2, 3, 5, 10, 40, 300]) for (const ease of [1.3, 2.5, 3.5]) {
    const c = legacy({ interval, ease, reps: 5 });
    const [h, g, e] = ["hard", "good", "easy"].map((x) => schedule(c, x, NOW).interval);
    assert.ok(h > interval && h <= g && g < e, `${interval}/${ease}: ${h},${g},${e}`);
  }
});
test("ease adapts within its limits", () => {
  const c = legacy({ reps: 3, interval: 10 });
  assert.equal(schedule(c, "good", NOW).ease, 2.5);
  assert.equal(schedule(c, "hard", NOW).ease, 2.35);
  assert.equal(schedule(c, "easy", NOW).ease, 2.65);
  assert.equal(schedule(c, "again", NOW).ease, 2.3);
  assert.equal(schedule(legacy({ ease: 1.3, reps: 3 }), "again", NOW).ease, 1.3);
  assert.equal(schedule(legacy({ ease: 3.5, reps: 3 }), "easy", NOW).ease, 3.5);
});
test("again relearns in 10 minutes and counts a lapse only if it was known", () => {
  const known = schedule(legacy({ reps: 4, interval: 30 }), "again", NOW);
  assert.equal(known.interval, 1); assert.equal(known.reps, 0); assert.equal(known.lapses, 1);
  assert.equal(new Date(known.due).getTime(), NOW.getTime() + 600000);
  assert.equal(isDue(known, NOW), false);
  assert.equal(isDue(known, new Date(NOW.getTime() + 600000)), true);
  assert.equal(schedule(legacy(), "again", NOW).lapses, 0);
});
test("cards fall due at the start of their day", () => {
  const r = schedule(legacy({ reps: 3, interval: 10 }), "good", NOW);
  assert.deepEqual(dayOf(r.due), [2026, 10, 29]);
  assert.equal(new Date(r.due).getHours(), 0);
  assert.equal(r.lastReview, NOW.toISOString());
});
test("intervals are capped and unknown grades rejected", () => {
  assert.equal(schedule(legacy({ reps: 9, interval: 36000 }), "easy", NOW).interval, 36500);
  assert.throws(() => schedule(legacy(), "medium", NOW));
});
test("queue puts oldest reviews first, then new cards, and skips future ones", () => {
  const old = legacy({ reps: 2, interval: 5, lastReview: "x", due: new Date(2026, 9, 1).toISOString(), id: "old" });
  const mid = legacy({ reps: 2, interval: 5, lastReview: "x", due: new Date(2026, 10, 2).toISOString(), id: "mid" });
  const fresh = legacy({ id: "new" }), later = legacy({ reps: 2, interval: 5, due: new Date(2026, 11, 2).toISOString(), id: "later" });
  assert.deepEqual(buildQueue([fresh, later, mid, old], NOW).map((c) => c.id), ["old", "mid", "new"]);
});
test("forecast counts overdue today and ignores the far future", () => {
  const f = forecast([legacy(), legacy({ due: new Date(2026, 10, 6, 1).toISOString() }), legacy({ due: new Date(2027, 5, 1).toISOString() })], 7, NOW);
  assert.deepEqual(f, [1, 0, 1, 0, 0, 0, 0]);
});
test("streak counts back from today, or from yesterday", () => {
  const d = (n) => dayKey(new Date(2026, 10, 4 - n));
  assert.equal(streak({ [d(0)]: { count: 3 }, [d(1)]: { count: 1 }, [d(3)]: { count: 1 } }, NOW), 2);
  assert.equal(streak({ [d(1)]: { count: 1 }, [d(2)]: { count: 1 } }, NOW), 2);
  assert.equal(streak({ [d(2)]: { count: 1 } }, NOW), 0);
  assert.equal(streak({}, NOW), 0);
});
test("day boundaries survive month ends", () => {
  const r = schedule(legacy({ reps: 3, interval: 2, ease: 1.3 }), "good", new Date(2026, 11, 31, 23, 50));
  assert.deepEqual(dayOf(r.due), [2027, 0, 3]);
});
test("labels", () => {
  assert.equal(preview(legacy(), "again", NOW), "10 min");
  assert.equal(preview(legacy(), "good", NOW), "1 day");
  assert.equal(formatInterval(6), "6 days");
  assert.equal(formatInterval(90), "3 mo");
  assert.equal(formatInterval(730), "2 yr");
});
test("import reads tabs and CSV, and reports what it skips", () => {
  const r = parseCards('a\tb\n"x, y",z\n\n# note\nonly one\n"say ""hi""",ok\ntab\twith, comma\n');
  assert.deepEqual(r.cards, [{ question: "a", answer: "b" }, { question: "x, y", answer: "z" }, { question: 'say "hi"', answer: "ok" }, { question: "tab", answer: "with, comma" }]);
  assert.equal(r.skipped, 1);
});
test("CSV export round trips, and neutralizes spreadsheet formulas", () => {
  const cards = [{ question: 'has "quotes", commas', answer: "plain" }];
  assert.deepEqual(parseCards(toCsv(cards)).cards, cards);
  assert.ok(toCsv([{ question: "=1+1", answer: "@x" }]).startsWith("'=1+1,'@x"));
});
test("multi-line answers survive export and import", () => {
  const cards = [{ question: "two\nlines", answer: "line one\nline \"two\", end" }, { question: "next", answer: "card" }];
  assert.deepEqual(parseCards(toCsv(cards)).cards, cards);
});
