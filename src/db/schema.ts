import { boolean, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/**
 * Content synced from the business's social accounts.
 * posts    = the business's own posts / profiles on each source (platform)
 * replies  = comments and reviews on them; the business's own answers have parentReplyId set
 * suggestions = what the agent proposed for a comment, the rule decision and the human outcome (audit log)
 * bookings = the shop's appointments; a booking the agent proposed from a message starts as "requested"
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  handle: text("handle").notNull(),
  name: text("name").notNull(),
  accent: text("accent").notNull().default("moss"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("users_handle_unique").on(table.handle)]);

export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  authorId: integer("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  source: text("source").notNull(), // see src/lib/sources.ts; message sources have one channel post each
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const replies = pgTable("replies", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  // Set when the business answers a specific comment.
  parentReplyId: integer("parent_reply_id"),
  likedByAuthor: boolean("liked_by_author").notNull().default(false),
  // The agent's reading of a customer's item (src/lib/feedback.ts), for the dashboard; null until classified.
  sentiment: text("sentiment"),
  topic: text("topic"),
  // Star rating (1–5) that comes with a Google review from the platform; null for everything else.
  rating: integer("rating"),
  // Times the agent tried to read this item and got no usable answer; it stops trying at AGENT_MAX_TRIES.
  agentFailures: integer("agent_failures").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  replyId: integer("reply_id").notNull().references(() => replies.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // like | reply | book
  body: text("body").notNull().default(""), // what was sent: the owner's edit, if any
  draft: text("draft"), // the agent's original text; differs from body when the owner edited it
  reason: text("reason").notNull().default(""),
  decision: text("decision").notNull(), // allow | ask
  rule: text("rule").notNull().default(""),
  status: text("status").notNull().default("pending"), // pending | done | dismissed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("suggestions_reply_action_unique").on(table.replyId, table.action)]);

export const bookings = pgTable("bookings", {
  id: serial("id").primaryKey(),
  customer: text("customer").notNull(),
  service: text("service").notNull(), // a service name from shop_info.md
  minutes: integer("minutes").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("confirmed"), // requested | confirmed | declined | cancelled
  source: text("source").notNull().default("owner"), // a source id, or "owner" when added by hand
  // The message the request came from, if any.
  replyId: integer("reply_id").references(() => replies.id, { onDelete: "set null" }),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("bookings_reply_unique").on(table.replyId)]);

/**
 * Marketing posts the marketing agent (agent/marketing.py) drafts for the business's public channels.
 * requested = the owner asked for a post about `idea`, the agent has not drafted it yet ·
 * pending = a draft waits for the owner · published / dismissed = the owner decided.
 */
export const marketingPosts = pgTable("marketing_posts", {
  id: serial("id").primaryKey(),
  channel: text("channel").notNull(), // a public source id: google | instagram | facebook
  idea: text("idea"), // the owner's request; null when the agent drafted on its own schedule
  body: text("body").notNull().default(""), // what is published: the owner's edit, if any
  draft: text("draft"), // the agent's original text
  reason: text("reason").notNull().default(""),
  rule: text("rule").notNull().default(""),
  status: text("status").notNull().default("pending"), // requested | pending | published | dismissed
  agentFailures: integer("agent_failures").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});
