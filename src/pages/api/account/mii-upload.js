import { IncomingForm } from 'formidable';
import { createReadStream } from 'node:fs';
import { readFile, unlink } from 'node:fs/promises';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { getMiiFromHexData, getMiiFromQR } from '@/lib/riitag/mii';
import { saveFile } from '@/lib/utils/fileUtils';
import {
  hasJpegMagicBytes,
  isValidUsername,
  resolveWithin,
} from '@/lib/utils/security';
import { CACHE } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import { MII_TYPE } from '@/lib/constants/miiType';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';

const MAX_MII_UPLOAD_BYTES = 1_048_576;

async function uploadMii(request, response) {
  const username = request.session?.username;

  if (!username) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  if (!isValidUsername(username)) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .json({ error: 'Invalid user' });
  }

  let data;
  try {
    data = await new Promise((resolve, reject) => {
      const form = new IncomingForm({
        maxFileSize: MAX_MII_UPLOAD_BYTES,
        maxFiles: 1,
        multiples: false,
      });

      form.parse(request, (error, fields, files) => {
        if (error) {
          return reject(error);
        }
        return resolve({ fields, files });
      });
    });
  } catch (error) {
    logger.error(error);
    const status =
      error?.code === 1009
        ? HTTP_CODE.REQUEST_ENTITY_TOO_LARGE
        : HTTP_CODE.BAD_REQUEST;
    return response.status(status).send({
      error:
        status === HTTP_CODE.REQUEST_ENTITY_TOO_LARGE
          ? 'Request entity too large.'
          : 'Invalid data',
    });
  }

  const rawFile = data.files?.file;
  const file = Array.isArray(rawFile) ? rawFile[0] : rawFile;

  if (!file || !file.filepath) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  }

  try {
    const isQrCode = file.mimetype === 'image/jpeg';
    const isOctetStream = file.mimetype === 'application/octet-stream';
    const originalFilename = file.originalFilename || '';

    if (
      !isQrCode &&
      (!isOctetStream || !originalFilename.toLowerCase().endsWith('.mae'))
    ) {
      return response
        .status(HTTP_CODE.BAD_REQUEST)
        .send({ error: 'Invalid data' });
    }

    // MAE files are always 74 bytes big
    if (!isQrCode && file.size !== 74) {
      return response
        .status(HTTP_CODE.BAD_REQUEST)
        .send({ error: 'Invalid MAE file size.' });
    }

    let miiHexData;
    if (isQrCode) {
      const headerBuffer = await readFile(file.filepath);
      if (!hasJpegMagicBytes(headerBuffer)) {
        return response
          .status(HTTP_CODE.BAD_REQUEST)
          .send({ error: 'Invalid JPEG file.' });
      }
      const fileData = createReadStream(file.filepath);
      miiHexData = await getMiiFromQR(fileData);
    } else {
      const fileData = await readFile(file.filepath);
      miiHexData = fileData.toString('hex');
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

    const filepath = resolveWithin(CACHE.MIIS, `${user.username}.png`);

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

    if (user.show_mii === true) {
      try {
        // Wait for it, otherwise the browser could load and keep the old tag
        await makeBanner(user);
      } catch (error) {
        logger.error(error);
      }
    }

    return response.status(HTTP_CODE.OK).send();
  } catch (error) {
    logger.error(error);
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid data' });
  } finally {
    await unlink(file.filepath).catch(() => {});
  }
}

const handler = ncWithSession().post(uploadMii);

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
