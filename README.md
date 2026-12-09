# Agent on a leash: review desk

One place for a small business to handle comments and reviews from its social platforms.
An AI agent reads every new comment within 15 seconds and proposes a like or a reply.
Plain-code safety rules decide what it may do alone, and the owner approves everything public.

- **Inbox** (`/`): all comments and reviews, switchable per source (Google reviews, Instagram, Facebook).
  Confirm, edit or dismiss the agent's suggestions, or like and reply by hand.
- **Dashboard** (`/dashboard`): what's waiting, per-source numbers, the agent's activity log, the
  safety rules, and an assistant you can ask about your reviews.

Platform syncing is not built yet; the sources are demo data. See [CLAUDE.md](CLAUDE.md) for the
architecture and how to run it locally.
