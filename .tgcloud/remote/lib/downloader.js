// tgcloud/lib/downloader.js — TikTok downloader via the Vercel API.

import { fetch } from 'sdk';
import { readJson } from './utils.js';

const API_BASE = 'https://vercelapi-rouge-three.vercel.app/api/download';

function detectPlatform(url) {
  if (url.includes('tiktok.com') || url.includes('vt.tiktok.com') || url.includes('vm.tiktok.com')) return 'tiktok';
  return 'unknown';
}

export async function getTikTokVideo(url) {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    throw new Error('Invalid URL — must start with http:// or https://');
  }
  if (detectPlatform(url) !== 'tiktok') {
    throw new Error('Only TikTok URLs are supported by this bot.');
  }

  const res = await fetch(`${API_BASE}?url=${encodeURIComponent(url)}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  });

  const json = await readJson(res, 'Download API');

  if (!res.ok || !json.success) {
    throw new Error(json.error || `Download API failed (status ${res.status})`);
  }

  const d = json.data;
  if (!d?.url) throw new Error('No video URL returned by API');

  return {
    url: d.url,
    duration: d.duration || 0,
    title: d.title || 'TikTok Video',
    author: d.author || 'Unknown',
  };
}
