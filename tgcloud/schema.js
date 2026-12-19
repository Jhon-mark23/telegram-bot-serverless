// tgcloud/schema.js — tables for the multi-platform bot.

import { table, integer, text } from 'sdk/db';

export const knownGroups = table('known_groups', {
  id: integer('id').primaryKey(),
  title: text('title'),
  type: text('type'),
  username: text('username'),
  addedAt: text('added_at'),
});

export const admins = table('admins', {
  userId: integer('user_id').primaryKey(),
  addedAt: text('added_at'),
});

export const fbSessions = table('fb_sessions', {
  chatId: integer('chat_id').primaryKey(),
  qualitiesJson: text('qualities_json'),
  title: text('title'),
  duration: text('duration'),
  createdAt: text('created_at'),
});
