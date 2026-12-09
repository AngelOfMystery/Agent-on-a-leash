import type { Sentiment, Topic } from "@/lib/feedback";

/** Longest reply the desk stores or sends (agent drafts and the owner's own). The guidelines ask for much shorter. */
export const REPLY_MAX = 1000;

export type Suggestion = {
  id: number;
  replyId: number;
  action: "like" | "reply" | "book";
  body: string;
  reason: string;
  decision: "allow" | "ask";
  rule: string;
  status: "pending" | "done" | "dismissed";
  createdAt: string;
};

export type Person = { name: string; handle: string; accent: string; avatarUrl: string | null };

/** needs-you: waits for the owner · new: the agent has not looked yet · handled: nothing left to do ·
 * spam: the agent labelled it spam and proposed nothing */
export type InteractionState = "needs-you" | "new" | "handled" | "spam";

/** One comment or review on the business's content, with everything the owner needs to act on it. */
export type Interaction = {
  id: number;
  source: string;
  kind: "review" | "comment" | "message";
  author: Person;
  body: string;
  createdAt: string;
  liked: boolean;
  sentiment: Sentiment | null;
  topic: Topic | null;
  /** Google review stars, 1–5; null elsewhere. */
  rating: number | null;
  post: { id: number; body: string };
  answers: { id: number; body: string; createdAt: string }[];
  suggestions: Suggestion[];
  state: InteractionState;
};
