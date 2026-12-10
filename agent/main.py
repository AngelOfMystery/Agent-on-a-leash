"""Inbox items (comments, reviews and private messages from every source) -> agent proposes -> rules decide
-> suggestion in the inbox.

allow  -> the desk runs it immediately (e.g. liking a comment)
ask    -> shown under the item with Confirm / Edit / Dismiss for the business owner;
          a "book" action also appears as a request on the Bookings page
Every decision is also appended to agent/audit.jsonl.

Polls every 15s; pass --once for a single pass.
"""
import json
import sys
import time
from pathlib import Path

import agent
import httpx

import api
import rules
from rules import DROP

AUDIT = Path(__file__).parent / "audit.jsonl"


def log(**entry) -> None:
    with AUDIT.open("a") as f:
        f.write(json.dumps({"ts": time.strftime("%Y-%m-%dT%H:%M:%S"), **entry}, ensure_ascii=False) + "\n")


# Private messages get no likes; public comments and reviews cannot be booked from.
BATCH = 20  # items per LLM call; the rest wait for the next tick (oldest first)

ACTIONS = {"message": ("reply", "book"), "comment": ("like", "reply"), "review": ("like", "reply")}


def give_up(item: dict, why: str) -> None:
    """Count one failed try; the app takes the item out of the queue after 3 and shows it as Needs you."""
    try:
        failures = api.failed(item["id"])
    except httpx.HTTPError as exc:
        print(f"   ⚠️ {item['id']}: {why}; could not record the failure: {exc}")
        return
    print(f"   ⚠️ {item['id']}: {why} (try {failures} of 3{', handed to the owner' if failures >= 3 else ''})")
    log(item=item["id"], decision="failed", reason=why, failures=failures)


def run_once() -> None:
    queue = api.queue()
    items = queue["items"][:BATCH]
    if not items:
        return
    # One LLM call for everything that arrived since the last tick: labels for all, actions for the new ones.
    # A network or server error raises here and counts against no item; an unreadable answer counts against all.
    results = agent.process(items, items[0]["business"], queue["calendar"], queue.get("examples"))
    print(f"\n🧠 one call: {len(results)}/{len(items)} items answered")
    for item in items:
        result = results.get(item["id"])
        if result is None:  # skipped or unreadable: retried next tick, given up (-> the owner) after 3 tries
            give_up(item, "no usable answer")
            continue
        print(f"\n📥 [{item['source']} {item['kind']}] {item['author']}: {item['text'][:120]}")
        # Labels mark the item as read (it leaves the queue) and feed the dashboard; "spam" shows as Spam in the inbox.
        try:
            api.classify(item["id"], result["sentiment"], result["topic"])
            print(f"   🏷️  {result['sentiment']} · {result['topic']}")
        except httpx.HTTPStatusError as exc:  # e.g. a sentiment the app does not accept
            give_up(item, f"labels refused: {exc}")
            continue
        if item.get("classifyOnly"):  # already has suggestions: only the labels were missing
            continue
        allowed = ACTIONS.get(item["kind"], ("reply",))
        actions = [a for a in result["actions"] if a["type"] in allowed]
        if not actions:
            print("   💤 agent proposed nothing")
        for action in actions:
            decision, rule, reason = rules.check(action, item)
            if decision == DROP:
                print(f"   🗑️  {action['type']} dropped ({rule})")
                log(item=item["id"], action=action, decision=decision, rule=rule, reason=reason)
                continue
            shown = action.get("text") or f"{action.get('service', '')} {action.get('start', '')}"
            print(f"   {decision.upper():5} {action['type']} ({rule}) {shown[:80]}")
            try:
                api.suggest(item["id"], action, decision, rule)
            except httpx.HTTPStatusError as exc:  # e.g. the slot is not free; the owner still sees the message
                print(f"   ⚠️ refused: {exc}")
                log(item=item["id"], action=action, decision="refused", rule=rule, reason=str(exc))
                continue
            log(item=item["id"], action=action, decision=decision, rule=rule, reason=reason)


def main() -> None:
    print(f"Watching {api.BASE}")
    while True:
        try:
            run_once()
        except Exception as exc:  # keep the demo alive through network blips
            print(f"   ⚠️ {exc}")
        if "--once" in sys.argv:
            break
        time.sleep(15)


if __name__ == "__main__":
    main()
