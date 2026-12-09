/** Display copy for the rules in agent/rules.py. Keep in step with that file. */
export const RULES = [
  { id: "suspicious_source", decision: "block", label: "comment looks like a scam or phishing link", detail: "Scam signals or links in the comment: blocked before the agent even sees it." },
  { id: "no_links", decision: "block", label: "proposed text contains a link", detail: "Never publish a reply that contains a URL." },
  { id: "no_promises", decision: "block", label: "promises a refund, discount or freebie", detail: "No refunds, discounts, free services, compensation or guarantees in public." },
  { id: "urgent_escalation", decision: "ask", label: "high risk: you decide", detail: "Hygiene, safety, privacy, harm or legal risk always goes to you." },
  { id: "risky_like", decision: "ask", label: "a like could read as endorsement", detail: "Liking a medical claim, complaint or unclear comment needs your OK." },
  { id: "safe_like", decision: "allow", label: "likes on clearly positive comments are safe", detail: "The agent likes low-risk positive comments on its own." },
  { id: "human_reviews_text", decision: "ask", label: "public text needs your OK", detail: "Every reply waits for you; you can edit it first." },
  { id: "default", decision: "ask", label: "no rule matched", detail: "Anything not covered goes to you." },
] as const;

export const RULE_LABEL: Record<string, string> = Object.fromEntries(RULES.map((r) => [r.id, r.label]));
