import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import logger from '@/lib/logger';

export const exists = async (filename) =>
  !!(await fs.promises.stat(filename).catch(() => null));

export async function saveFile(filepath, file) {
  logger.info(`Saving file to ${filepath}`);
  if (!(await exists(filepath))) {
    await fs.promises.mkdir(path.dirname(filepath), { recursive: true });
  }

  // Written under another name first: readers never see half a file, and a
  // download which breaks off isn't kept as if it were complete
  const temporary = `${filepath}.${crypto.randomBytes(6).toString('hex')}.tmp`;

  try {
    await fs.promises.writeFile(temporary, file);
    await fs.promises.rename(temporary, filepath);
    logger.info('File saved successfully');
  } catch (error) {
    logger.error('Error saving the file:', error);
    await fs.promises.rm(temporary, { force: true });
    throw error;
  }
}
