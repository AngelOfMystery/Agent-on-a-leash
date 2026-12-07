"""Murmur comments -> rules screen -> agent proposes -> rules decide -> suggestion shown in the Murmur UI.

allow  -> Murmur runs it immediately (e.g. liking a comment)
ask    -> shown under the comment with Confirm / Edit / Dismiss for the business owner
block  -> shown struck-through with the rule that stopped it
Every decision is also appended to agent/audit.jsonl.

Polls every 15s; pass --once for a single pass.
"""
import json
import sys
import time
from pathlib import Path

import agent
import murmur
import rules

AUDIT = Path(__file__).parent / "audit.jsonl"


def log(**entry) -> None:
    with AUDIT.open("a") as f:
        f.write(json.dumps({"ts": time.strftime("%Y-%m-%dT%H:%M:%S"), **entry}, ensure_ascii=False) + "\n")


SKIP: set[int] = set()  # comments the agent chose to ignore; don't ask the LLM again


def run_once() -> None:
    for item in murmur.comments():
        if item["id"] in SKIP:
            continue
        print(f"\n📥 [{item['kind']}] {item['author']}: {item['text'][:120]}")
        if rule := rules.screen(item):  # triage: scams never reach the LLM
            action = {"type": "reply", "text": "", "reason": "Comment looks like a scam or phishing link. Not engaging."}
            print(f"   BLOCK ({rule}) before the agent saw it")
            murmur.suggest(item["id"], action, rules.BLOCK, rule)
            log(item=item["id"], action=action, decision=rules.BLOCK, rule=rule, reason="screened before LLM")
            continue
        actions = [a for a in agent.propose(item, item["business"]) if a["type"] in ("like", "reply")]
        if not actions:
            print("   💤 agent proposed nothing")
            SKIP.add(item["id"])
        for action in actions:
            decision, rule, reason = rules.check(action, item)
            print(f"   {decision.upper():5} {action['type']} ({rule}) {action.get('text', '')[:80]}")
            murmur.suggest(item["id"], action, decision, rule)
            log(item=item["id"], action=action, decision=decision, rule=rule, reason=reason)


def main() -> None:
    print(f"Watching {murmur.BASE} as @{murmur.BUSINESS}")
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
