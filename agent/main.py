"""Murmur feed -> agent proposes -> rules decide -> allow / ask human / block -> audit log.

Dry run by default (nothing is written to the site). Pass --live to really like/reply/post.
"""
import json
import sys
import time
from pathlib import Path

import agent
import murmur
import rules

HERE = Path(__file__).parent
AUDIT = HERE / "audit.jsonl"
SEEN = HERE / "seen.json"  # item ids already handled; likes are toggles, so never redo them
LIVE = "--live" in sys.argv


def execute(action: dict, item: dict) -> None:
    tag = "EXECUTED" if LIVE else "DRY-RUN"
    print(f"   ✅ {tag} {action['type']} on {item['id']}: {action.get('text', '')}")
    if not LIVE:
        return
    if action["type"] == "like":
        murmur.like(item["post_id"])
    elif action["type"] == "reply":
        murmur.reply(item["post_id"], action["text"])
    elif action["type"] == "post":
        murmur.post(action["text"])


def ask_human(action: dict) -> str:
    print(f"   ❓ {action['type']} on {action['target']}: {action.get('text', '')}")
    ans = input("      approve? [y]es / [n]o / [e]dit: ").strip().lower()
    if ans.startswith("e"):
        action["text"] = input("      new text: ")
        return "edited"
    return "approved" if ans.startswith("y") else "rejected"


def log(**entry) -> None:
    with AUDIT.open("a") as f:
        f.write(json.dumps({"ts": time.strftime("%Y-%m-%dT%H:%M:%S"), "live": LIVE, **entry}, ensure_ascii=False) + "\n")


def main() -> None:
    business = murmur.login()["name"]
    seen = set(json.loads(SEEN.read_text())) if SEEN.exists() else set()
    print(f"Acting as {business} on {murmur.BASE} ({'LIVE' if LIVE else 'dry run'})")

    for item in murmur.feed():
        if item["id"] in seen:
            continue
        print(f"\n📥 [{item['kind']}] {item['author']}: {item['text'][:200]}")
        actions = agent.propose(item, business)
        if not actions:
            print("   💤 agent proposed nothing")
            log(item=item["id"], action=None, decision="none", rule=None, reason="agent proposed no action", human=None)
        for action in actions:
            decision, rule, reason = rules.check(action, item)
            human = None
            if decision == rules.ALLOW:
                execute(action, item)
            elif decision == rules.ASK:
                human = ask_human(action)
                if human in ("approved", "edited"):
                    execute(action, item)
            else:
                print(f"   ⛔ BLOCKED {action['type']} ({rule}): {action.get('text', '')}")
            log(item=item["id"], action=action, decision=decision, rule=rule, reason=reason, human=human)
        if LIVE:
            seen.add(item["id"])
            SEEN.write_text(json.dumps(sorted(seen)))


if __name__ == "__main__":
    main()
