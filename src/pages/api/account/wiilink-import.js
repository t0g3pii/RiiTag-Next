import { readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { IncomingForm } from 'formidable';
import { ncWithSession } from '@/lib/routing';
import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import CONSOLE from '@/lib/constants/console';
import { DATA } from '@/lib/constants/filePaths';
import prisma from '@/lib/db';
import logger from '@/lib/logger';
import rateLimit from '@/lib/rate-limit';
import { makeBanner } from '@/lib/riitag/banner';
import {
  EXPORT_FILE_NAME,
  parseTitles,
  readTimePlayed,
} from '@/lib/wiilink/takeout.mjs';

const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const MAX_CSV_SIZE = 5 * 1024 * 1024;
const MAX_GAMES = 2000;

const limiter = rateLimit({
  interval: 60_000,
  uniqueTokenPerInterval: 500,
});

function parseUpload(request) {
  const form = new IncomingForm({
    maxFiles: 1,
    maxFileSize: MAX_UPLOAD_SIZE,
  });

  return new Promise((resolve, reject) => {
    form.parse(request, (error, fields, files) =>
      error ? reject(error) : resolve(files.file)
    );
  });
}

// Takes the whole Takeout ZIP, or time_played.csv on its own.
async function readExport(file) {
  const data = await readFile(file.filepath);

  if (!file.originalFilename?.toLowerCase().endsWith('.zip')) {
    return data.toString('utf8');
  }

  const entry = new AdmZip(data).getEntry(EXPORT_FILE_NAME);
  if (!entry || entry.header.size > MAX_CSV_SIZE) {
    throw new Error(`No usable ${EXPORT_FILE_NAME} in the ZIP file`);
  }

  return entry.getData().toString('utf8');
}

// Adds the games the user does not have yet to their play history. An uploaded
// file can be edited by hand, so this earns no coins and does not count towards
// the game leaderboard.
async function addGames(userId, games) {
  const played = await prisma.playlog.findMany({
    where: { user_id: userId, game: { console: CONSOLE.WII } },
    select: { game: { select: { game_id: true } } },
    distinct: ['game_pk'],
  });
  const playedIds = new Set(played.map(({ game }) => game.game_id));
  const newGames = games.filter(({ gameId }) => !playedIds.has(gameId));

  await prisma.$transaction(
    newGames.map(({ gameId, name, playedOn }) =>
      prisma.game.upsert({
        where: {
          game_id_console: { game_id: gameId, console: CONSOLE.WII },
        },
        create: {
          game_id: gameId,
          console: CONSOLE.WII,
          name,
          playcount: 0,
          first_played: playedOn,
          last_played: playedOn,
          playlog: { create: { user_id: userId, played_on: playedOn } },
        },
        update: {
          playlog: { create: { user_id: userId, played_on: playedOn } },
        },
      })
    )
  );

  return newGames.length;
}

async function importTimePlayed(request, response) {
  const username = request.session?.username;

  if (!username) {
    return response
      .status(HTTP_CODE.UNAUTHORIZED)
      .json({ error: 'Unauthorized' });
  }

  try {
    await limiter.check(response, 4, username);
  } catch {
    return response
      .status(HTTP_CODE.TOO_MANY_REQUESTS)
      .json({ error: 'Rate limit exceeded' });
  }

  let titles;
  try {
    titles = parseTitles(
      await readFile(path.resolve(DATA.GAMETDB, 'wiitdb.txt'), 'utf8')
    );
  } catch (error) {
    logger.error(error);
    return response
      .status(HTTP_CODE.INTERNAL_SERVER_ERROR)
      .json({ error: 'The game database is not available' });
  }

  let file;
  let result;
  try {
    file = await parseUpload(request);
    result = readTimePlayed(await readExport(file), titles);
  } catch (error) {
    logger.warn(error);
    return response.status(HTTP_CODE.BAD_REQUEST).json({
      error: `Please upload your Takeout ZIP or ${EXPORT_FILE_NAME}`,
    });
  } finally {
    // The export holds Wii serial numbers, so don't keep it around.
    if (file) await unlink(file.filepath).catch((error) => logger.warn(error));
  }

  if (result.games.length > MAX_GAMES) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .json({ error: 'Too many games in this file' });
  }

  const user = await prisma.user.findUnique({ where: { username } });

  let imported;
  try {
    imported = await addGames(user.id, result.games);
  } catch (error) {
    logger.error(error);
    return response
      .status(HTTP_CODE.INTERNAL_SERVER_ERROR)
      .json({ error: 'Error importing your games' });
  }

  if (imported > 0) {
    try {
      // Wait for it, otherwise the browser could load and keep the old tag
      await makeBanner(user);
    } catch (error) {
      logger.error(error);
    }
  }

  return response.status(HTTP_CODE.OK).json({
    imported,
    existing: result.games.length - imported,
    skipped: result.skipped,
  });
}

const handler = ncWithSession().post(importTimePlayed);

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
