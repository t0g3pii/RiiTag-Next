import path from 'node:path';
import COVER_TYPE from '@/lib/constants/coverType';
import CONSOLE from '@/lib/constants/console';
import { CACHE } from '@/lib/constants/filePaths';
import { exists, saveFile } from '@/lib/utils/fileUtils';
import logger from '@/lib/logger';
import { getSwitchGameRegions } from '@/lib/utils/switchTdb';

function getCoverUrl(gameConsole, coverType, region, gameId, extension) {
  return `https://art.gametdb.com/${gameConsole}/${coverType}/${region}/${gameId}.${extension}`;
}

function getExtension(coverType, gameConsole) {
  if (gameConsole !== CONSOLE.WII && coverType === COVER_TYPE.COVER) {
    return 'jpg';
  }
  return 'png';
}

function getWiiGameRegion(gameId) {
  switch (gameId.charAt(3)) {
    case 'P': {
      return 'EN';
    }
    case 'E': {
      return 'US';
    }
    case 'J': {
      return 'JA';
    }
    case 'K': {
      return 'KO';
    }
    case 'W': {
      return 'TW';
    }
    default: {
      return 'EN';
    }
  }
}

function get3DSGameRegion(gameId) {
  switch (gameId.charAt(3)) {
    case 'P': {
      return 'EN';
    }
    case 'E': {
      return 'US';
    }
    case 'J': {
      return 'JA';
    }
    case 'K': {
      return 'KO';
    }
    case 'W': {
      return 'ZH';
    }
    default: {
      return 'EN';
    }
  }
}

export async function getSwitchGameRegion(gameId) {
  try {
    const region = await getSwitchGameRegions(gameId);

    for (const gameRegion of region) {
      // Europe
      if (gameRegion === "FRA") {
        return "FR";
      }
      if (gameRegion === "DEU") {
        return "DE";
      }
      if (gameRegion === "ESP") {
        return "ES";
      }
      if (gameRegion === "AUS") {
        return "AU";
      }
      if (gameRegion === "EUR") {
        return "EN";
      }
      if (gameRegion === "KOR") {
        return "KO";
      }
      if (gameRegion === "TWN") {
        return "TW";
      }

      // Japan
      if (gameRegion === "JPN") {
        return "JP";
      }

      // USA
      if (gameRegion === "USA") {
        return "US";
      }

      if (gameRegion === "ALL") {
        return "EN";
      }
    }

    return null; // Game ID not found
  } catch {
    return null;
  }
}

// Returns the game's region from the TID
export async function getGameRegion(gameConsole, gameId) {
  switch (gameConsole) {
    case CONSOLE.THREEDS: {
      return get3DSGameRegion(gameId);
    }
    case CONSOLE.WII:
    case CONSOLE.WII_U: {
      return getWiiGameRegion(gameId);
    }
    case CONSOLE.SWITCH: {
      return getSwitchGameRegion(gameId);
    }
    default: {
      throw new Error('Console must be one of wii, wiiu, 3ds, switch');
    }
  }
}

// GameTDB uses "JA", the user setting is called "JP"
const GAMETDB_REGIONS = Object.freeze({ JP: 'JA' });

// Cover language for games which were only released in a single country,
// based on the region letter in the game ID (e.g. RVEFMR -> FR)
const COUNTRY_REGIONS = Object.freeze({
  D: 'DE',
  F: 'FR',
  H: 'NL',
  I: 'IT',
  S: 'ES',
  U: 'AU',
});

// Remember covers that don't exist, so that we don't ask GameTDB
// for them again on every single tag update
const MISSING_COVER_TTL = 6 * 60 * 60 * 1000; // 6 hours
const missingCovers = new Map();

// Downloads a given cover - doesn't handle fallbacks!
async function downloadCover(
  gameConsole,
  coverType,
  region,
  gameId,
  cacheOnly = false
) {
  const extension = getExtension(coverType, gameConsole);
  const filepath = path.resolve(
    CACHE.COVER,
    gameConsole,
    coverType,
    region,
    `${gameId}.${extension}`
  );

  if (await exists(filepath)) {
    return filepath;
  }

  const url = getCoverUrl(gameConsole, coverType, region, gameId, extension);
  if (missingCovers.get(url) > Date.now()) {
    throw new Error(`Cover is known to be missing on GameTDB: ${url}`);
  }

  if (cacheOnly) {
    throw new Error(`Cover is not cached and GameTDB is unreachable: ${url}`);
  }

  logger.info(`Downloading cover ${url}`);
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    error.isUnreachable = true;
    throw error;
  }

  if (!response.ok) {
    if (response.status === 404) {
      missingCovers.set(url, Date.now() + MISSING_COVER_TTL);
    }
    throw new Error(
      `Image download failed, got HTTP error ${response.status} from GameTDB: ${url}`
    );
  }

  missingCovers.delete(url);
  await saveFile(filepath, response.body);
  return filepath;
}

// GameTDB "EN" Switch art is the European box. Titles are reported and listed
// with their American names, so these settings get the American box first.
const SWITCH_US_ART_REGIONS = Object.freeze(['EN', 'CA', 'MX']);

// Returns all regions to try for a cover, best match first
function getRegionCandidates(gameConsole, gameId, gameRegion, userRegion) {
  // US, Japanese and Korean games always use the cover of their own region
  const preferredRegion = ['US', 'JA', 'KO'].includes(gameRegion)
    ? gameRegion
    : userRegion;
  const americanRegion =
    gameConsole === CONSOLE.SWITCH &&
    SWITCH_US_ART_REGIONS.includes(preferredRegion)
      ? 'US'
      : null;
  // Switch IDs don't contain a region letter
  const countryRegion =
    gameConsole === CONSOLE.SWITCH
      ? null
      : COUNTRY_REGIONS[gameId.charAt(3)];

  // Canadian and Mexican art still wins over American art where it exists
  const candidates = [
    preferredRegion === 'EN' ? americanRegion : preferredRegion,
    americanRegion,
    preferredRegion,
    countryRegion,
    gameRegion,
    'EN',
    'US',
  ]
    .filter(Boolean)
    .map((region) => GAMETDB_REGIONS[region] ?? region);

  return [...new Set(candidates)];
}

// Handles cover fallbacks
export async function getCover(gameConsole, coverType, gameId, region) {
  if (gameConsole === CONSOLE.THREEDS || gameConsole === CONSOLE.SWITCH) {
    if (coverType === COVER_TYPE.COVER_3D) {
      // 3DS and Switch have no 'cover3D'; it's named 'box' instead
      coverType = COVER_TYPE.BOX;
    } else if (coverType === COVER_TYPE.DISC) {
      // 3DS and Switch have no discs obviously
      coverType = COVER_TYPE.CART;
    }
  }

  const gameRegion = await getGameRegion(gameConsole, gameId);
  const candidates = getRegionCandidates(
    gameConsole,
    gameId,
    gameRegion,
    region
  );

  let lastError;
  let cacheOnly = false;
  for (const candidate of candidates) {
    try {
      // One after another: only ask for the next region if this one is missing
      // eslint-disable-next-line no-await-in-loop
      return await downloadCover(
        gameConsole,
        coverType,
        candidate,
        gameId,
        cacheOnly
      );
    } catch (error) {
      logger.debug(`Cover DL: ${error.message}`);
      lastError = error;
      // Don't run into a timeout for every region if GameTDB is down
      cacheOnly = cacheOnly || error.isUnreachable === true;
    }
  }

  throw lastError;
}
