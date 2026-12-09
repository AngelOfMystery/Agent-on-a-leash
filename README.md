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
