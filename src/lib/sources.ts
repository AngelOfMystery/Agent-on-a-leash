/** The platforms the business's content comes from. Add a real API sync per source later. */
export const SOURCES = [
  { id: "google", label: "Google reviews", kind: "review" },
  { id: "instagram", label: "Instagram", kind: "comment" },
  { id: "facebook", label: "Facebook", kind: "comment" },
] as const;

export type SourceId = (typeof SOURCES)[number]["id"];

export function isSource(value: unknown): value is SourceId {
  return SOURCES.some((s) => s.id === value);
}

export function sourceLabel(id: string) {
  return SOURCES.find((s) => s.id === id)?.label ?? id;
}
