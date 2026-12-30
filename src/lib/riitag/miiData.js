// Formats which the Mii renderer tells apart by their length
const STUDIO_SIZE = 46;
const STORE_DATA_SIZE = 96; // 3DS and Wii U, and the start of every Mii QR code
const SUPPORTED_SIZES = new Set([
  STUDIO_SIZE, // Mii Studio (.mnms)
  47, // Mii Studio, as in its image addresses
  48, // Switch CoreData (.nfcd)
  68, // Switch StoreData (.nfsd)
  74, // Wii (.mae, .mii, .rcd, .miigx)
  76, // Wii (.rsd)
  88, // Switch CharInfo (.charinfo, .ufsd)
  92, // 3DS and Wii U (.3dsmii, .cfcd)
  STORE_DATA_SIZE, // 3DS and Wii U (.cfsd, .ffsd)
]);

/**
 * 3DS Miis only know a few colors. Switch and Switch 2 append the real ones:
 * face, hair, eyes, eyebrows, mouth, beard, glasses, and the type of glasses.
 */
export const SWITCH_COLORS_SIZE = 8;

const bits = (value, offset, length) =>
  // eslint-disable-next-line no-bitwise
  (value >>> offset) & ((1 << length) - 1);

/**
 * Turns a 3DS Mii with Switch colors into Mii Studio data. That's the smallest
 * format with room for all of the colors which the renderer can read.
 */
function toStudioData(storeData, colors) {
  const info = storeData.readUInt16LE(0x18);
  const face = storeData[0x30];
  const makeup = storeData[0x31];
  const eyes = storeData.readUInt32LE(0x34);
  const eyebrows = storeData.readUInt32LE(0x38);
  const nose = storeData.readUInt16LE(0x3c);
  const mouth = storeData.readUInt16LE(0x3e);
  const mustache = storeData.readUInt16LE(0x40);
  const beard = storeData.readUInt16LE(0x42);
  const glasses = storeData.readUInt16LE(0x44);
  const mole = storeData.readUInt16LE(0x46);

  const [
    faceColor,
    hairColor,
    eyeColor,
    eyebrowColor,
    mouthColor,
    beardColor,
    glassesColor,
    glassesType,
  ] = colors;

  return Buffer.from([
    beardColor,
    bits(beard, 0, 3), // beard type
    storeData[0x2f], // weight
    bits(eyes, 13, 3), // stretch
    eyeColor,
    bits(eyes, 16, 5), // rotation
    bits(eyes, 9, 4), // size
    bits(eyes, 0, 6), // type
    bits(eyes, 21, 4), // x
    bits(eyes, 25, 5), // y
    bits(eyebrows, 12, 3), // stretch
    eyebrowColor,
    bits(eyebrows, 16, 4), // rotation
    bits(eyebrows, 8, 4), // size
    bits(eyebrows, 0, 5), // type
    bits(eyebrows, 21, 4), // x
    bits(eyebrows, 25, 5), // y
    faceColor,
    bits(makeup, 4, 4),
    bits(face, 1, 4), // type
    bits(makeup, 0, 4), // wrinkles
    bits(info, 10, 4), // favorite color
    bits(info, 0, 1), // gender
    glassesColor,
    bits(glasses, 7, 4), // size
    glassesType,
    bits(glasses, 11, 5), // y
    hairColor,
    bits(storeData[0x33], 3, 1), // flipped
    storeData[0x32], // hair type
    storeData[0x2e], // height
    bits(mole, 1, 4), // size
    bits(mole, 0, 1), // shown
    bits(mole, 5, 5), // x
    bits(mole, 10, 5), // y
    bits(mouth, 13, 3), // stretch
    mouthColor,
    bits(mouth, 9, 4), // size
    bits(mouth, 0, 6), // type
    bits(mustache, 0, 5), // mouth y
    bits(beard, 6, 4), // mustache size
    bits(mustache, 5, 3), // mustache type
    bits(beard, 10, 5), // mustache y
    bits(nose, 5, 4), // size
    bits(nose, 0, 5), // type
    bits(nose, 9, 5), // y
  ]);
}

/**
 * Checks the bytes of a Mii and returns them as text for the renderer, or
 * throws if they can't be a Mii.
 */
export function encodeMiiData(data) {
  const extraSize = data.length - STORE_DATA_SIZE;
  // Switch 2 QR codes have two more bytes in front of the colors
  if (extraSize === SWITCH_COLORS_SIZE || extraSize === SWITCH_COLORS_SIZE + 2) {
    return toStudioData(
      data.subarray(0, STORE_DATA_SIZE),
      data.subarray(-SWITCH_COLORS_SIZE)
    ).toString('hex');
  }
  if (!SUPPORTED_SIZES.has(data.length)) {
    throw new Error(`No known Mii format is ${data.length} bytes long.`);
  }
  return data.toString('hex');
}

/** Reads hex, Base64, or a Mii Studio address */
export function parseMiiText(input) {
  let text = input.trim();
  if (/^https?:\/\//i.test(text)) {
    text = new URL(text).searchParams.get('data') ?? '';
  }
  text = text.replace(/\s+/g, '');

  if (/^(?:[\dA-Fa-f]{2})+$/.test(text)) {
    return encodeMiiData(Buffer.from(text, 'hex'));
  }
  if (/^[\w+/-]+={0,2}$/.test(text)) {
    return encodeMiiData(Buffer.from(text, 'base64'));
  }
  throw new Error('This is neither hex, Base64, nor a Mii Studio address.');
}
