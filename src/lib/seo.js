import ENV from '@/lib/constants/environmentVariables';

export const SITE_DESCRIPTION =
  'RiiTag is a free, customizable gamertag showing the Wii, Wii U, 3DS and Switch games you play, on real hardware or emulators.';

// Pages worth listing in search engines. Profiles are left out on purpose.
export const PUBLIC_PAGES = [
  '/',
  '/about',
  '/credits',
  '/game-leaderboard',
  '/privacy-policy',
  '/tos',
];

export function sendText(response, type, body) {
  response.setHeader('Content-Type', `${type}; charset=utf-8`);
  response.setHeader('Cache-Control', 'public, max-age=86400');
  response.end(body);
  return { props: {} };
}

export const absoluteUrl = (path) => `${ENV.BASE_URL}${path}`;
