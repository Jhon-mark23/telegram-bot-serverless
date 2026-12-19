
 // lib/utils.js

export function buildUrl(base, path) {
  if (!path) return base;

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return base + (path.startsWith('/') ? '' : '/') + path;
}

export function encodeForm(params) {
  return Object.entries(params)
    .filter(function (entry) {
      return entry[1] !== undefined && entry[1] !== null;
    })
    .map(function (entry) {
      return encodeURIComponent(entry[0]) + '=' +
        encodeURIComponent(String(entry[1]));
    })
    .join('&');
}

export async function readJson(res, label) {
  label = label || 'API';

  var text = await res.text();
  var trimmed = text.trim();

  if (trimmed.charAt(0) === '<') {
    throw new Error(label + ' returned HTML (status ' + res.status + ')');
  }

  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(
      label + ' invalid JSON (status ' + res.status + '): ' +
      text.slice(0, 120)
    );
  }
}

export const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1'
];

var lastUA = -1;

export function getRandomUserAgent() {
  var i = Math.floor(Math.random() * USER_AGENTS.length);

  if (USER_AGENTS.length > 1 && i === lastUA) {
    i = (i + 1) % USER_AGENTS.length;
  }

  lastUA = i;
  return USER_AGENTS[i];
}
