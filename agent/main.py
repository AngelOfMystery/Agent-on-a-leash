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

AUDIT = Path(__file__).parent / "audit.jsonl"


def log(**entry) -> None:
    with AUDIT.open("a") as f:
        f.write(json.dumps({"ts": time.strftime("%Y-%m-%dT%H:%M:%S"), **entry}, ensure_ascii=False) + "\n")


SKIP: set[int] = set()  # items the agent chose to ignore or the app refused; don't ask the LLM again

# Private messages get no likes; public comments and reviews cannot be booked from.
ACTIONS = {"message": ("reply", "book"), "comment": ("like", "reply"), "review": ("like", "reply")}


def run_once() -> None:
    queue = api.queue()
    for item in queue["items"]:
        if item["id"] in SKIP:
            continue
        print(f"\n📥 [{item['source']} {item['kind']}] {item['author']}: {item['text'][:120]}")
        allowed = ACTIONS.get(item["kind"], ("reply",))
        meta, proposed = agent.propose(item, item["business"], queue["calendar"])
        try:  # sentiment/topic feed the dashboard charts only
            api.classify(item["id"], meta.get("sentiment"), meta.get("topic"))
            print(f"   🏷️  {meta.get('sentiment')} · {meta.get('topic')}")
        except httpx.HTTPStatusError as exc:
            print(f"   ⚠️ not classified: {exc}")
        if item.get("classifyOnly"):  # handled before classification existed: only backfill the labels
            SKIP.add(item["id"])
            continue
        actions = [a for a in proposed if a["type"] in allowed]
        if not actions:
            print("   💤 agent proposed nothing")
            SKIP.add(item["id"])
        for action in actions:
            decision, rule, reason = rules.check(action, item)
            shown = action.get("text") or f"{action.get('service', '')} {action.get('start', '')}"
            print(f"   {decision.upper():5} {action['type']} ({rule}) {shown[:80]}")
            try:
                api.suggest(item["id"], action, decision, rule)
            except httpx.HTTPStatusError as exc:  # e.g. the slot is not free; the owner still sees the message
                print(f"   ⚠️ refused: {exc}")
                log(item=item["id"], action=action, decision="refused", rule=rule, reason=str(exc))
                SKIP.add(item["id"])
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
