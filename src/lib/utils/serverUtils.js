import crypto from 'node:crypto';
import path from 'node:path';

export function generateRandomKey(keyLength) {
  const chars =
    'QWERTYUIOPASDFGHJKLZXCVBNMqwertyuiopasdfghjklzxcvbnm1234567890';
  let key = '';
  let lastChar = '';

  for (let index = 0; index < keyLength; index += 1) {
    let char = chars.charAt(crypto.randomInt(chars.length));
    while (char === lastChar) {
      char = chars.charAt(crypto.randomInt(chars.length));
    }
    key += char;
    lastChar = char;
  }

  return key;
}

export function isPathInside(baseDirectory, targetPath) {
  const resolvedBase = path.resolve(baseDirectory);
  const resolvedTarget = path.resolve(targetPath);
  const relative = path.relative(resolvedBase, resolvedTarget);
  return (
    relative !== '' &&
    !relative.startsWith('..') &&
    !path.isAbsolute(relative)
  );
}
