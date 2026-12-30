import path from 'node:path';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import logger from '@/lib/logger';
import { saveFile } from '@/lib/utils/fileUtils';
import { DATA } from '@/lib/constants/filePaths';
import { userIsAdmin } from '@/lib/utils/databaseUtils';
import { downloadSwitchTDB } from '@/lib/utils/downloadSwitchTDB';

async function download(txtname) {
  const url = `https://www.gametdb.com/${txtname}.txt?LANG=ORIG`;

  logger.info(`Downloading ${txtname}.txt from ${url}`);
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  const titles = await response.text();
  // An error page must not replace the names of all games
  if (!response.ok || !titles.includes(' = ')) {
    throw new Error(`Failed downloading ${txtname}.txt: ${response.status}`);
  }
  return saveFile(path.resolve(DATA.GAMETDB, `${txtname}.txt`), titles);
}

async function updateGameTdb(request, response) {
  const username = request.session?.username;

  if (!username) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  if (!(await userIsAdmin(username))) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  const results = await Promise.allSettled([
    download('wiitdb'),
    download('wiiutdb'),
    download('3dstdb'),
    download('switchtdb'),
    downloadSwitchTDB(),
  ]);

  const failed = results.filter(({ status }) => status === 'rejected');
  if (failed.length > 0) {
    for (const { reason } of failed) {
      logger.error(reason);
    }
    return response
      .status(HTTP_CODE.INTERNAL_SERVER_ERROR)
      .json({ error: `${failed.length} of ${results.length} updates failed` });
  }

  return response.status(HTTP_CODE.OK).send('OK!');
}

const handler = ncWithSession().post(updateGameTdb);

export default handler.handler();
