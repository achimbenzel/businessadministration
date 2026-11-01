// Chapter numbers in a subject with headings (Überschriften). A heading and the
// chapters below it — up to the next heading — form a group:
//
//   1  Mathematische Grundlagen     1.1  1.2  1.3 …
//   2  Funktionen                   2.1  2.2 …
//
// Without headings the chapters are numbered 1, 2, 3 as before; chapters above
// the first heading keep plain numbers. Used by the subject page and by the
// server (chapter page: "Kapitel 1.4").

const byOrder = (a, b) => a.order - b.order || a.createdAt - b.createdAt;

/** Chapters and headings of one subject as a single list in display order (headings get kind: 'heading'). */
export const mergeByOrder = (chapters, headings) => [
  ...headings.map((h) => ({ ...h, kind: 'heading' })),
  ...chapters,
].sort(byOrder);

/** Adds `number` to every item, and to chapters their `heading` ({ id, title } or null). */
export function numberItems(items) {
  let h = 0; let k = 0; let heading = null;
  return items.map((it) => {
    if (it.kind === 'heading') {
      h += 1; k = 0; heading = it;
      return { ...it, number: String(h) };
    }
    k += 1;
    return { ...it, number: h ? `${h}.${k}` : String(k), heading: heading ? { id: heading.id, title: heading.title } : null };
  });
}
