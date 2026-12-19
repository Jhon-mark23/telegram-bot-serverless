import { callDownloadApi } from './downloader.js';

export async function getInstagramMedia(url) {
  const result = await callDownloadApi(url);
  const d = result.data;
  if (!d?.media?.length) throw new Error('No Instagram media found');
  return {
    media: d.media,   // [{ type, url, thumbnail }]
    count: d.media.length,
  };
}
