import { relations } from "drizzle-orm";
import { integer, pgTable, varchar, text, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";

// Define the experiments table with all fields
export const experiments = pgTable("experiments", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    title: varchar({length:225}).notNull(),
    hypothesis: text(),
    materials: text(),
    protocol: text(),
    observations: text(),
    results: text(),
    status: varchar({length: 20}).notNull().default('planned'),
    // Phase 2 — Notion-style block editor content (JSON array of blocks)
    blocks: text(),
    // Phase 3 — Draw.io vector canvas JSON state (nodes + edges graph)
    canvasJson: text(),
    // Subject / folder label for breadcrumb display
    subject: varchar({ length: 255 }),
    userId: integer().notNull().references(()=>users.u_id),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),

    // Phase 4 — AI co-pilot denormalized insight
    // A compact 1-3 sentence summary updated after significant AI sessions.
    // This is what the dashboard "review last 20 experiments" reads — no joins,
    // no per-message rows, just one field per experiment.
    aiInsight: text(),
    aiInsightUpdatedAt: timestamp(),
})

/* ─────────────────────────────────────────────────────────
   Experiment Chat Sessions
   ─────────────────────────────────────────────────────────
   Architecture rationale:
   • Messages are stored as a JSONB array on a single row (one row per
     session, not one row per message). This keeps the table lean — even
     100k experiments with 10 sessions each = 1M rows max, not 50M rows.
   • The dashboard NEVER reads this table. It reads experiments.aiInsight.
   • summarized=true means the AI has already distilled this session into
     aiInsight. The raw messages can be pruned (kept for 30 days post-summary,
     then a cleanup job can delete them).
   • Only the 3 most recent unsummarized sessions are loaded in the UI.
   ───────────────────────────────────────────────────────── */
export const experimentChats = pgTable("experiment_chats", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    experimentId: integer().notNull().references(() => experiments.id, { onDelete: 'cascade' }),
    userId: integer().notNull().references(() => users.u_id, { onDelete: 'cascade' }),
    // Full message array: [{ role: 'user'|'assistant', content: string }]
    messages: jsonb().notNull().default([]),
    // Set to true once this session's content has been distilled into
    // experiments.aiInsight. After 30 days post-summarization, messages
    // can be nulled to free storage while keeping the row for audit.
    summarized: boolean().notNull().default(false),
    createdAt: timestamp().notNull().defaultNow(),
    lastActiveAt: timestamp().notNull().defaultNow(),
})


// Define the users table with all fields
export const users = pgTable("users", {
    u_id: integer().primaryKey().generatedAlwaysAsIdentity(),
    fullName: varchar({length:225}).notNull(),
    email: varchar({length:225}).notNull().unique(),
    password: varchar({length:225}).notNull(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
})

//Define the refresh tokens
export const refreshTokens = pgTable("refresh_tokens", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    token: varchar({length: 255}).notNull(),
    userId: integer().notNull().references(()=> users.u_id),
    familyId: varchar({length: 255}).notNull(),
    usedAt: timestamp(),
    expiresAt: timestamp().notNull(),
    createdAt: timestamp().notNull().defaultNow(),
})

//Define the conversations table
export const conversations = pgTable("conversations",{
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: integer().notNull().references(()=> users.u_id),
    title: varchar('title', {length: 255}),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

// Define the messages table
export const messages = pgTable("messages",{
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    conversationId: integer().notNull().references(()=> conversations.id),
    role: varchar('role', {length: 255}).notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
})

// Define the folders table with hierarchical parentId support
export const folders: any = pgTable("folders", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    color: varchar({ length: 50 }).notNull().default('#C94A3C'),
    parentId: integer().references((): any => folders.id, { onDelete: 'cascade' }), // null = Top-Level Folder, integer = Subfolder
    starred: varchar({ length: 10 }).notNull().default('false'),
    userId: integer().notNull().references(() => users.u_id),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
})

export const usersRelations = relations(users, ({ many }) => ({
  experiments: many(experiments),
  conversations: many(conversations),
  folders: many(folders),
  experimentChats: many(experimentChats),
}));

export const experimentChatsRelations = relations(experimentChats, ({ one }) => ({
  experiment: one(experiments, {
    fields: [experimentChats.experimentId],
    references: [experiments.id],
  }),
  user: one(users, {
    fields: [experimentChats.userId],
    references: [users.u_id],
  }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.u_id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export const foldersRelations = relations(folders, ({ one, many }) => ({
  user: one(users, {
    fields: [folders.userId],
    references: [users.u_id],
  }),
  parentFolder: one(folders, {
    fields: [folders.parentId],
    references: [folders.id],
    relationName: 'parent_subfolders',
  }),
  subfolders: many(folders, { relationName: 'parent_subfolders' }),
}));