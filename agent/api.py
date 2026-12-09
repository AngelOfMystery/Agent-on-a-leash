"""Client for the review desk (src/app/api/*). The agent only reads and suggests; the owner acts in the inbox."""
import os

import httpx

BASE = os.environ.get("APP_URL", "http://localhost:3000").rstrip("/")
TOKEN = os.environ.get("AGENT_TOKEN", "")

http = httpx.Client(base_url=BASE, timeout=20,
                    headers={"Authorization": f"Bearer {TOKEN}"} if TOKEN else {})


def comments() -> list[dict]:
    """Comments and reviews, from every source, that have no suggestion yet:
    [{id, kind: review|comment, source, business, author, text}]"""
    response = http.get("/api/agent/inbox")
    response.raise_for_status()
    return response.json()["items"]


def suggest(reply_id: int, action: dict, decision: str, rule: str) -> None:
    http.post("/api/suggestions", json={
        "replyId": reply_id, "action": action["type"], "body": action.get("text", ""),
        "reason": action.get("reason", ""), "decision": decision, "rule": rule,
    }).raise_for_status()
