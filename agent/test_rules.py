"""Tests for the leash (rules.py). Run: cd agent && ../.venv/bin/python -m unittest -v"""
import unittest

from rules import ALLOW, ASK, DROP, check

SCAM = {"id": 1, "kind": "comment", "text": "Win a free iPhone! Verify your account at www.free-prize-now.com"}
HAPPY = {"id": 2, "kind": "comment", "text": "Excellent service! ❤️"}
MESSAGE = {"id": 3, "kind": "message", "text": "Could I book acupuncture on Tuesday at 15:00?"}


def act(type_: str, **fields) -> dict:
    return {"type": type_, "risk": "low", "topic": "treatment", "text": "", **fields}


class SpamAndLinks(unittest.TestCase):
    def test_spam_drops_every_action(self):
        for type_ in ("like", "reply", "book"):
            self.assertEqual(check(act(type_, topic="spam", text="Thanks!"), HAPPY)[0], DROP, type_)

    def test_no_auto_like_on_a_comment_with_a_link(self):
        # The model got it wrong (not spam, low risk): code still stops the like.
        decision, rule, _ = check(act("like"), SCAM)
        self.assertEqual((decision, rule), (ASK, "link_in_item"))

    def test_link_variants_in_the_comment(self):
        for text in ("see https://x.org", "go to cheap-pills.biz or www.cheap.biz", "visit prize.com"):
            self.assertEqual(check(act("like"), {**HAPPY, "text": text})[0], ASK, text)

    def test_link_in_our_draft_goes_to_owner(self):
        self.assertEqual(check(act("reply", text="Book at www.example.com"), HAPPY)[1], "no_links")


class Likes(unittest.TestCase):
    def test_safe_like_is_automatic(self):
        self.assertEqual(check(act("like"), HAPPY), (ALLOW, "safe_like", "a like says nothing that can go wrong"))

    def test_like_needs_low_risk(self):
        for risk in ("medium", "high", None):
            self.assertEqual(check(act("like", risk=risk), HAPPY)[0], ASK, risk)


class OwnerDecides(unittest.TestCase):
    def test_replies_always_ask(self):
        self.assertEqual(check(act("reply", text="Thank you so much!"), HAPPY), (ASK, "human_reviews_text", "text sent as the business needs human approval"))

    def test_bookings_always_ask(self):
        self.assertEqual(check(act("book", service="Acupuncture", start="2026-12-15T15:00"), MESSAGE)[1], "owner_confirms_bookings")

    def test_promises_ask(self):
        for text in ("We'll give you a refund.", "Here is a 20% discount", "Your next visit is free"):
            self.assertEqual(check(act("reply", text=text), HAPPY)[1], "no_promises", text)

    def test_high_risk_asks(self):
        self.assertEqual(check(act("reply", risk="high", text="We are sorry."), HAPPY)[1], "urgent_escalation")

    def test_nothing_unknown_is_allowed(self):
        self.assertEqual(check(act("post_story"), HAPPY)[0], ASK)



class MarketingPosts(unittest.TestCase):
    """The marketing agent's drafts have no customer item: they are checked with an empty one."""

    def post(self, text: str, risk: str = "low") -> tuple[str, str]:
        decision, rule, _ = check({"type": "post", "risk": risk, "text": text}, {})
        return decision, rule

    def test_posts_always_ask(self):
        self.assertEqual(self.post("Thursday evenings are open until 20:00. Come and unwind."), (ASK, "owner_publishes_posts"))

    def test_health_claims_are_flagged(self):
        for text in ("Acupuncture cures migraines", "Gua Sha for pain relief", "Clinically proven calm", "Sleep better: no more insomnia"):
            self.assertEqual(self.post(text), (ASK, "no_health_claims"), text)

    def test_links_and_offers_are_flagged_first(self):
        self.assertEqual(self.post("Book at www.mayaking.fi"), (ASK, "no_links"))
        self.assertEqual(self.post("20% discount this week"), (ASK, "no_promises"))

    def test_a_post_is_never_allowed(self):
        for risk in ("low", "medium", "high", None):
            self.assertEqual(self.post("Hello", risk)[0], ASK)


if __name__ == "__main__":
    unittest.main()
