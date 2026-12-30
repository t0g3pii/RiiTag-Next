import path from 'node:path';
import fs from 'node:fs';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { nc } from '@/lib/routing';
import prisma from '@/lib/db';
import { CACHE } from '@/lib/constants/filePaths';
import { exists } from '@/lib/utils/fileUtils';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';
import { isBlank, setFileHeaders } from '@/lib/utils/utils';
import { isPathInside } from '@/lib/utils/serverUtils';

const TAG_DIR = path.resolve(process.cwd(), 'public', 'img', 'tag');

async function getRiitag(request, response) {
  const { username } = request.query;
  const max = request.query.max === 'true';

  if (typeof username !== 'string' || isBlank(username)) {
    response.setHeader('Content-Type', 'image/png');
    setFileHeaders(response, 'riitag-notfound.png');
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send(
        await fs.promises.readFile(
          path.resolve(TAG_DIR, max ? 'tagnotfound.max.png' : 'tagnotfound.png')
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
          path.resolve(TAG_DIR, max ? 'tagnotfound.max.png' : 'tagnotfound.png')
        )
      );
  }

  const filepath = path.resolve(
    CACHE.TAGS,
    max ? `${user.username}.max.png` : `${user.username}.png`
  );
  if (!isPathInside(CACHE.TAGS, filepath)) {
    response.setHeader('Content-Type', 'image/png');
    setFileHeaders(response, 'riitag-notfound.png');
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send(
        await fs.promises.readFile(
          path.resolve(TAG_DIR, max ? 'tagnotfound.max.png' : 'tagnotfound.png')
        )
      );
  }

  if (!(await exists(filepath))) {
    try {
      await makeBanner(user);
    } catch (error) {
      logger.error(error);
      response.setHeader('Content-Type', 'image/png');
      setFileHeaders(response, `riitag-${username}.png`);
      return response
        .status(HTTP_CODE.INTERNAL_SERVER_ERROR)
        .send(
          await fs.promises.readFile(
            path.resolve(TAG_DIR, max ? 'error.max.png' : 'error.png')
          )
        );
    }
  }

  response.setHeader('Content-Type', 'image/png');
  setFileHeaders(response, `riitag-${username}.png`);
  return response.status(200).send(await fs.promises.readFile(filepath));
}

const handler = nc().get(getRiitag);

export default handler.handler();
