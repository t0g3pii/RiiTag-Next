import { getIronSession } from 'iron-session';
import ENV from './constants/environmentVariables';

const sessionOptions = {
  cookieName: 'riitag-session',
  password: ENV.IRON_SECRET || '',
  cookieOptions: {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: !ENV.IS_DEV,
  },
};

async function loadSession(request, response) {
  request.session = await getIronSession(request, response, sessionOptions);
}

export async function session(request, response, next) {
  await loadSession(request, response);
  return next();
}

export function withSession(handler) {
  return async (context) => {
    await loadSession(context.req, context.res);
    return handler(context);
  };
}
