import logger from '@/lib/logger';
import { encodeMiiData, parseMiiText } from '@/lib/riitag/miiData';

// See https://mii-unsecure.ariankordi.net/swagger/index.html
const MII_RENDERER_BASE_URL = 'https://mii-unsecure.ariankordi.net';
// The renderer can look up entry numbers too, but asks a server which is gone
const CMOC_BASE_URL = 'https://miicontest.wiilink.ca';
const TIMEOUT = 15_000;

export async function getMiiHexDataFromCMOC(entryNo) {
  const cleanedEntryNo =
    typeof entryNo === 'string' ? entryNo.replaceAll('-', '') : '';
  if (!/^\d{12}$/.test(cleanedEntryNo)) {
    throw new Error(
      'Entry Number must be exactly 12 numbers long (ignoring dashes).'
    );
  }

  logger.info(`Getting CMOC entry no. ${cleanedEntryNo}`);
  const response = await fetch(`${CMOC_BASE_URL}/api/plaza/mii`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entry_code: cleanedEntryNo }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) {
    throw new Error(`Mii entry not found, got HTTP error ${response.status}.`);
  }

  const { mii_data: miiData } = await response.json();
  return encodeMiiData(Buffer.from(miiData, 'base64'));
}

/** Renders a Mii. Takes all formats which the renderer supports. */
export async function getMiiFromHexData(miiData) {
  if (typeof miiData !== 'string' || miiData.trim().length === 0) {
    throw new Error('Mii data is empty.');
  }

  const url = new URL(`${MII_RENDERER_BASE_URL}/miis/image.png`);
  url.searchParams.set('data', miiData.trim());
  url.searchParams.set('type', 'face');
  url.searchParams.set('width', '512');
  url.searchParams.set('shaderType', 'wiiu_blinn');
  logger.info(`Downloading Mii from ${url}`);

  const response = await fetch(url, {
    headers: { accept: 'image/png' },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (
    !response.ok ||
    !response.headers.get('content-type')?.startsWith('image/png')
  ) {
    throw new Error(`Rendering the Mii failed, got HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function lookUpNetworkId(id, isPretendo) {
  const url = new URL(
    `${MII_RENDERER_BASE_URL}/mii_data/${encodeURIComponent(id.trim())}`
  );
  if (isPretendo) {
    url.searchParams.set('api_id', '1');
  }
  logger.info(`Looking up Mii from ${url}`);
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) {
    throw new Error(`Mii lookup failed, got HTTP error ${response.status}`);
  }
  const { data } = await response.json();
  return encodeMiiData(Buffer.from(data, 'base64'));
}

export async function getMiiHexDataFromNNID(nnid) {
  return lookUpNetworkId(nnid, false);
}

export async function getMiiHexDataFromPNID(pnid) {
  return lookUpNetworkId(pnid, true);
}

export async function getMiiHexDataFromDataOrUrl(input) {
  return parseMiiText(input);
}
