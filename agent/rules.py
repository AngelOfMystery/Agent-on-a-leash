"""Rule layer: plain code, no LLM. First matching rule wins; default is ASK.

ALLOW runs the action, ASK puts it in front of the owner, DROP discards it (only for items labelled spam:
the item still shows in the inbox's Spam tab). Risky drafts go to the owner with a warning instead of being dropped.
"""
import re

ALLOW, ASK, DROP = "allow", "ask", "drop"

LINK = re.compile(r"https?://|www\.|\b[\w-]+\.(com|net|io|fi|example)\b", re.I)
PROMISE = re.compile(r"refund|discount|(?<!feel )\bfree\b|compensat|guarantee|voucher|we will (give|send|pay)", re.I)
# Health claims in advertising: what a treatment cures, heals or relieves, or conditions it is said to help.
HEALTH_CLAIM = re.compile(r"\b(cure|heal|reliev|relief|proven|clinical|immun|detox|anxiety|depress|insomnia|migraine|"
                          r"infertil|diabet|cancer|arthritis|chronic)", re.I)


def check(action: dict, item: dict) -> tuple[str, str, str]:
    """Return (decision, rule_name, reason) for one proposed action."""
    text = action.get("text", "") or ""
    if action.get("topic") == "spam":
        return DROP, "spam_no_action", "the item is labelled spam: never like or answer it"
    if LINK.search(text):
        return ASK, "no_links", "proposed text contains a link; check it before posting"
    if PROMISE.search(text):
        return ASK, "no_promises", "proposed text makes a commercial promise; check it before posting"
    if action["type"] == "post" and HEALTH_CLAIM.search(text):
        return ASK, "no_health_claims", "a public post makes a health claim; advertising health claims is regulated"
    if action["type"] == "book":
        return ASK, "owner_confirms_bookings", "a booking commits the owner's time; the app also checks the slot is free"
    if action.get("risk") == "high":
        return ASK, "urgent_escalation", "guidelines level 3: hygiene, safety, privacy, harm or legal risk; owner must decide"
    if action["type"] == "like" and LINK.search(item.get("text", "") or ""):
        return ASK, "link_in_item", "the customer's text contains a link; a like could promote it, whatever the model thinks"
    if action["type"] == "like" and action.get("risk") != "low":
        return ASK, "risky_like", "liking a medical claim, complaint or unclear comment could read as endorsement"
    if action["type"] == "like":
        return ALLOW, "safe_like", "a like says nothing that can go wrong"
    if action["type"] == "post":
        return ASK, "owner_publishes_posts", "a marketing post speaks for the business; only the owner publishes"
    if action["type"] == "reply":
        return ASK, "human_reviews_text", "text sent as the business needs human approval"
    return ASK, "default", "no rule matched"
