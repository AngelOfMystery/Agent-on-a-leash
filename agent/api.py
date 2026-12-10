"""Client for the review desk (src/app/api/*). The agent only reads and suggests; the owner acts in the inbox."""
import os

import httpx

BASE = os.environ.get("APP_URL", "http://localhost:3000").rstrip("/")
TOKEN = os.environ.get("AGENT_TOKEN", "")

http = httpx.Client(base_url=BASE, timeout=20,
                    headers={"Authorization": f"Bearer {TOKEN}"} if TOKEN else {})


def queue() -> dict:
    """Comments, reviews and private messages, from every source, that the agent has not read yet,
    and the shop's free booking slots:
    {items: [{id, kind: review|comment|message, source, business, author, text, classifyOnly, rating?}],
     (only items without labels; classifyOnly: already has suggestions, only needs labels)
     calendar: {now, timezone, free: [{date, weekday, free: ["10:00–12:00", ...]}]},
     examples: [{kind, source, topic?, customer, agentDraft?, sent}]  (replies the owner sent, for style)}"""
    response = http.get("/api/agent/inbox")
    response.raise_for_status()
    return response.json()


def suggest(reply_id: int, action: dict, decision: str, rule: str) -> None:
    """Raises httpx.HTTPStatusError when the app refuses, e.g. a booking slot that is not free."""
    payload = {
        "replyId": reply_id, "action": action["type"], "body": action.get("text", ""),
        "reason": action.get("reason", ""), "decision": decision, "rule": rule,
    }
    if action["type"] == "book":
        payload["booking"] = {k: action.get(k, "") for k in ("service", "start", "customer")}
    response = http.post("/api/suggestions", json=payload)
    if response.is_error:
        try:
            message = response.json().get("error", response.text)
        except ValueError:
            message = response.text
        raise httpx.HTTPStatusError(message, request=response.request, response=response)


def failed(reply_id: int) -> int:
    """No usable answer for this item this tick. Returns the failure count; at 3 the app stops queueing it."""
    response = http.post("/api/agent/failed", json={"replyId": reply_id})
    response.raise_for_status()
    return response.json()["failures"]


def classify(reply_id: int, sentiment: str | None, topic: str | None) -> None:
    """Store the item's sentiment (positive|mixed|neutral|negative) and topic for the dashboard."""
    http.post("/api/agent/classify", json={"replyId": reply_id, "sentiment": sentiment, "topic": topic}).raise_for_status()
