/**
 * Where the business's content comes from. Add a real API sync per source later.
 * kind "message" = private messages from an IM app or a platform's DMs; each such source has one
 * channel post that its messages attach to.
 */
export const SOURCES = [
  { id: "google", label: "Google reviews", kind: "review" },
  { id: "instagram", label: "Instagram", kind: "comment" },
  { id: "facebook", label: "Facebook", kind: "comment" },
  { id: "instagram_dm", label: "Instagram DMs", kind: "message" },
  { id: "messenger", label: "Messenger", kind: "message" },
  { id: "whatsapp", label: "WhatsApp", kind: "message" },
] as const;

export type SourceId = (typeof SOURCES)[number]["id"];

export function isSource(value: unknown): value is SourceId {
  return SOURCES.some((s) => s.id === value);
}

export function sourceLabel(id: string) {
  return SOURCES.find((s) => s.id === id)?.label ?? id;
}

export function sourceKind(id: string): "review" | "comment" | "message" {
  return SOURCES.find((s) => s.id === id)?.kind ?? "comment";
}
