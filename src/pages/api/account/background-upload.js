import { IncomingForm } from 'formidable';
import { readFile, unlink } from 'node:fs/promises';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { saveFile } from '@/lib/utils/fileUtils';
import {
  hasPngMagicBytes,
  isValidUsername,
  resolveWithin,
} from '@/lib/utils/security';
import { CACHE } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';

const MAX_BACKGROUND_BYTES = 2_000_000;

async function uploadBackground(request, response) {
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
        maxFileSize: MAX_BACKGROUND_BYTES,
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
    // Hard cap of 2MBs for custom backgrounds
    if (file.size > MAX_BACKGROUND_BYTES) {
      return response
        .status(HTTP_CODE.REQUEST_ENTITY_TOO_LARGE)
        .send({ error: 'Request entity too large.' });
    }

    if (file.mimetype !== 'image/png') {
      return response
        .status(HTTP_CODE.BAD_REQUEST)
        .send({ error: 'Invalid data' });
    }

    const fileBuffer = await readFile(file.filepath);
    if (!hasPngMagicBytes(fileBuffer)) {
      return response
        .status(HTTP_CODE.BAD_REQUEST)
        .send({ error: 'Invalid PNG file.' });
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

    const filepath = resolveWithin(CACHE.BACKGROUNDS, `${user.username}.png`);

    await saveFile(filepath, fileBuffer);

    user = await prisma.user.update({
      where: {
        username,
      },
      data: {
        background: `${user.username}.png`,
      },
    });

    try {
      await makeBanner(user);
    } catch (bannerError) {
      logger.error(bannerError);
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

const handler = ncWithSession().post(uploadBackground);

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
