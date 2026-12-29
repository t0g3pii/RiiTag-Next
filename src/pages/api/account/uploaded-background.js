import fs from 'node:fs';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { setPrivateFileHeaders } from '@/lib/utils/utils';
import { exists } from '@/lib/utils/fileUtils';
import { isValidUsername, resolveWithin } from '@/lib/utils/security';
import { CACHE } from '@/lib/constants/filePaths';

async function getMyUploadedBackground(request, response) {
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

  const filepath = resolveWithin(CACHE.BACKGROUNDS, `${username}.png`);
  if (!(await exists(filepath))) {
    return response
      .status(HTTP_CODE.NOT_FOUND)
      .json({ error: 'No uploaded background found' });
  }

  response.setHeader('Content-Type', 'image/png');
  setPrivateFileHeaders(response, `${username}.png`);
  return response
    .status(HTTP_CODE.OK)
    .send(await fs.promises.readFile(filepath));
}

const handler = ncWithSession().get(getMyUploadedBackground);

export default handler;
