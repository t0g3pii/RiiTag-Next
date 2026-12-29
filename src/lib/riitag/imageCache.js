import fs from 'node:fs';
import Canvas from 'canvas';

// Decoded images are kept in memory, as most tags share the same backgrounds,
// overlays, flags, coins and covers
const MAX_BYTES = 128 * 1024 * 1024;
const cache = new Map();
let cachedBytes = 0;

function remove(filepath) {
  cachedBytes -= cache.get(filepath)?.bytes ?? 0;
  cache.delete(filepath);
}

function evict() {
  // A Map keeps insertion order, so the first key was used the longest ago
  for (const filepath of cache.keys()) {
    if (cachedBytes <= MAX_BYTES) {
      return;
    }
    remove(filepath);
  }
}

export async function loadImage(filepath) {
  // Uploaded backgrounds, Miis and avatars get overwritten in place
  const { mtimeMs, size } = await fs.promises.stat(filepath);
  const version = `${mtimeMs}:${size}`;
  let entry = cache.get(filepath);

  if (entry?.version === version) {
    // Move to the end, as the most recently used one
    cache.delete(filepath);
    cache.set(filepath, entry);
    return entry.image;
  }

  remove(filepath);
  entry = { version, bytes: 0, image: Canvas.loadImage(filepath) };
  cache.set(filepath, entry);

  try {
    const image = await entry.image;
    if (cache.get(filepath) === entry) {
      entry.bytes = image.width * image.height * 4;
      cachedBytes += entry.bytes;
      evict();
    }
    return image;
  } catch (error) {
    if (cache.get(filepath) === entry) {
      remove(filepath);
    }
    throw error;
  }
}
