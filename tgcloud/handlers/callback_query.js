// tgcloud/handlers/callback_query.js — Facebook quality selection only.

import { api, db } from 'sdk';
import { eq } from 'sdk/db';
import { fbSessions } from '../schema.js';

async function safeEdit(chatId, messageId, text) {
  try {
    await api.editMessageText({ chat_id: chatId, message_id: messageId, text, parse_mode: 'Markdown' });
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

export default async function (callbackQuery) {
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;
  const data = callbackQuery.data || '';

  try {
    await api.answerCallbackQuery({ callback_query_id: callbackQuery.id });
  } catch (e) {
    console.error('answerCallbackQuery:', e.message);
  }

  if (data === 'fb_cancel') {
    await safeEdit(chatId, messageId, '❌ Cancelled.');
    await cleanupSession(chatId);
    return;
  }

  if (!data.startsWith('fb_')) return;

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
  try { qualities = JSON.parse(session.qualitiesJson || '[]'); }
  catch (e) { console.error('qualities parse:', e.message); }

  const chosen = qualities[index];
  if (!chosen || !chosen.downloadUrl) {
    await safeEdit(chatId, messageId, '❌ Invalid selection.');
    await cleanupSession(chatId);
    return;
  }

  await safeEdit(chatId, messageId, `📥 Uploading ${chosen.quality}…`);

  try {
    await api.sendVideo({
      chat_id: chatId,
      video: chosen.downloadUrl,
      caption: `✅ *${session.title || 'Facebook Video'}*\n🎥 ${chosen.quality}\n⏱ ${session.duration || 'Unknown'}`,
      parse_mode: 'Markdown',
      supports_streaming: true,
    });
    try { await api.deleteMessage({ chat_id: chatId, message_id: messageId }); }
    catch (e) { console.error('deleteMessage:', e.message); }
  } catch (e) {
    console.error('fb sendVideo:', e.message);
    await safeEdit(chatId, messageId, `❌ Failed: ${e.message.slice(0, 150)}`);
  } finally {
    await cleanupSession(chatId);
  }
}
