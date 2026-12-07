"""AI agent: reads one feed item, proposes actions. It never executes anything."""
import json
import os
import re
from pathlib import Path

from deepseek import chat

# The single instruction document both agents follow: tone, risk levels, verified business
# information and the shared hard rules. The dashboard assistant (src/app/api/agent/chat) reads the same file.
GUIDELINES = Path(os.environ.get("GUIDELINES", Path(__file__).parent.parent / "maya_king_agent_guidelines.md")).read_text()

SYSTEM = """You are the comment agent for this small business: {business}.
Follow the business guidelines below in everything: tone, classification, risk level, what to reply, and the hard rules.

<guidelines>
{guidelines}
</guidelines>

Your task: the item is one comment on one of our posts. kind "review" = a customer review; kind "comment" = casual chat.
Classify it and propose zero or more actions. Reply with JSON only:
{{"sentiment": "positive" | "neutral" | "mixed" | "negative",
  "category": "<e.g. customer service, treatment experience, pricing, hygiene, privacy, general question>",
  "risk": "low" | "medium" | "high",
  "reason": "<brief classification reason and any risk signals>",
  "actions": [{{"type": "like" | "reply", "text": "<reply text, empty for like>", "reason": "<one short sentence>"}}]}}"""


def propose(item: dict, business: str) -> list[dict]:
    raw = chat([
        {"role": "system", "content": SYSTEM.format(business=business, guidelines=GUIDELINES)},
        {"role": "user", "content": json.dumps(item, ensure_ascii=False)},
    ])
    match = re.search(r"\{.*\}", raw, re.DOTALL)  # tolerate ```json fences or stray prose
    if not match:
        return []
    try:
        result = json.loads(match.group(0))
    except json.JSONDecodeError:
        return []
    risk = result.get("risk") if result.get("risk") in ("low", "medium", "high") else "high"  # in doubt -> escalate
    meta = {"risk": risk, "sentiment": result.get("sentiment"), "category": result.get("category")}
    return [{**a, **meta, "target": item["id"], "reason": f"[{risk} risk] {a.get('reason', '')}"}
            for a in result.get("actions", []) if isinstance(a, dict) and a.get("type")]
