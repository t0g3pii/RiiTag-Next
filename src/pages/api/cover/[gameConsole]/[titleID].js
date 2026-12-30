import fs from 'node:fs';
import { nc } from '@/lib/routing';
import { createBudget } from '@/lib/utils/budget';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { setFileHeaders } from '@/lib/utils/utils';
import CONSOLE from '@/lib/constants/console';
import COVER_TYPE from '@/lib/constants/coverType';
import { getCover, getGameRegion } from '@/lib/riitag/cover';
import logger from '@/lib/logger';
import { PUBLIC } from '@/lib/constants/filePaths';

const validConsoles = new Set([CONSOLE.WII, CONSOLE.WII_U, CONSOLE.THREEDS, CONSOLE.SWITCH]);

// Covers which aren't cached yet, for all visitors together
const canDownload = createBudget(300, 60_000);

function getCoverType(gameConsole) {
  if (gameConsole === CONSOLE.THREEDS || gameConsole === CONSOLE.SWITCH) {
    return COVER_TYPE.BOX;
  }
  return COVER_TYPE.COVER_3D;
}

/* Endpoint examples:
 * /api/cover/wii/RSBP01
 * /api/cover/wiiu/ARDE01
 * /api/cover/3ds/AREE
 * /api/cover/abc/ABC <- should return invalid data
 * /api/cover/wii/AAAA <- should return nocover
 */
async function cover(request, response) {
  const { gameConsole, titleID } = request.query;

  if (
    typeof gameConsole !== 'string' ||
    typeof titleID !== 'string' ||
    !/^[\dA-Za-z]{4,16}$/.test(titleID) ||
    !validConsoles.has(gameConsole)
  ) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  const forwardedFor = request.headers['x-forwarded-for'];
  const ip =
    (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)
      ?.split(',')[0]
      ?.trim() || request.socket?.remoteAddress;
  logger.info(
    {
      gameConsole,
      titleID,
      ip,
      referer: request.headers.referer,
      userAgent: request.headers['user-agent'],
    },
    'Cover request'
  );

  let filepath = null;
  try {
    filepath = await getCover(
      gameConsole,
      getCoverType(gameConsole),
      titleID,
      await getGameRegion(gameConsole, titleID),
      canDownload
    );
  } catch (error) {
    logger.error(
      {
        err: error,
        gameConsole,
        titleID,
        ip,
        referer: request.headers.referer,
        userAgent: request.headers['user-agent'],
      },
      'Cover request failed'
    );
    response.setHeader('Content-Type', 'image/png');
    setFileHeaders(response, 'nocover.png');
    return response
      .status(
        error.isLimited ? HTTP_CODE.TOO_MANY_REQUESTS : HTTP_CODE.NOT_FOUND
      )
      .send(await fs.promises.readFile(PUBLIC.NOCOVER));
  }

  const filename = filepath.endsWith('png')
    ? `${titleID}.png`
    : `${titleID}.jpg`;
  response.setHeader(
    'Content-Type',
    filepath.endsWith('png') ? 'image/png' : 'image/jpeg'
  );
  setFileHeaders(response, filename);
  return response
    .status(HTTP_CODE.OK)
    .send(await fs.promises.readFile(filepath));
}

const handler = nc().get(cover);

export default handler.handler();
