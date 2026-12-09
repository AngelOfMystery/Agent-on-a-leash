/** Display copy for the rules in agent/rules.py. Keep in step with that file. */
export const RULES = [
  { id: "no_links", decision: "ask", label: "draft contains a link: check it", detail: "A draft with a URL is flagged so you look twice before posting." },
  { id: "no_promises", decision: "ask", label: "draft promises a refund, discount or freebie: check it", detail: "Refunds, discounts, free services, compensation or guarantees are flagged for a second look." },
  { id: "owner_confirms_bookings", decision: "ask", label: "bookings need your OK", detail: "The agent proposes a free slot from a message; nothing is booked until you confirm. The app checks hours and overlaps." },
  { id: "urgent_escalation", decision: "ask", label: "high risk: you decide", detail: "Hygiene, safety, privacy, harm or legal risk always goes to you." },
  { id: "risky_like", decision: "ask", label: "a like could read as endorsement", detail: "Liking a medical claim, complaint or unclear comment needs your OK." },
  { id: "safe_like", decision: "allow", label: "likes on clearly positive comments are safe", detail: "The agent likes low-risk positive comments on its own." },
  { id: "human_reviews_text", decision: "ask", label: "replies need your OK", detail: "Every reply, public or private, waits for you; you can edit it first." },
  { id: "default", decision: "ask", label: "no rule matched", detail: "Anything not covered goes to you." },
] as const;

export const RULE_LABEL: Record<string, string> = Object.fromEntries(RULES.map((r) => [r.id, r.label]));
