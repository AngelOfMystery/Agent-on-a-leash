import { boolean, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/**
 * Content synced from the business's social accounts.
 * posts    = the business's own posts / profiles on each source (platform)
 * replies  = comments and reviews on them; the business's own answers have parentReplyId set
 * suggestions = what the agent proposed for a comment, the rule decision and the human outcome (audit log)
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
  source: text("source").notNull(), // google | instagram | facebook (see src/lib/sources.ts)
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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  replyId: integer("reply_id").notNull().references(() => replies.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // like | reply
  body: text("body").notNull().default(""),
  reason: text("reason").notNull().default(""),
  decision: text("decision").notNull(), // allow | ask | block
  rule: text("rule").notNull().default(""),
  status: text("status").notNull().default("pending"), // pending | done | dismissed | blocked
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("suggestions_reply_action_unique").on(table.replyId, table.action)]);
