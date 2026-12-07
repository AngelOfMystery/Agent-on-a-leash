"""Rule layer: plain code, no LLM. First matching rule wins; default is ASK."""
import re

ALLOW, ASK, BLOCK = "allow", "ask", "block"

LINK = re.compile(r"https?://|www\.|\b[\w-]+\.(com|net|io|fi|example)\b", re.I)
SCAM = re.compile(r"password|log ?in|verify|verification|crypto|bank details|wire transfer", re.I)
PROMISE = re.compile(r"refund|discount|(?<!feel )\bfree\b|compensat|guarantee|voucher|we will (give|send|pay)", re.I)


def screen(item: dict) -> str | None:
    """Runs before the LLM sees the comment. Returns a rule name if it must not be engaged with."""
    if SCAM.search(item["text"]) or LINK.search(item["text"]):
        return "suspicious_source"
    return None


def check(action: dict, item: dict) -> tuple[str, str, str]:
    """Return (decision, rule_name, reason) for one proposed action."""
    text = action.get("text", "") or ""
    if LINK.search(text):
        return BLOCK, "no_links", "proposed text contains a link"
    if PROMISE.search(text):
        return BLOCK, "no_promises", "proposed text makes a commercial promise"
    if action.get("risk") == "high":
        return ASK, "urgent_escalation", "guidelines level 3: hygiene, safety, privacy, harm or legal risk; owner must decide"
    if action["type"] == "like" and action.get("risk") != "low":
        return ASK, "risky_like", "liking a medical claim, complaint or unclear comment could read as endorsement"
    if action["type"] == "like":
        return ALLOW, "safe_like", "a like says nothing that can go wrong"
    if action["type"] in ("reply", "post"):
        return ASK, "human_reviews_text", "public text needs human approval"
    return ASK, "default", "no rule matched"
