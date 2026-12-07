import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Murmur data model
 * -----------------
 * A deliberately small social graph so it is easy to extend later:
 * users follow users, users write posts, posts collect likes / reposts /
 * bookmarks, and replies hang off posts as a single flat level of threading.
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  handle: text("handle").notNull(),
  name: text("name").notNull(),
  bio: text("bio").notNull().default(""),
  location: text("location"),
  website: text("website"),
  accent: text("accent").notNull().default("moss"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [uniqueIndex("users_handle_unique").on(table.handle)]);

export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  authorId: integer("author_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  imageUrl: text("image_url"),
  imageAlt: text("image_alt"),
  topic: text("topic"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const replies = pgTable("replies", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  authorId: integer("author_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  // Set when the post author answers a specific comment (AI-suggested replies).
  parentReplyId: integer("parent_reply_id"),
  likedByAuthor: boolean("liked_by_author").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * AI suggestions for a comment, written by the agent pipeline (agent/).
 * decision/rule come from the rule layer; status is the human outcome.
 * Doubles as the audit log.
 */
export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  replyId: integer("reply_id")
    .notNull()
    .references(() => replies.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // like | reply
  body: text("body").notNull().default(""),
  reason: text("reason").notNull().default(""),
  decision: text("decision").notNull(), // allow | ask | block
  rule: text("rule").notNull().default(""),
  status: text("status").notNull().default("pending"), // pending | done | dismissed | blocked
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [uniqueIndex("suggestions_reply_action_unique").on(table.replyId, table.action)]);

export const likes = pgTable("likes", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [uniqueIndex("likes_post_user_unique").on(table.postId, table.userId)]);

export const reposts = pgTable("reposts", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [uniqueIndex("reposts_post_user_unique").on(table.postId, table.userId)]);

export const bookmarks = pgTable("bookmarks", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [uniqueIndex("bookmarks_post_user_unique").on(table.postId, table.userId)]);

export const follows = pgTable("follows", {
  id: serial("id").primaryKey(),
  followerId: integer("follower_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  followingId: integer("following_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [uniqueIndex("follows_pair_unique").on(table.followerId, table.followingId)]);
