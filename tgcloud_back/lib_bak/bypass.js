import { fetch } from 'sdk';
import { getRandomUserAgent, readJson } from './utils.js';

const BYPASS_API_URL = 'https://api-bypassers.onrender.com/api/bypass';
const BYPASS_API_KEY = 'freeApikey';

export async function bypassUrl(targetUrl) {
  const userAgent = getRandomUserAgent();
  let res = await fetch(BYPASS_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': BYPASS_API_KEY,
      'User-Agent': userAgent,
      'Accept': 'application/json',
    },
    body: JSON.stringify({ url: targetUrl }),
  });

  if (!res.ok) {
    res = await fetch(`${BYPASS_API_URL}?url=${encodeURIComponent(targetUrl)}`, {
      method: 'GET',
      headers: {
        'X-API-Key': BYPASS_API_KEY,
        'User-Agent': userAgent,
        'Accept': 'application/json',
      },
    });
  }

  const data = await readJson(res, 'Bypass API');
  if (data.success && data.result) return { success: true, result: data.result };
  throw new Error(data.error || 'Bypass failed');
}
