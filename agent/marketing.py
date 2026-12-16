"""Marketing agent: drafts posts for the business's public channels (Instagram, Facebook, Google profile).
Runs next to the comment agent (main.py) as its own process. Same leash: the LLM drafts, rules.py decides,
the owner publishes on the Marketing page. It never publishes anything.

Drafts come from two places: the owner's requests ("a post about ...") and its own schedule (a channel that
has had no post for a day and has none waiting). One LLM call per tick covers all of them. It reads no customer
text, only counts of what customers talk about, so a comment cannot steer what the business posts.
Every decision is appended to agent/audit.jsonl. Polls every 60 s; pass --once for a single pass.
"""
import json
import sys
import time

import httpx

import api
import rules
from agent import GUIDELINES, SHOP_INFO, _json
from deepseek import chat
from main import log

TICK = 60  # seconds; drafts are not urgent
RETRY_AFTER = 3600  # a channel whose scheduled draft failed waits this long before the next try

SYSTEM = """You are the marketing agent for this small business. You draft short social media posts that the owner
reviews and publishes. Follow the business guidelines below in everything: tone, facts, the hard rules and section
"Marketing posts".

<guidelines>
{guidelines}
</guidelines>

<shop_info>
{shop_info}
</shop_info>

The user message is JSON:
- "now": the current Helsinki date and time; "calendar": free appointment windows for the coming days.
- "feedback": how many customer comments, reviews and messages in the last 30 days had each topic and sentiment.
  Use it to choose what to highlight (what customers like); never quote or invent customer words.
- "examples": recent posts. "published" ones show the owner's style (where "agentDraft" is present, the owner
  rewrote it into "text": avoid what they changed); "pending" ones still wait. Do not repeat their subject or wording.
- "tasks": the posts to write. A task with an "idea" is the owner's request: write about that idea. A task without
  one is a scheduled post: pick a fresh subject yourself.
Write one post per task, for its channel: "instagram", "facebook" or "google" (Google Business Profile update).
Reply with JSON only:
{{"posts": [{{"task": "<task id>", "text": "<the post>", "risk": "low" | "medium" | "high",
  "reason": "<one short sentence: why this subject now>"}}]}}"""


retry_at: dict[str, float] = {}  # channel -> when its scheduled draft may be tried again


def run_once() -> None:
    queue = api.marketing_queue()
    tasks = [{"task": f"request-{r['id']}", "channel": r["channel"], "idea": r["idea"], "request": r["id"]} for r in queue["requests"]]
    tasks += [{"task": f"auto-{c}", "channel": c} for c in queue["due"] if retry_at.get(c, 0) <= time.time()]
    if not tasks:
        return
    calendar = queue["calendar"]
    payload = {"now": calendar["now"], "calendar": calendar["free"][:7], "feedback": queue["feedback"],
               "examples": queue["examples"],
               "tasks": [{k: t[k] for k in ("task", "channel", "idea") if k in t} for t in tasks]}
    raw = chat([
        {"role": "system", "content": SYSTEM.format(guidelines=GUIDELINES, shop_info=SHOP_INFO.read_text())},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
    ], max_tokens=2048 + 768 * len(tasks))
    answers = {p.get("task"): p for p in _json(raw).get("posts", []) if isinstance(p, dict)}
    print(f"\n📣 one call: {sum(t['task'] in answers for t in tasks)}/{len(tasks)} posts drafted")

    for task in tasks:
        answer = answers.get(task["task"])
        text = (answer or {}).get("text")
        if not isinstance(text, str) or not text.strip():
            fail(task)
            continue
        risk = answer.get("risk") if answer.get("risk") in ("low", "medium", "high") else "high"  # in doubt -> escalate
        action = {"type": "post", "text": text.strip(), "risk": risk, "reason": f"[{risk} risk] {answer.get('reason', '')}"}
        decision, rule, why = rules.check(action, {})
        print(f"\n📝 [{task['channel']}{' · ' + task['idea'][:60] if task.get('idea') else ''}]")
        print(f"   {decision.upper():5} post ({rule}) {action['text'][:100]}")
        if decision == rules.DROP:  # no rule drops a post today; kept so a future one works as it reads
            log(agent="marketing", task=task["task"], action=action, decision=decision, rule=rule, reason=why)
            continue
        try:  # the app stores every post as waiting for the owner, whatever the decision
            api.save_post(task["channel"], action["text"], action["reason"], rule, task.get("request"))
        except httpx.HTTPStatusError as exc:
            print(f"   ⚠️ refused: {exc}")
            log(agent="marketing", task=task["task"], action=action, decision="refused", rule=rule, reason=str(exc))
            continue
        log(agent="marketing", task=task["task"], action=action, decision=decision, rule=rule, reason=why)


def fail(task: dict) -> None:
    """An owner request counts a failure (the owner sees it after 3); a scheduled post waits an hour."""
    if "request" not in task:
        retry_at[task["channel"]] = time.time() + RETRY_AFTER
        print(f"   ⚠️ {task['task']}: no usable draft, next try in {RETRY_AFTER // 60} min")
        return
    try:
        failures = api.post_failed(task["request"])
    except httpx.HTTPError as exc:
        print(f"   ⚠️ {task['task']}: no usable draft; could not record the failure: {exc}")
        return
    print(f"   ⚠️ {task['task']}: no usable draft (try {failures} of 3)")
    log(agent="marketing", task=task["task"], decision="failed", failures=failures)


def main() -> None:
    print(f"Marketing agent watching {api.BASE}")
    while True:
        try:
            run_once()
        except Exception as exc:  # keep the demo alive through network blips
            print(f"   ⚠️ {exc}")
        if "--once" in sys.argv:
            break
        time.sleep(TICK)


if __name__ == "__main__":
    main()
