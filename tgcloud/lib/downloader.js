// tgcloud/lib/downloader.js — delegates all platform downloads to the Vercel API.

import { fetch } from 'sdk';
import { readJson } from './utils.js';

const API_BASE = 'https://vercelapi-rouge-three.vercel.app/api/download';

const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

export function detectPlatform(url) {
  if (url.includes('open.spotify.com') || url.includes('spotify.com')) return 'spotify';
  if (url.includes('tiktok.com') || url.includes('vt.tiktok.com') || url.includes('vm.tiktok.com')) return 'tiktok';
  if (url.includes('facebook.com') || url.includes('fb.watch') || url.includes('fb.com')) return 'facebook';
  if (url.includes('instagram.com') || url.includes('instagr.am')) return 'instagram';
  return 'unknown';
}

export async function callDownloadApi(url) {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    throw new Error('Invalid URL — must start with http:// or https://');
  }
  const platform = detectPlatform(url);
  if (platform === 'unknown') {
    throw new Error('Unsupported platform. Supported: Spotify, TikTok, Facebook, Instagram.');
  }

  const cacheKey = `${platform}:${url}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL) return cached.data;

  const res = await fetch(`${API_BASE}?url=${encodeURIComponent(url)}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  });
  const json = await readJson(res, 'Download API');
  if (!res.ok || !json.success) {
    throw new Error(json.error || `Download API failed (${res.status})`);
  }

  cache.set(cacheKey, { at: Date.now(), data: json });
  return json;
}
