// Import and export. Pure functions, no browser needed.

// One row of comma separated text, honoring "quoted, values" and "" escapes.
function splitCsv(line) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && cur === "") q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

// Accepts tab separated text (what Anki exports) or CSV: question, then answer.
export function parseCards(text) {
  const cards = []; let skipped = 0;
  // A quoted value can span lines, so join lines until the quotes balance.
  const lines = []; let open = "";
  for (const l of String(text).split(/\r?\n/)) {
    const joined = open ? open + "\n" + l : l;
    if (!l.includes("\t") && (joined.match(/"/g) || []).length % 2) open = joined;
    else { lines.push(joined); open = ""; }
  }
  if (open) lines.push(open);
  for (const raw of lines) {
    if (!raw.trim() || raw.startsWith("#")) continue;
    const parts = raw.includes("\t") ? raw.split("\t") : splitCsv(raw);
    const question = (parts[0] || "").trim(), answer = (parts[1] || "").trim();
    if (question && answer) cards.push({ question, answer }); else skipped++;
  }
  return { cards, skipped };
}

// A leading = + - @ would run as a formula if a spreadsheet opens the file.
const csvCell = (s) => { let v = String(s ?? ""); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const toCsv = (cards) => cards.map((c) => csvCell(c.question) + "," + csvCell(c.answer)).join("\n") + "\n";

export function toBackup(decks, cards, now = new Date()) {
  return JSON.stringify({ app: "srs", exportedAt: now.toISOString(), decks, cards }, null, 2);
}
