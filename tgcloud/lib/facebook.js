import { callDownloadApi } from './downloader.js';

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
