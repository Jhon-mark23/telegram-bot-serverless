import { callDownloadApi } from './downloader.js';
import { fetchBytes } from './utils.js';

const MAX_VIDEO_BYTES = 45 * 1024 * 1024;

export async function getFacebookVideoInfo(url) {
  const result = await callDownloadApi(url);
  const d = result.data;
  if (!d?.qualities?.length) throw new Error('No downloadable qualities found');
  return {
    title: d.title || 'Facebook Video',
    duration: d.duration || 'Unknown',
    qualities: d.qualities,
  };
}

export async function getFacebookVideoBytes(downloadUrl) {
  return fetchBytes(downloadUrl, { maxBytes: MAX_VIDEO_BYTES });
}
