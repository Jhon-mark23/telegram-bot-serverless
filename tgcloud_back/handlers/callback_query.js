// handlers/callback_query.js — handles Telegram callback queries.
// Currently only the Facebook quality-selection keyboard.

import { api, db } from 'sdk';
import { eq } from 'sdk/db';
import { fbSessions } from '../schema.js';

export default async function (callbackQuery, ctx) {
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;
  const data = callbackQuery.data || '';

  // Always answer the callback to stop the "loading" spinner.
  try {
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
  } catch (e) {
    console.error('answerCallbackQuery:', e.message);
  }

  // ─── Facebook: cancel ────────────────────────────────────────────────
  if (data === 'fb_cancel') {
    try {
      await api.editMessageText({
        chat_id: chatId,
        message_id: messageId,
        text: '❌ Cancelled.',
      });
    } catch (e) {
      console.error('editMessageText (cancel):', e.message);
    }
    try {
      await db.delete(fbSessions).where(eq(fbSessions.chatId, chatId)).run();
    } catch (e) {
      console.error('fbSessions delete (cancel):', e.message);
    }
    return;
  }

  // ─── Facebook: quality pick ──────────────────────────────────────────
  if (data.startsWith('fb_')) {
    const index = Number(data.split('_')[1]);

    let session = null;
    try {
      session = await db.select().from(fbSessions).where(eq(fbSessions.chatId, chatId)).get();
    } catch (e) {
      console.error('fbSessions select:', e.message);
    }

    if (!session) {
      await safeEdit(chatId, messageId, '❌ Session expired. Please send the link again.');
      return;
    }

    let qualities = [];
    try {
      qualities = JSON.parse(session.qualitiesJson || '[]');
    } catch (e) {
      console.error('qualities parse:', e.message);
    }

    const chosen = qualities[index];
    if (!chosen || !chosen.downloadUrl) {
      await safeEdit(chatId, messageId, '❌ Invalid selection.');
      await cleanupSession(chatId);
      return;
    }

    // Show progress on the same message
    await safeEdit(chatId, messageId, `📥 Uploading ${chosen.quality}…`);

    try {
      await api.sendVideo({
        chat_id: chatId,
        video: chosen.downloadUrl,
        caption:
          `✅ *${session.title || 'Facebook Video'}*\n` +
          `🎥 ${chosen.quality}\n` +
          `⏱ ${session.duration || 'Unknown'}`,
        parse_mode: 'Markdown',
        supports_streaming: true,
      });

      // Delete the keyboard message after successful upload
      try {
        await api.deleteMessage({ chat_id: chatId, message_id: messageId });
      } catch (e) {
        console.error('deleteMessage:', e.message);
      }
    } catch (e) {
      console.error('fb sendVideo:', e.message);
      await safeEdit(chatId, messageId, `❌ Failed: ${e.message.slice(0, 150)}`);
    } finally {
      await cleanupSession(chatId);
    }
    return;
  }

  // Unknown callback_data — ignore silently
  console.log('Unhandled callback_data:', data);
}

// ─── Helpers ────────────────────────────────────────────────────────────────

async function safeEdit(chatId, messageId, text) {
  try {
    await api.editMessageText({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'Markdown',
    });
  } catch (e) {
    console.error('safeEdit:', e.message);
  }
}

async function cleanupSession(chatId) {
  try {
    await db.delete(fbSessions).where(eq(fbSessions.chatId, chatId)).run();
  } catch (e) {
    console.error('cleanupSession:', e.message);
  }
}
