"""Client for the Murmur site (src/app/api/*). The agent only reads and suggests; humans act in the UI."""
import os

import httpx

BASE = os.environ.get("MURMUR_URL", "https://agent-on-a-leash-gqbk6jnvi-coolio2.vercel.app").rstrip("/")
BUSINESS = os.environ.get("MURMUR_HANDLE", "june")  # the SME's account
TOKEN = os.environ.get("AGENT_TOKEN", "")

http = httpx.Client(base_url=BASE, timeout=20,
                    headers={"Authorization": f"Bearer {TOKEN}"} if TOKEN else {})


def comments() -> list[dict]:
    """Comments on the business's posts that have no AI suggestion yet."""
    items = []
    for p in http.get("/api/posts", params={"author": BUSINESS, "limit": 50}).json()["items"]:
        if not p["replyCount"]:
            continue
        done = {s["replyId"] for s in http.get(f"/api/posts/{p['id']}/suggestions").json()["items"]}
        for r in http.get(f"/api/posts/{p['id']}/replies").json()["items"]:
            if r["author"]["handle"] == BUSINESS or r["id"] in done:
                continue
            items.append({"id": r["id"], "kind": "review" if p["topic"] == "reviews" else "comment",
                          "business": p["author"]["name"], "author": r["author"]["name"], "text": r["body"]})
    return items


def suggest(reply_id: int, action: dict, decision: str, rule: str) -> None:
    http.post("/api/suggestions", json={
        "replyId": reply_id, "action": action["type"], "body": action.get("text", ""),
        "reason": action.get("reason", ""), "decision": decision, "rule": rule,
    }).raise_for_status()
