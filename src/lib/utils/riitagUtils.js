import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import prisma from '@/lib/db';
import { DATA } from '@/lib/constants/filePaths';
import { exists } from '@/lib/utils/fileUtils';
import { getSwitchGameIds, getSwitchGameRegions, normalizeGameName } from '@/lib/utils/switchTdb';

function findSimilarKeys(targetKey, keys) {
  const normalizedTarget = normalizeGameName(targetKey);
  // Nothing but punctuation would match all other names like that
  if (normalizedTarget === '') {
    return [];
  }
  return keys.filter((key) => normalizeGameName(key) === normalizedTarget);
}

// Names come from the request, and "constructor" isn't a game
const getOwn = (object, key) =>
  Object.hasOwn(object, key) ? object[key] : undefined;

export async function getGameNameFromTitlesTxt(txtname, gameId) {
  const filepath = path.resolve(DATA.GAMETDB, txtname);

  if (!(await exists(filepath))) {
    return null;
  }

  gameId = gameId.toUpperCase();
  const fileStream = fs.createReadStream(filepath, 'utf8');

  const linereader = readline.createInterface({
    input: fileStream,
    crlfDelay: Number.POSITIVE_INFINITY,
  });

  for await (const line of linereader) {
    if (line.startsWith(gameId)) {
      fileStream.close();
      return line.split(' = ')[1];
    }
  }

  fileStream.close();
  return null;
}

export async function getWiiGameName(gameId) {
  return getGameNameFromTitlesTxt('wiitdb.txt', gameId);
}

export async function getSwitchGameName(gameId) {
  return getGameNameFromTitlesTxt('switchtdb.txt', gameId);
}

export async function get3DSGameName(gameId) {
  return getGameNameFromTitlesTxt('3dstdb.txt', gameId);
}

export async function getWiiUGameName(gameId) {
  return getGameNameFromTitlesTxt('wiiutdb.txt', gameId);
}

export function getSimilarKeys(ids, gameName, keys) {
  const similarKeys = findSimilarKeys(gameName, keys);

  for (const key of similarKeys) {
    const foundIds = ids[key];
    if (foundIds) {
      return foundIds;
    }
  }

  return null;
}

// Regions of the Switch database that fit to the cover region of the user
const SWITCH_REGIONS = Object.freeze({
  EN: ['EUR', 'USA'],
  US: ['USA'],
  CA: ['USA'],
  MX: ['USA'],
  FR: ['FRA', 'EUR'],
  DE: ['DEU', 'EUR'],
  ES: ['ESP', 'EUR'],
  AU: ['AUS', 'EUR'],
  JP: ['JPN'],
  KO: ['KOR'],
  TW: ['TWN'],
});

export async function getSwitchGameIdByNameAndRegion(gameName, region) {
  const foundIds = await getSwitchGameIds(gameName);

  if (!foundIds) {
    return null;
  }

  const candidates = await Promise.all(
    foundIds.map(async (gameId) => ({
      gameId,
      regions: (await getSwitchGameRegions(gameId)) ?? [],
    }))
  );
  const findByRegions = (wanted) =>
    candidates.find(({ regions }) =>
      regions.some((entry) => entry === 'ALL' || wanted.includes(entry))
    );

  // The user's own release, then an European or American one, then any
  const match =
    findByRegions(SWITCH_REGIONS[region] ?? ['EUR']) ??
    findByRegions(['EUR', 'USA']) ??
    candidates[0];

  return match.gameId;
}

export async function get3DSGameIdByNameAndRegion(gameName, region) {
  const threeds_ids = JSON.parse(
    await fs.promises.readFile(path.resolve(DATA.IDS, 'citra.json'), 'utf8')
  );

  let foundIds = getOwn(threeds_ids, gameName);

  if (!foundIds) {
    foundIds = getSimilarKeys(threeds_ids, gameName, Object.keys(threeds_ids));

    if (!foundIds) {
      const threeds_ids1 = JSON.parse(
        await fs.promises.readFile(path.resolve(DATA.IDS, '3dstdb.json'), 'utf8')
      );

      foundIds = getSimilarKeys(threeds_ids1, gameName, Object.keys(threeds_ids1));

      if (!foundIds) {
        return null;
      }
    }
  }

  if (foundIds.length === 1) {
    return foundIds[0];
  }
  // Region-free, don't care
  if (foundIds[0].slice(-1) === 'A') {
    return foundIds[0];
  }

  /*  Regions and Fallbacks
        Europe: Own country, then P with V, X, Y or Z fallback, then E, then J.
        America/English: E with X, Y, or Z fallback, then P
        Japan: J with E fallback
        Everything else: P Fallback

        This should hopefully create a safety net where there's always some region avalible.
        If not just use the first entry for the game.
    */
  const europeanFallback = ['P', 'V', 'X', 'Y', 'Z', 'E', 'J'];
  const americanFallback = ['E', 'X', 'Y', 'Z', 'P', 'V', 'J'];
  const regionPriorities = {
    FR: ['F', ...europeanFallback],
    DE: ['D', ...europeanFallback],
    ES: ['S', ...europeanFallback],
    IT: ['I', ...europeanFallback],
    NL: ['H', ...europeanFallback],
    KO: ['K', ...europeanFallback],
    TW: ['W', ...europeanFallback],
    JP: ['J', ...americanFallback],
    EN: americanFallback,
    US: americanFallback,
    CA: americanFallback,
    MX: americanFallback,
  };

  // Last letter of the ID is the region
  for (const gameRegion of regionPriorities[region] ?? europeanFallback) {
    const gameId = foundIds.find((id) => id.slice(-1) === gameRegion);
    if (gameId) {
      return gameId;
    }
  }

  // In case nothing was found, return the first ID.
  return foundIds[0];
}

export async function getWiiUGameIdByNameAndRegion(gameName, region) {
  const ids = JSON.parse(
    await fs.promises.readFile(path.resolve(DATA.IDS, 'cemu.json'), 'utf8')
  );

  const gameRegionsArray = getOwn(ids, gameName);
  if (!gameRegionsArray) {
    return null;
  }

  // Flatten the array and include only games, not DLCs, etc.
  const gameRegions = {};
  gameRegionsArray.forEach((value) => {
    const key = Object.keys(value)[0];
    if (value[key].startsWith('00050000')) {
      gameRegions[key] = value[key];
    }
  });

  if (Object.keys(gameRegions).length === 0) {
    return null;
  }

  // The user's own release, or else any other: it's still the same game
  const { USA, EUR, JPN } = gameRegions;
  if (region === 'JP') {
    return JPN ?? USA ?? EUR;
  }
  if (['US', 'CA', 'MX', 'EN'].includes(region)) {
    return USA ?? EUR ?? JPN;
  }
  return EUR ?? USA ?? JPN;
}

async function saveUpdate(user, gameId, gameName, gameConsole) {

  const [, updatedUser] = await prisma.$transaction([
    prisma.game.upsert({
      where: {
        game_id_console: {
          game_id: gameId,
          console: gameConsole,
        },
      },
      create: {
        game_id: gameId,
        console: gameConsole,
        name: gameName,
        playlog: {
          create: {
            user_id: user.id,
          },
        },
      },
      update: {
        // Keep the name we have if the GameTDB files are missing
        name: gameName ?? undefined,
        playcount: {
          increment: 1,
        },
        playlog: {
          create: {
            user_id: user.id,
          },
        },
      },
    }),
    prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        coins: {
          increment: 1,
        },
      },
    }),
  ]);
  return updatedUser;
}

// Several users who play the same game at the same time: P2002 is "already
// exists", P2034 a deadlock. MariaDB also has "record has changed", which Prisma
// has no code for. All of them are gone on the next try.
const isConflict = (error) =>
  ['P2002', 'P2034'].includes(error.code) ||
  /code: (?:1020|1205|1213)\b/.test(error.message);
const MAX_TRIES = 8;

export async function updateRiiTag(user, gameId, gameName, gameConsole) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await saveUpdate(
        user,
        gameId.toUpperCase(),
        gameName,
        gameConsole
      );
    } catch (error) {
      if (!isConflict(error) || attempt === MAX_TRIES) {
        throw error;
      }
      // eslint-disable-next-line no-await-in-loop
      await sleep(Math.random() * 50 * attempt);
    }
  }
}
