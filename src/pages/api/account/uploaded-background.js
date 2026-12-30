import fs from 'node:fs';
import path from 'node:path';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { setPrivateFileHeaders } from '@/lib/utils/utils';
import { isPathInside } from '@/lib/utils/serverUtils';
import { exists } from '@/lib/utils/fileUtils';
import { CACHE } from '@/lib/constants/filePaths';

async function getMyUploadedBackground(request, response) {
    const username = request.session?.username;

    if (!username) {
        return response
            .status(HTTP_CODE.UNAUTHORIZED)
            .json({ error: 'Unauthorized' });
    }

    const filepath = path.resolve(CACHE.BACKGROUNDS, `${username}.png`);
    if (!isPathInside(CACHE.BACKGROUNDS, filepath)) {
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .json({ error: 'Invalid request' });
    }

    if (!(await exists(filepath))) {
        return response
            .status(HTTP_CODE.NOT_FOUND)
            .json({ error: 'Background not found' });
    }

    response.setHeader('Content-Type', 'image/png');
    setPrivateFileHeaders(response, `${username}.png`);
    return response
        .status(HTTP_CODE.OK)
        .send(await fs.promises.readFile(filepath));
}

const handler = ncWithSession().get(getMyUploadedBackground);

export default handler.handler();
