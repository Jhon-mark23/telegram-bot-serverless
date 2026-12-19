// tgcloud/schema.js — no tables needed for this minimal TikTok bot.
// The file must exist and export at least one table for the CLI to accept it,
// so we keep a harmless placeholder.

import { table, integer, text } from 'sdk/db';

export const ping = table('ping', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  note: text('note'),
});
