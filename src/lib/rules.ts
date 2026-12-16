/** Display copy for the rules in agent/rules.py, in plain words for the shop owner. Keep in step with that file. */
export const RULES = [
  { id: "spam_no_action", decision: "drop", title: "Spam is ignored", label: "Spam: ignored", detail: "If the assistant marks something as spam, it never likes or answers it. You still find it in the Spam tab." },
  { id: "no_links", decision: "ask", title: "You check links", label: "Has a link: please check", detail: "If a draft contains a web link, it waits for you so you can check the link before anything goes out." },
  { id: "no_promises", decision: "ask", title: "You check promises", label: "Offers a refund or discount: please check", detail: "If a draft offers a refund, discount, free treatment, compensation or a guarantee, it waits for you." },
  { id: "no_health_claims", decision: "ask", title: "You check health claims in posts", label: "Health claim: please check", detail: "If a marketing post says a treatment cures, heals or relieves something, or names a condition, it is flagged for you: health claims in advertising are regulated." },
  { id: "owner_confirms_bookings", decision: "ask", title: "You confirm every booking", label: "Booking: needs your OK", detail: "The assistant can suggest a free time from a customer's message, but nothing is booked until you confirm it. Times outside opening hours, or that clash with another booking, are refused." },
  { id: "urgent_escalation", decision: "ask", title: "Serious issues go to you", label: "Serious issue: you decide", detail: "Anything about hygiene, safety, privacy, injury or legal trouble always waits for you." },
  { id: "link_in_item", decision: "ask", title: "No likes on messages with links", label: "Has a link: like needs your OK", detail: "If a customer's comment contains a web link, a like waits for you, so the shop never promotes a scam by accident." },
  { id: "risky_like", decision: "ask", title: "Careful with likes", label: "Like: needs your OK", detail: "A like can look like you agree. Likes on health claims, complaints or unclear comments wait for you." },
  { id: "safe_like", decision: "allow", title: "Likes on happy comments", label: "Like on a happy comment", detail: "The assistant likes clearly positive, harmless comments and reviews by itself." },
  { id: "human_reviews_text", decision: "ask", title: "You approve every reply", label: "Reply: needs your OK", detail: "No reply or message is sent without you. You can edit it first." },
  { id: "owner_publishes_posts", decision: "ask", title: "You publish every post", label: "Post: needs your OK", detail: "The marketing assistant only drafts posts. Nothing appears on Instagram, Facebook or Google until you publish it, and you can edit it first." },
  { id: "default", decision: "ask", title: "Anything else goes to you", label: "Needs your OK", detail: "If none of the rules above fits, the assistant asks you." },
] as const;

export const RULE_LABEL: Record<string, string> = Object.fromEntries(RULES.map((r) => [r.id, r.label]));

/** allow / ask as the owner reads them. */
export const DECISION_LABEL: Record<string, string> = { allow: "Does it alone", ask: "Asks you", drop: "Ignores it" };
