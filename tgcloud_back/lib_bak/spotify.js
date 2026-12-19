import { callDownloadApi } from './downloader.js';

export async function getSpotifyTrack(url) {
  const result = await callDownloadApi(url);
  const d = result.data;
  if (!d?.downloadUrl) throw new Error('No download URL returned by API');
  return {
    title: d.title,
    artist: d.artist,
    duration: d.duration || 0,
    downloadUrl: d.downloadUrl,   // pass directly to Telegram
    filename: d.filename || `${d.artist} - ${d.title}.mp3`,
  };
}
