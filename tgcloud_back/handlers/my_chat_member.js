import { db } from 'sdk';
import { knownGroups } from 'schema';

export default async function (update, ctx) {
  const chat = update.chat;
  const status = update.new_chat_member?.status;

  if (status === 'member' || status === 'administrator') {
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
        set: { title: chat.title || 'Unknown' },
      })
      .run();
  } else if (status === 'left' || status === 'kicked') {
    await db.delete(knownGroups).where(knownGroups.id, chat.id).run();
  }
}
