// handlers/message.js — main message handler for the Telegram Serverless bot.
// Media is delivered by passing the Vercel API's direct download URL to Telegram.
// (Binary fetching / InputFile is not supported in the V8 sandbox.)

import { api, db } from 'sdk';
import { eq } from 'sdk/db';
import { knownGroups, fbSessions } from '../schema.js';
import {
  isAdmin,
  addAdmin,
  removeAdmin,
  listAdmins,
  DEFAULT_ADMIN_ID,
  initDefaultAdmin,
} from '../lib/admins.js';
import { bypassUrl } from '../lib/bypass.js';
import { getSpotifyTrack } from '../lib/spotify.js';
import { getTikTokVideo } from '../lib/tiktok.js';
import { getFacebookVideoInfo } from '../lib/facebook.js';
import { getInstagramMedia } from '../lib/instagram.js';

let initialized = false;
async function ensureInit() {
  if (initialized) return;
  try { await initDefaultAdmin(); } catch (e) { console.error('init:', e.message); }
  initialized = true;
}

// ─── Safe send helper ───────────────────────────────────────────────────────

async function safeSend(payload, label = 'sendMessage') {
  try {
    return await api.sendMessage(payload);
  } catch (e) {
    console.error(`[${label}] failed → chat_id=${JSON.stringify(payload?.chat_id)} :: ${e.message}`);
    return null;
  }
}

// ─── Asia/Manila time helpers ───────────────────────────────────────────────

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

  const offset =
    new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', timeZoneName: 'short' })
      .formatToParts(now)
      .find(p => p.type === 'timeZoneName')?.value || 'PHT';

  return { time, date, offset };
}

// ─── Command parser ─────────────────────────────────────────────────────────

function parseCommand(text) {
  if (typeof text !== 'string' || !text.startsWith('/')) return null;
  const parts = text.trim().split(/\s+/);
  const name = parts.shift().slice(1).toLowerCase().split('@')[0];
  return { name, args: parts };
}

async function saveGroup(chat) {
  if (!chat || (chat.type !== 'group' && chat.type !== 'supergroup')) return;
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
    console.error('saveGroup:', e.message);
  }
}

// ─── Main handler ───────────────────────────────────────────────────────────

export default async function (message, ctx) {
  await ensureInit();

  const chatId = message?.chat?.id;
  const userId = message?.from?.id;
  const chatType = message?.chat?.type;

  if (chatType === 'group' || chatType === 'supergroup') {
    await saveGroup(message.chat);
  }

  const cmd = parseCommand(message?.text);

  // Non-command: echo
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

  let isUserAdmin = false;
  try { isUserAdmin = await isAdmin(userId); }
  catch (e) { console.error('isAdmin:', e.message); }

  try {
    switch (name) {
      // ─────────────── Public commands ───────────────

      case 'start':
        await safeSend({
          chat_id: chatId,
          text:
            `🎵 *Multi-Platform Downloader Bot*\n\n` +
            `✅ Ready!\n\n` +
            `📋 *Commands:*\n` +
            `/bypass <URL>\n` +
            `/spotify <URL>\n` +
            `/tikdl <URL>\n` +
            `/fbdl <URL>\n` +
            `/igdl <URL>\n` +
            `/id\n` +
            `/request <msg>\n` +
            `/help`,
          parse_mode: 'Markdown',
        });
        return;

      case 'help': {
        const { time, date, offset } = getManilaTime();
        await safeSend({
          chat_id: chatId,
          text:
            `📋 *Available Commands:*\n\n` +
            `/bypass <URL> — Bypass links\n` +
            `/spotify <URL> — Spotify track (MP3)\n` +
            `/tikdl <URL> — TikTok video\n` +
            `/fbdl <URL> — Facebook video\n` +
            `/igdl <URL> — Instagram media\n` +
            `/id — Your user & chat ID\n` +
            `/request <msg> — Send request to admin\n` +
            `/help — This menu\n\n` +
            `🕒 *Current Time:* ${time} ${offset}\n` +
            `📅 *Date:* ${date}`,
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        });
        return;
      }

      case 'id': {
        const fullName =
          `${message.from?.first_name || ''} ${message.from?.last_name || ''}`.trim() || 'Unknown';
        const username = message.from?.username ? `@${message.from.username}` : 'none';
        await safeSend({
          chat_id: chatId,
          text:
            `🆔 *Your IDs*\n\n` +
            `👤 *User ID:* \`${userId}\`${isUserAdmin ? ' 👑 *ADMIN*' : ''}\n` +
            `📛 *Name:* ${fullName}\n` +
            `🔗 *Username:* ${username}\n\n` +
            `💬 *Chat ID:* \`${chatId}\`\n` +
            `📁 *Type:* ${chatType}` +
            (message.chat?.title ? `\n📌 *Title:* ${message.chat.title}` : ''),
          parse_mode: 'Markdown',
        });
        return;
      }

      case 'request': {
        if (args.length === 0) {
          await safeSend({
            chat_id: chatId,
            text: '📨 *Usage:* `/request <message>`',
            parse_mode: 'Markdown',
          });
          return;
        }
        const body = args.join(' ').slice(0, 3000);
        const { time, date } = getManilaTime();
        const meta =
          `📨 *NEW REQUEST*\n` +
          `━━━━━━━━━━━━━━━━━━━━━\n` +
          `👤 *From:* ${message.from?.first_name || 'Unknown'}` +
          (message.from?.username ? ` (@${message.from.username})` : '') +
          `\n🆔 *User ID:* \`${userId}\`\n` +
          `💬 *Chat:* ${message.chat?.title || chatType}\n` +
          `🆔 *Chat ID:* \`${chatId}\`\n` +
          `🕒 *Time:* ${time} (${date})\n` +
          `━━━━━━━━━━━━━━━━━━━━━\n\n` +
          `📝 *Message:*\n${body}`;

        const sent = await safeSend(
          {
            chat_id: DEFAULT_ADMIN_ID,
            text: meta,
            parse_mode: 'Markdown',
            disable_web_page_preview: true,
          },
          'request→admin',
        );

        if (sent) {
          await safeSend({ chat_id: chatId, text: '✅ Request sent to admin!', parse_mode: 'Markdown' });
        } else {
          await safeSend({
            chat_id: chatId,
            text:
              `❌ *Could not reach admin.*\n\n` +
              `💡 The admin may not have started the bot yet.`,
            parse_mode: 'Markdown',
          });
        }
        return;
      }

      case 'bypass': {
        const url = args[0];
        if (!url || !url.startsWith('http')) {
          await safeSend({ chat_id: chatId, text: '🔓 *Usage:* `/bypass <URL>`', parse_mode: 'Markdown' });
          return;
        }
        const result = await bypassUrl(url);
        await safeSend({
          chat_id: chatId,
          text: `✅ *Bypassed:*\n\`\`\`\n${result.result}\n\`\`\``,
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        });
        return;
      }

      // ─────────────── /spotify — pass URL to Telegram ───────────────

      case 'spotify': {
        const url = args[0];
        if (!url || !url.includes('open.spotify.com/track/')) {
          await safeSend({
            chat_id: chatId,
            text: '🎵 *Usage:* `/spotify <track URL>` (playlists not supported)',
            parse_mode: 'Markdown',
          });
          return;
        }
        await safeSend({ chat_id: chatId, text: '⏳ *Fetching track…*', parse_mode: 'Markdown' });

        try {
          const track = await getSpotifyTrack(url);
          await api.sendAudio({
            chat_id: chatId,
            audio: track.downloadUrl,
            title: track.title,
            performer: track.artist,
            caption: `✅ *${track.title}*\n👤 ${track.artist}`,
            parse_mode: 'Markdown',
          });
        } catch (e) {
          console.error('spotify:', e.message);
          await safeSend({ chat_id: chatId, text: `❌ Spotify failed: ${e.message}` });
        }
        return;
      }

      // ─────────────── /tikdl — pass URL to Telegram ───────────────

      case 'tikdl': {
        const url = args[0];
        if (!url || !url.startsWith('http')) {
          await safeSend({ chat_id: chatId, text: '🎬 *Usage:* `/tikdl <URL>`', parse_mode: 'Markdown' });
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

      // ─────────────── /fbdl — quality keyboard ───────────────

      case 'fbdl': {
        const url = args[0];
        if (!url || (!url.includes('facebook.com') && !url.includes('fb.watch'))) {
          await safeSend({ chat_id: chatId, text: '⚠️ *Usage:* `/fbdl <Facebook URL>`', parse_mode: 'Markdown' });
          return;
        }
        await safeSend({ chat_id: chatId, text: '⏳ *Fetching qualities…*', parse_mode: 'Markdown' });

        try {
          const info = await getFacebookVideoInfo(url);
          if (!info.qualities?.length) {
            await safeSend({ chat_id: chatId, text: '❌ No downloadable qualities found.' });
            return;
          }

          await db.insert(fbSessions)
            .values({
              chatId,
              qualitiesJson: JSON.stringify(info.qualities),
              title: info.title,
              duration: String(info.duration),
              createdAt: new Date().toISOString(),
            })
            .onConflictDoUpdate({
              target: fbSessions.chatId,
              set: {
                qualitiesJson: JSON.stringify(info.qualities),
                title: info.title,
                duration: String(info.duration),
                createdAt: new Date().toISOString(),
              },
            })
            .run();

          const keyboard = {
            inline_keyboard: [
              ...info.qualities.map((q, i) => [{ text: `📹 ${q.quality}`, callback_data: `fb_${i}` }]),
              [{ text: '❌ Cancel', callback_data: 'fb_cancel' }],
            ],
          };

          await safeSend({
            chat_id: chatId,
            text: `🎬 *${info.title}*\n⏱ ${info.duration}\n\n*Select quality:*`,
            parse_mode: 'Markdown',
            reply_markup: keyboard,
          });
        } catch (e) {
          console.error('fbdl:', e.message);
          await safeSend({ chat_id: chatId, text: `❌ Facebook failed: ${e.message}` });
        }
        return;
      }

      // ─────────────── /igdl — pass URLs to Telegram ───────────────

      case 'igdl': {
        const url = args[0];
        if (!url || !url.startsWith('http')) {
          await safeSend({ chat_id: chatId, text: '📸 *Usage:* `/igdl <URL>`', parse_mode: 'Markdown' });
          return;
        }
        await safeSend({ chat_id: chatId, text: '⏳ *Fetching media…*', parse_mode: 'Markdown' });

        try {
          const result = await getInstagramMedia(url);
          for (let i = 0; i < result.media.length; i++) {
            const item = result.media[i];
            const caption = result.media.length > 1
              ? `📸 *Instagram ${i + 1}/${result.media.length}*`
              : '📸 *Instagram Media*';

            if (item.type === 'video') {
              await api.sendVideo({
                chat_id: chatId,
                video: item.url,
                caption,
                parse_mode: 'Markdown',
                supports_streaming: true,
              });
            } else {
              await api.sendPhoto({
                chat_id: chatId,
                photo: item.url,
                caption,
                parse_mode: 'Markdown',
              });
            }
          }
        } catch (e) {
          console.error('igdl:', e.message);
          await safeSend({ chat_id: chatId, text: `❌ Instagram failed: ${e.message}` });
        }
        return;
      }

      // ─────────────── Admin commands ───────────────

      case 'admincmd': {
        if (!isUserAdmin) return;
        const adminsList = await listAdmins().catch(() => []);
        await safeSend({
          chat_id: chatId,
          text:
            `👑 *ADMIN PANEL*\n` +
            `━━━━━━━━━━━━━━━━━━━━━\n\n` +
            `📨 \`/send <chatId> <message>\`\n` +
            `📋 \`/list\`\n` +
            `👥 \`/admin add <id>\`\n` +
            `👥 \`/admin remove <id>\`\n` +
            `👥 \`/admin list\`\n\n` +
            `👑 Admins: ${adminsList.length}`,
          parse_mode: 'Markdown',
        });
        return;
      }

      case 'send': {
        if (!isUserAdmin) return;
        if (args.length < 2) {
          await safeSend({
            chat_id: chatId,
            text: '📨 *Usage:* `/send <chatId> <message>`',
            parse_mode: 'Markdown',
          });
          return;
        }
        const target = args[0];
        const body = args.slice(1).join(' ');
        if (!/^-?\d+$/.test(target)) {
          await safeSend({ chat_id: chatId, text: `❌ Invalid chatId: \`${target}\``, parse_mode: 'Markdown' });
          return;
        }
        const sent = await safeSend({ chat_id: target, text: body, parse_mode: 'Markdown' }, 'send→target');
        if (sent) {
          await safeSend({ chat_id: chatId, text: `✅ Sent to \`${target}\``, parse_mode: 'Markdown' });
        } else {
          await safeSend({
            chat_id: chatId,
            text: '❌ Failed. Ensure the bot is in that chat and the ID is correct.',
          });
        }
        return;
      }

      case 'list': {
        if (!isUserAdmin) return;
        const groups = await db.select().from(knownGroups).all().catch(() => []);
        if (!groups.length) {
          await safeSend({ chat_id: chatId, text: '📭 No groups registered yet.' });
          return;
        }
        let text = `📋 *Groups (${groups.length})*\n\n`;
        groups.forEach((g, i) => {
          text += `${i + 1}. ${g.title}\n   🆔 \`${g.id}\`\n   📁 ${g.type}\n\n`;
        });
        await safeSend({ chat_id: chatId, text, parse_mode: 'Markdown' });
        return;
      }

      case 'admin': {
        if (!isUserAdmin) return;
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'list') {
          const adminsList = await listAdmins().catch(() => []);
          await safeSend({
            chat_id: chatId,
            text: `👑 *Admins (${adminsList.length}):*\n` +
              adminsList.map(id => `• \`${id}\`${id === userId ? ' _(you)_' : ''}`).join('\n'),
            parse_mode: 'Markdown',
          });
        } else if (sub === 'add' && args[1] && /^\d+$/.test(args[1])) {
          await addAdmin(args[1]);
          await safeSend({ chat_id: chatId, text: `✅ Added admin \`${args[1]}\``, parse_mode: 'Markdown' });
        } else if (sub === 'remove' && args[1] && /^\d+$/.test(args[1])) {
          if (Number(args[1]) === DEFAULT_ADMIN_ID) {
            await safeSend({ chat_id: chatId, text: '❌ Cannot remove the default admin.' });
          } else {
            await removeAdmin(args[1]);
            await safeSend({ chat_id: chatId, text: `✅ Removed admin \`${args[1]}\``, parse_mode: 'Markdown' });
          }
        } else {
          await safeSend({
            chat_id: chatId,
            text: '👑 `/admin add <id>`\n`/admin remove <id>`\n`/admin list`',
            parse_mode: 'Markdown',
          });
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
