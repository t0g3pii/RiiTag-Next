import path from 'node:path';
import fs from 'node:fs';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { nc } from '@/lib/routing';
import prisma from '@/lib/db';
import { CACHE } from '@/lib/constants/filePaths';
import { exists } from '@/lib/utils/fileUtils';
import { resolveWithin } from '@/lib/utils/security';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';
import { setFileHeaders } from '@/lib/utils/utils';

const TAG_NOT_FOUND_PATH = path.resolve('public/img/tag/tagnotfound.png');
const TAG_NOT_FOUND_MAX_PATH = path.resolve(
  'public/img/tag/tagnotfound.max.png'
);
const TAG_ERROR_PATH = path.resolve('public/img/tag/error.png');
const TAG_ERROR_MAX_PATH = path.resolve('public/img/tag/error.max.png');

async function getRiitag(request, response) {
  const { username } = request.query;
  const max = request.query.max === 'true';

  if (typeof username !== 'string' || username.length === 0) {
    response.setHeader('Content-Type', 'image/png');
    setFileHeaders(response, 'riitag-notfound.png');
    return response
      .status(HTTP_CODE.NOT_FOUND)
      .send(
        await fs.promises.readFile(
          max ? TAG_NOT_FOUND_MAX_PATH : TAG_NOT_FOUND_PATH
        )
      );
  }

  const user = await prisma.user.findUnique({
    where: {
      username,
    },
  });

  if (user === null) {
    response.setHeader('Content-Type', 'image/png');
    setFileHeaders(response, `riitag-${username}.png`);
    return response
      .status(HTTP_CODE.NOT_FOUND)
      .send(
        await fs.promises.readFile(
          max ? TAG_NOT_FOUND_MAX_PATH : TAG_NOT_FOUND_PATH
        )
      );
  }

  const filepath = resolveWithin(
    CACHE.TAGS,
    max ? `${user.username}.max.png` : `${user.username}.png`
  );

  if (!(await exists(filepath))) {
    try {
      await makeBanner(user);
    } catch (error) {
      logger.error(error);
      response.setHeader('Content-Type', 'image/png');
      setFileHeaders(response, `riitag-${user.username}.png`);
      return response
        .status(HTTP_CODE.INTERNAL_SERVER_ERROR)
        .send(
          await fs.promises.readFile(max ? TAG_ERROR_MAX_PATH : TAG_ERROR_PATH)
        );
    }
  }

  response.setHeader('Content-Type', 'image/png');
  setFileHeaders(response, `riitag-${user.username}.png`);
  return response
    .status(HTTP_CODE.OK)
    .send(await fs.promises.readFile(filepath));
}

const handler = nc().get(getRiitag);

export default handler;
