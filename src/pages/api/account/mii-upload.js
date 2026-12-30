import path from 'node:path';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import ENV from '@/lib/constants/environmentVariables';
import rateLimit from '@/lib/rate-limit';
import { getMiiFromHexData } from '@/lib/riitag/mii';
import { encodeMiiData } from '@/lib/riitag/miiData';
import { getMiiFromQrImage } from '@/lib/riitag/miiQrCode';
import { saveFile } from '@/lib/utils/fileUtils';
import { isPathInside } from '@/lib/utils/serverUtils';
import { CACHE } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import { MII_TYPE } from '@/lib/constants/miiType';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';
import { readUpload } from '@/lib/utils/uploadUtils';

const limiter = rateLimit({
  interval: ENV.IS_DEV ? 1 : 60_000, // 60 Seconds
  uniqueTokenPerInterval: 500, // Max 500 users per interval
});

async function uploadMii(request, response) {
  const username = request.session?.username;

  if (!username) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  // Searching an image for a QR code keeps the server busy
  try {
    await limiter.check(response, 10, username);
  } catch {
    return response
      .status(HTTP_CODE.TOO_MANY_REQUESTS)
      .json({ error: 'Rate limit exceeded' });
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

  let miiHexData;
  try {
    miiHexData = file.mimetype?.startsWith('image/')
      ? await getMiiFromQrImage(file.data)
      : encodeMiiData(file.data);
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

export default handler.handler();
