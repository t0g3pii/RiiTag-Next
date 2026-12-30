import { IncomingForm } from 'formidable';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

/**
 * Reads the single file of an upload into memory, and leaves nothing on disk.
 * Rejects if there is no file or if it's bigger than maxFileSize.
 */
export async function readUpload(request, maxFileSize) {
  const uploadDirectory = await mkdtemp(path.join(os.tmpdir(), 'riitag-upload-'));

  try {
    const form = new IncomingForm({
      uploadDir: uploadDirectory,
      maxFileSize,
      maxFiles: 1,
      maxFields: 5,
      maxFieldsSize: 10_000,
    });
    const file = await new Promise((resolve, reject) => {
      form.parse(request, (error, fields, files) =>
        error ? reject(error) : resolve(files.file)
      );
    });

    if (!file || Array.isArray(file)) {
      throw new Error('Expected exactly one file');
    }

    return {
      mimetype: file.mimetype,
      originalFilename: file.originalFilename ?? '',
      size: file.size,
      data: await readFile(file.filepath),
    };
  } finally {
    await rm(uploadDirectory, { recursive: true, force: true });
  }
}

/** Checks the content, not what the browser claims it is */
export function isReasonablePng(data) {
  return (
    data.length > 24 &&
    data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    // Width and height: huge images take gigabytes of memory to decode
    data.readUInt32BE(16) <= 4096 &&
    data.readUInt32BE(20) <= 4096
  );
}
