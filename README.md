# Agent on a leash: review desk

One place for a small business to handle comments, reviews and private messages from its social platforms
and IM apps. An AI agent reads every new item within 15 seconds and proposes a like, a reply or a booking.
Plain-code safety rules decide what it may do alone, and the owner approves every reply and booking.

- **Inbox** (`/`): all comments, reviews and messages, switchable per source (Google reviews, Instagram,
  Facebook, Instagram DMs, Messenger, WhatsApp). Confirm, edit or dismiss the agent's suggestions, or like
  and reply by hand.
- **Bookings** (`/bookings`): booking requests the agent read in messages, upcoming appointments, and a
  form to add one by hand.
- **Dashboard** (`/dashboard`): what's waiting, per-source numbers, the agent's activity log, the
  safety rules, and an assistant you can ask about your reviews.

The shop's facts (hours, prices, location, policies) live in [shop_info.md](shop_info.md); the agents answer
from it and the booking system reads its tables.

Platform syncing is not built yet; the sources are demo data. See [CLAUDE.md](CLAUDE.md) for the
architecture and how to run it locally.

## LLM cost (estimate)

The comment agent makes one LLM call per 15-second tick, and only when something is waiting (up to 20 items
per call). Prices for `deepseek-4-1-flash-1017` on Verda, per 1M tokens: input $0.075, cached input $0.003,
output $0.30. Verda keeps the prompt cache for 2 hours.

One call with one item: about 6,000 input tokens and 250 output tokens. The first 5,000 input tokens
(instructions, guidelines and shop_info) never change, so they can be cached. Free slots and the owner's
example replies (about 850 tokens) change, and are counted here as not cached.

| Call | Cost |
|---|---|
| Cold (nothing cached, e.g. the first call after more than 2 hours) | $0.000525 |
| Warm (the 5,000-token start is cached) | $0.000165 |

| Load | Per day | Per month |
|---|---|---|
| 30 items a day, 3 cold calls | $0.006 | $0.18 |
| 50 items a day, 3 cold calls | $0.009 | $0.28 |
| Worst case: one item every 15 s, 5,760 calls | $0.62–0.95 | $19–29 |

These figures are estimates: about 4 characters per token, not checked against a real call's usage. Things
that raise the cost: retries of skipped items (up to 3 per item), and reasoning tokens if the model produces
them (charged as output). Things that lower it: several items sharing one call, and spam (labels only, no reply).
The dashboard chat is not included.
