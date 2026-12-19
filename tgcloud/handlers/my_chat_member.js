// tgcloud/handlers/my_chat_member.js — track when the bot joins/leaves groups.

import { db } from 'sdk';
import { eq } from 'sdk/db';
import { knownGroups } from '../schema.js';

export default async function (update) {
  const chat = update.chat;
  const status = update.new_chat_member?.status;

  if (status === 'member' || status === 'administrator') {
    try {
      await db.insert(knownGroups)
        .values({
          id: chat.id,
          title: chat.title || 'Unknown',
          type: chat.type,
          username: chat.username || null,
          addedAt: new Date().toISOString(),
        })
        .onConflictDoUpdate({
          target: knownGroups.id,
          set: { title: chat.title || 'Unknown', username: chat.username || null },
        })
        .run();
    } catch (e) {
      console.error('my_chat_member insert:', e.message);
    }
  } else if (status === 'left' || status === 'kicked') {
    try {
      await db.delete(knownGroups).where(eq(knownGroups.id, chat.id)).run();
    } catch (e) {
      console.error('my_chat_member delete:', e.message);
    }
  }
}
