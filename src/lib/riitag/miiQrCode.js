import crypto from 'node:crypto';
import Canvas from 'canvas';
import jsQR from 'jsqr';
import { encodeMiiData } from '@/lib/riitag/miiData';

// The keys are the same on every console
const MII_KEY = Buffer.from('59fc817e6446ea6190347b20e9bdce52', 'hex');
const SWITCH_2_KEY = Buffer.from('a93cb12e94861ac1d074bb6019fd0e92', 'hex');

const ID_OFFSET = 12;
const ID_SIZE = 8;
const TAG_SIZE = 16;
const MII_SIZE = 96;
const WRAPPED_MII_SIZE = MII_SIZE + TAG_SIZE;

const SWITCH_2_VERSION = 0x11;
const SWITCH_2_EXTRA_SIZE = 15;
const SWITCH_2_SIZE = WRAPPED_MII_SIZE + 1 + SWITCH_2_EXTRA_SIZE + TAG_SIZE;

const MAX_IMAGE_SIDE = 8192;
const MAX_IMAGE_PIXELS = 24_000_000;
// Bigger photos are scaled down: searching them takes long and finds no more
const SEARCH_SIZES = [1000, 500];

const makeNonce = (code) =>
  Buffer.concat([code.subarray(0, ID_SIZE), Buffer.alloc(12 - ID_SIZE)]);

/** The 3DS format, which every Mii QR code starts with */
function decryptMii(code) {
  const nonce = makeNonce(code);
  // The console encrypts 96 bytes, but leaves the last 8 out of the code. They
  // are zeros, and part of the checksum, so it has to be calculated again.
  const counter = Buffer.concat([Buffer.from([2]), nonce, Buffer.from([0, 0, 1])]);
  const decipher = crypto.createDecipheriv('aes-128-ctr', MII_KEY, counter);
  const content = Buffer.concat([
    decipher.update(code.subarray(ID_SIZE, MII_SIZE)),
    Buffer.alloc(ID_SIZE),
  ]);

  const cipher = crypto.createCipheriv('aes-128-ccm', MII_KEY, nonce, {
    authTagLength: TAG_SIZE,
  });
  cipher.update(content);
  cipher.final();
  if (!cipher.getAuthTag().equals(code.subarray(MII_SIZE, WRAPPED_MII_SIZE))) {
    throw new Error('This QR code does not contain a Mii.');
  }

  return Buffer.concat([
    content.subarray(0, ID_OFFSET),
    code.subarray(0, ID_SIZE),
    content.subarray(ID_OFFSET, MII_SIZE - ID_SIZE),
  ]);
}

/** Switch 2 adds the colors which the 3DS format has no room for */
function decryptSwitch2Extra(code) {
  const start = WRAPPED_MII_SIZE + 1;
  const decipher = crypto.createDecipheriv(
    'aes-128-ccm',
    SWITCH_2_KEY,
    makeNonce(code),
    { authTagLength: TAG_SIZE }
  );
  decipher.setAuthTag(code.subarray(start + SWITCH_2_EXTRA_SIZE));
  const extra = decipher.update(
    code.subarray(start, start + SWITCH_2_EXTRA_SIZE)
  );
  decipher.final(); // throws if it was changed
  return Buffer.concat([code.subarray(WRAPPED_MII_SIZE, start), extra.subarray(0, 9)]);
}

/** Decrypts the content of a QR code, and returns text for the renderer */
export function decodeMiiCode(code) {
  if (code.length < WRAPPED_MII_SIZE) {
    throw new Error('This QR code does not contain a Mii.');
  }
  const mii = decryptMii(code);
  const isSwitch2 =
    code.length === SWITCH_2_SIZE && code[WRAPPED_MII_SIZE] === SWITCH_2_VERSION;
  return encodeMiiData(
    isSwitch2 ? Buffer.concat([mii, decryptSwitch2Extra(code)]) : mii
  );
}

/** Reads the size from the header, as decoding a huge image fills the memory */
function getImageSize(data) {
  if (data.length > 24 && data.readUInt32BE(0) === 0x89_50_4e_47) {
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
  }
  if (data.length > 4 && data.readUInt16BE(0) === 0xff_d8) {
    let at = 2;
    while (at + 9 <= data.length && data[at] === 0xff) {
      const marker = data[at + 1];
      const isFrame =
        marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) {
        return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
      }
      at += marker === 0xff ? 1 : 2 + data.readUInt16BE(at + 2);
    }
  }
  throw new Error('This is not a PNG or JPEG image.');
}

/** Finds the QR code in a PNG or JPEG image, and returns the Mii in it */
export async function getMiiFromQrImage(data) {
  const [width, height] = getImageSize(data);
  if (
    Math.max(width, height) > MAX_IMAGE_SIDE ||
    width * height > MAX_IMAGE_PIXELS
  ) {
    throw new Error(`The image is too big: ${width}x${height}`);
  }

  const image = await Canvas.loadImage(data);
  for (const size of SEARCH_SIZES) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const canvas = Canvas.createCanvas(
      Math.max(1, Math.round(image.width * scale)),
      Math.max(1, Math.round(image.height * scale))
    );
    const context = canvas.getContext('2d');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(pixels.data, canvas.width, canvas.height);
    if (code) {
      return decodeMiiCode(Buffer.from(code.binaryData));
    }
  }
  throw new Error('No QR code found.');
}
