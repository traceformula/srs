export function download(filename, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const safeName = (s) => (String(s).replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "deck").slice(0, 60);
