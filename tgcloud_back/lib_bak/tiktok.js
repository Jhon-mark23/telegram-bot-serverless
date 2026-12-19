import { callDownloadApi } from './downloader.js';

export async function getTikTokVideo(url) {
  const result = await callDownloadApi(url);
  const d = result.data;
  if (!d?.url) throw new Error('No video URL returned by API');
  return {
    url: d.url,                   // pass directly to Telegram
    duration: d.duration || 0,
    title: d.title || 'TikTok Video',
    author: d.author || 'Unknown',
  };
}
