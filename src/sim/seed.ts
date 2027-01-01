/** Everything random in a town follows from its seed: who turns up, the weather, street names, the cards, and what people here like to eat. */
const MOST = 2 ** 31;
/** The seed a player typed. A number is used as it is, and any other words are turned into one. Nothing typed means no seed. */
export function seedFrom(text: string): number | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  if (/^\d+$/.test(t) && Number(t) < MOST) return Number(t);
  let h = 2166136261;
  for (const c of t) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 1;
}
