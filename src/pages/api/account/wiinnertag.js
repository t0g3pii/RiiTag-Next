import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { ncWithSession } from '@/lib/routing';
import ENV from '@/lib/constants/environmentVariables';
import logger from '@/lib/logger';
import { getRandKeyByUsername } from '@/lib/utils/databaseUtils';
import { escapeXml } from '@/lib/utils/security';

const createTagXML = (key) =>
  `<?xml version="1.0" encoding="UTF-8"?><Tag URL="${escapeXml(
    ENV.BASE_URL
  )}/wii?game={ID6}&amp;key={KEY}" Key="${escapeXml(key)}"/>`;

async function wiinnertag(request, response) {
  const username = request.session?.username;

  if (!username) {
    return response.redirect(ENV.BASE_URL);
  }

  try {
    const user = await getRandKeyByUsername(username);
    if (!user) {
      return response
        .status(HTTP_CODE.UNAUTHORIZED)
        .json({ error: 'Unauthorized' });
    }

    response.setHeader('Content-Type', 'application/xml');
    response.setHeader('Cache-Control', 'private, no-store');
    return response.status(HTTP_CODE.OK).send(createTagXML(user.randkey));
  } catch (error) {
    logger.error(error);
    return response.status(HTTP_CODE.INTERNAL_SERVER_ERROR).send();
  }
}

const handler = ncWithSession().get(wiinnertag);

export default handler;
