import path from 'node:path';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { getMiiFromHexData, getMiiFromQR } from '@/lib/riitag/mii';
import { saveFile } from '@/lib/utils/fileUtils';
import { isPathInside } from '@/lib/utils/serverUtils';
import { CACHE } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import { MII_TYPE } from '@/lib/constants/miiType';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';
import { readUpload } from '@/lib/utils/uploadUtils';

async function uploadMii(request, response) {
  const username = request.session?.username;

  if (!username) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  let file;
  try {
    file = await readUpload(request, 1_048_576);
  } catch (error) {
    logger.error(error);
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  const isQrCode = file.mimetype === 'image/jpeg';
  const isOctetStream = file.mimetype === 'application/octet-stream';

  if (
    !isQrCode &&
    (!isOctetStream ||
      (isOctetStream && !file.originalFilename?.endsWith('.mae')))
  )
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });

  // MAE files are always 74 bytes big
  if (!isQrCode && file.size !== 74) {
    return response
      .status(HTTP_CODE.REQUEST_ENTITY_TOO_LARGE)
      .send({ error: 'Request entity too large.' });
  }

  let miiHexData;
  try {
    miiHexData = isQrCode
      ? await getMiiFromQR(file.data)
      : file.data.toString('hex');
  } catch (error) {
    logger.error(error);
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  let user = await prisma.user.findFirst({
    where: {
      username,
    },
    select: {
      username: true,
    },
  });

  if (!user) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  const filepath = path.resolve(CACHE.MIIS, `${user.username}.png`);
  if (!isPathInside(CACHE.MIIS, filepath)) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  try {
    const mii = await getMiiFromHexData(miiHexData);
    await saveFile(filepath, mii);

    user = await prisma.user.update({
      where: {
        username,
      },
      data: {
        mii_type: MII_TYPE.UPLOAD,
        mii_data: miiHexData,
      },
    });
  } catch (error) {
    logger.error(error);
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  if (user.show_mii === true) {
    try {
      // Wait for it, otherwise the browser could load and keep the old tag
      await makeBanner(user);
    } catch (error) {
      logger.error(error);
    }
  }

  return response.status(HTTP_CODE.OK).send();
}

const handler = ncWithSession().post(uploadMii);

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
