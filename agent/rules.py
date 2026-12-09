"""Rule layer: plain code, no LLM. First matching rule wins; default is ASK.

Nothing is blocked here: the platforms already filter spam, scams and phishing before a comment
reaches us. Risky drafts go to the owner with a warning instead.
"""
import re

ALLOW, ASK = "allow", "ask"

LINK = re.compile(r"https?://|www\.|\b[\w-]+\.(com|net|io|fi|example)\b", re.I)
PROMISE = re.compile(r"refund|discount|(?<!feel )\bfree\b|compensat|guarantee|voucher|we will (give|send|pay)", re.I)


def check(action: dict, item: dict) -> tuple[str, str, str]:
    """Return (decision, rule_name, reason) for one proposed action."""
    text = action.get("text", "") or ""
    if LINK.search(text):
        return ASK, "no_links", "proposed text contains a link; check it before posting"
    if PROMISE.search(text):
        return ASK, "no_promises", "proposed text makes a commercial promise; check it before posting"
    if action["type"] == "book":
        return ASK, "owner_confirms_bookings", "a booking commits the owner's time; the app also checks the slot is free"
    if action.get("risk") == "high":
        return ASK, "urgent_escalation", "guidelines level 3: hygiene, safety, privacy, harm or legal risk; owner must decide"
    if action["type"] == "like" and action.get("risk") != "low":
        return ASK, "risky_like", "liking a medical claim, complaint or unclear comment could read as endorsement"
    if action["type"] == "like":
        return ALLOW, "safe_like", "a like says nothing that can go wrong"
    if action["type"] in ("reply", "post"):
        return ASK, "human_reviews_text", "text sent as the business needs human approval"
    return ASK, "default", "no rule matched"
