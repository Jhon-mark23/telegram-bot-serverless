// tgcloud/handlers/message.js — minimal TikTok-only bot.

import { api } from 'sdk';
import { getTikTokVideo } from '../lib/downloader.js';

async function safeSend(payload, label = 'sendMessage') {
  try {
    return await api.sendMessage(payload);
  } catch (e) {
    console.error(`[${label}] failed → chat_id=${JSON.stringify(payload?.chat_id)} :: ${e.message}`);
    return null;
  }
}

function parseCommand(text) {
  if (typeof text !== 'string' || !text.startsWith('/')) return null;
  const parts = text.trim().split(/\s+/);
  const name = parts.shift().slice(1).toLowerCase().split('@')[0];
  return { name, args: parts };
}

// Asia/Manila time
function getManilaTime() {
  const now = new Date();
  const time = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);
  const date = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);
  return { time, date };
}

export default async function (message) {
  const chatId = message?.chat?.id;
  const cmd = parseCommand(message?.text);

  // Non-command → echo
  if (!cmd) {
    if (typeof message?.text === 'string') {
      await safeSend({
        chat_id: chatId,
        text: `You said: ${message.text || '(no text)'}`,
      });
    }
    return;
  }

  const { name, args } = cmd;

  try {
    switch (name) {
      case 'start':
        await safeSend({
          chat_id: chatId,
          text:
            `🎬 *TikTok Downloader Bot*\n\n` +
            `✅ Ready!\n\n` +
            `📋 *Commands:*\n` +
            `/tikdl <URL> — Download TikTok video\n` +
            `/help — Show this menu`,
          parse_mode: 'Markdown',
        });
        return;

      case 'help': {
        const { time, date } = getManilaTime();
        await safeSend({
          chat_id: chatId,
          text:
            `📋 *Available Commands:*\n\n` +
            `/tikdl <URL> — TikTok video\n` +
            `/help — This menu\n\n` +
            `🕒 *Current Time:* ${time} (PHT)\n` +
            `📅 *Date:* ${date}`,
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        });
        return;
      }

      case 'tikdl': {
        const url = args[0];
        if (!url || !url.startsWith('http')) {
          await safeSend({
            chat_id: chatId,
            text: '🎬 *Usage:* `/tikdl <URL>`',
            parse_mode: 'Markdown',
          });
          return;
        }

        await safeSend({ chat_id: chatId, text: '⏳ *Fetching video…*', parse_mode: 'Markdown' });

        try {
          const video = await getTikTokVideo(url);
          await api.sendVideo({
            chat_id: chatId,
            video: video.url,
            caption: `🎬 *TikTok Video*\n👤 ${video.author}\n⏱ ${video.duration}s`,
            parse_mode: 'Markdown',
            supports_streaming: true,
          });
        } catch (e) {
          console.error('tikdl:', e.message);
          await safeSend({ chat_id: chatId, text: `❌ TikTok failed: ${e.message}` });
        }
        return;
      }

      default:
        await safeSend({
          chat_id: chatId,
          text: `❌ Unknown command: /${name}\nType /help for commands.`,
        });
    }
  } catch (err) {
    console.error(`Command /${name} threw:`, err?.message || err);
    await safeSend({
      chat_id: chatId,
      text: `❌ Error while running /${name}: ${err.message?.slice(0, 150) || 'unknown'}`,
    });
  }
}
