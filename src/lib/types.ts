export type Suggestion = {
  id: number;
  replyId: number;
  action: "like" | "reply";
  body: string;
  reason: string;
  decision: "allow" | "ask" | "block";
  rule: string;
  status: "pending" | "done" | "dismissed" | "blocked";
  createdAt: string;
};

export type Person = { name: string; handle: string; accent: string; avatarUrl: string | null };

/** needs-you: a suggestion waits for the owner · new: the agent has not looked yet · blocked: a rule stopped it · handled: nothing left to do */
export type InteractionState = "needs-you" | "new" | "blocked" | "handled";

/** One comment or review on the business's content, with everything the owner needs to act on it. */
export type Interaction = {
  id: number;
  source: string;
  author: Person;
  body: string;
  createdAt: string;
  liked: boolean;
  post: { id: number; body: string };
  answers: { id: number; body: string; createdAt: string }[];
  suggestions: Suggestion[];
  state: InteractionState;
};
