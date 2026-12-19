// tgcloud/schema.js — database tables for the bot.
// Deploying this file registers the schema; applying changes (migration) updates the DB.

import { table, integer, text } from 'sdk/db';

// ─── Groups the bot has been added to (for /list and /send) ────────────────

export const knownGroups = table('known_groups', {
  id: integer('id').primaryKey(),
  title: text('title'),
  type: text('type'),
  username: text('username'),
  addedAt: text('added_at'),
});

// ─── Bot admins (default admin seeded on first run) ────────────────────────

export const admins = table('admins', {
  userId: integer('user_id').primaryKey(),
  addedAt: text('added_at'),
});

// ─── Facebook quality-selection sessions ───────────────────────────────────
// Written by handlers/message.js when /fbdl runs; read by
// handlers/callback_query.js when the user taps a quality button.

export const fbSessions = table('fb_sessions', {
  chatId: integer('chat_id').primaryKey(),
  qualitiesJson: text('qualities_json'),
  title: text('title'),
  duration: text('duration'),
  createdAt: text('created_at'),
});
