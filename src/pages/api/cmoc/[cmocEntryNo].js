import path from 'node:path';
import fs from 'node:fs';
import { nc } from '@/lib/routing';
import { createBudget } from '@/lib/utils/budget';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { CACHE, PUBLIC } from '@/lib/constants/filePaths';
import { exists, saveFile } from '@/lib/utils/fileUtils';
import { setFileHeaders } from '@/lib/utils/utils';
import logger from '@/lib/logger';
import { getMiiFromHexData, getMiiHexDataFromCMOC } from '@/lib/riitag/mii';

import { isPathInside } from '@/lib/utils/serverUtils';

/* Endpoint examples:
 * /api/cmoc/3362-4305-0645
 * /api/cmoc/900961553119
 * /api/cmoc/111111111111 <- should return unknown
 */
// Miis which aren't cached yet, for all visitors together
const canRender = createBudget(30, 60_000);

async function getCmocMii(request, response) {
  const rawEntryNo = request.query.cmocEntryNo;
  if (typeof rawEntryNo !== 'string') {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }
  const cmocEntryNo = rawEntryNo.replaceAll('-', '');

  if (!/^\d{12}$/.test(cmocEntryNo)) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  const filepath = path.resolve(CACHE.CMOC_MIIS, `${cmocEntryNo}.png`);
  if (!isPathInside(CACHE.CMOC_MIIS, filepath)) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }
  if (!(await exists(filepath))) {
    if (!canRender()) {
      return response
        .status(HTTP_CODE.TOO_MANY_REQUESTS)
        .send({ error: 'Rate limit exceeded' });
    }

    // Download first
    try {
      const miiHexData = await getMiiHexDataFromCMOC(cmocEntryNo);
      const mii = await getMiiFromHexData(miiHexData);
      await saveFile(filepath, mii);
    } catch (error) {
      logger.error(error);
      response.setHeader('Content-Type', 'image/png');
      setFileHeaders(response, 'unknown.png');
      return response
        .status(HTTP_CODE.NOT_FOUND)
        .send(await fs.promises.readFile(PUBLIC.UNKNOWN_MII));
    }
  }

  response.setHeader('Content-Type', 'image/png');
  setFileHeaders(response, `${cmocEntryNo}.png`);
  return response
    .status(HTTP_CODE.OK)
    .send(await fs.promises.readFile(filepath));
}

const handler = nc().get(getCmocMii);

export default handler.handler();
