import { createRouter } from 'next-connect';
import { session } from '@/lib/iron-session';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';

export function nc() {
  return createRouter();
}

// SameSite cookies keep other sites out, but not sibling subdomains
function rejectOtherSites(request, response, next) {
  const site = request.headers['sec-fetch-site'];
  const isRead = request.method === 'GET' || request.method === 'HEAD';

  if (!isRead && (site === 'cross-site' || site === 'same-site')) {
    return response.status(HTTP_CODE.FORBIDDEN).json({ error: 'Forbidden' });
  }

  return next();
}

// Answers for a signed-in user, some with the private key. No proxy may keep them
function preventCaching(request, response, next) {
  response.setHeader('Cache-Control', 'private, no-store');
  return next();
}

export function ncWithSession() {
  return createRouter().use(rejectOtherSites).use(preventCaching).use(session);
}
