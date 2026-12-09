"""AI agent: reads one feed item, proposes actions. It never executes anything."""
import json
import os
import re
from pathlib import Path

from deepseek import chat

# The single instruction document both agents follow: tone, risk levels, verified business
# information and the shared hard rules. The dashboard assistant (src/app/api/agent/chat) reads the same file.
GUIDELINES = Path(os.environ.get("GUIDELINES", Path(__file__).parent.parent / "maya_king_agent_guidelines.md")).read_text()
# The shop's facts (hours, prices, location, booking policy). Read on every call so the owner's edits apply at once.
SHOP_INFO = Path(os.environ.get("SHOP_INFO", Path(__file__).parent.parent / "shop_info.md"))

SYSTEM = """You are the comment agent for this small business: {business}.
Follow the business guidelines below in everything: tone, classification, risk level, what to reply, and the hard rules.

<guidelines>
{guidelines}
</guidelines>

<shop_info>
{shop_info}
</shop_info>

<calendar>
{calendar}
</calendar>

Your task: the item is one thing a customer sent us. kind "review" = a public review; kind "comment" = a public
comment on one of our posts; kind "message" = a private message (an IM app or a platform's DMs).
Classify it and propose zero or more actions:
- "like": only for public comments and reviews, never for messages.
- "reply": an answer to the item, using only facts from the guidelines and shop_info.
- "book": only for messages where the customer asks for a specific time. Use the exact service name from the
  Services table and a start time inside one of the free windows in <calendar> that leaves room for the
  service's minutes. Include it together with a reply that offers that time. If the wished time is not free,
  or the treatment or time is unclear, propose no "book" and reply with up to three free options instead.
Reply with JSON only:
{{"sentiment": "positive" | "neutral" | "mixed" | "negative",
  "topic": "treatment" | "hygiene" | "staff" | "price" | "booking" | "location" | "other",
  "risk": "low" | "medium" | "high",
  "reason": "<brief classification reason and any risk signals>",
  "actions": [{{"type": "like" | "reply" | "book", "text": "<reply text, empty for like and book>",
                "service": "<book only: exact service name>", "start": "<book only: YYYY-MM-DDTHH:MM, Helsinki time>",
                "customer": "<book only: the customer's name>", "reason": "<one short sentence>"}}]}}"""


def propose(item: dict, business: str, calendar: dict) -> tuple[dict, list[dict]]:
    """(classification {sentiment, topic}, proposed actions). Both empty when the model's answer is unreadable."""
    system = SYSTEM.format(business=business, guidelines=GUIDELINES, shop_info=SHOP_INFO.read_text(),
                           calendar=json.dumps(calendar, ensure_ascii=False))
    raw = chat([
        {"role": "system", "content": system},
        {"role": "user", "content": json.dumps(item, ensure_ascii=False)},
    ])
    match = re.search(r"\{.*\}", raw, re.DOTALL)  # tolerate ```json fences or stray prose
    if not match:
        return {}, []
    try:
        result = json.loads(match.group(0))
    except json.JSONDecodeError:
        return {}, []
    risk = result.get("risk") if result.get("risk") in ("low", "medium", "high") else "high"  # in doubt -> escalate
    meta = {"risk": risk, "sentiment": result.get("sentiment"), "topic": result.get("topic")}
    return meta, [{**a, **meta, "target": item["id"], "reason": f"[{risk} risk] {a.get('reason', '')}"}
                  for a in result.get("actions", []) if isinstance(a, dict) and a.get("type")]
