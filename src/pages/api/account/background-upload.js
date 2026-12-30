import path from 'node:path';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { saveFile } from '@/lib/utils/fileUtils';
import { isPathInside } from '@/lib/utils/serverUtils';
import { CACHE } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import { makeBanner } from '@/lib/riitag/banner';
import logger from '@/lib/logger';
import { isReasonablePng, readUpload } from '@/lib/utils/uploadUtils';


async function uploadBackground(request, response) {
    const username = request.session?.username;

    if (!username) {
        return response
            .status(HTTP_CODE.UNAUTHORIZED)
            .json({ error: 'Unauthorized' });
    }

    let file;
    try {
        // Hard cap of 2MBs for custom backgrounds
        file = await readUpload(request, 2_000_000);
    } catch (error) {
        logger.error(error);
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    if (file.mimetype !== 'image/png' || !isReasonablePng(file.data)) {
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

    const filepath = path.resolve(CACHE.BACKGROUNDS, `${user.username}.png`);
    if (!isPathInside(CACHE.BACKGROUNDS, filepath)) {
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    try {
        await saveFile(filepath, file.data);

        user = await prisma.user.update({
            where: {
                username,
            },
            data: {
                background: `${user.username}.png`,
            },
        });
    } catch (error) {
        logger.error(error);
        return response
            .status(HTTP_CODE.BAD_REQUEST)
            .send({ error: 'Invalid data' });
    }

    try {
        await makeBanner(user);
    } catch (error) {
        logger.error(error);
    }

    return response.status(HTTP_CODE.OK).send();
}

const handler = ncWithSession().post(uploadBackground);

export const config = {
    api: {
        bodyParser: false,
    },
};

export default handler.handler();