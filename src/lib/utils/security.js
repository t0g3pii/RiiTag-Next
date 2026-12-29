import path from 'node:path';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

const ALLOWED_HTML_TAGS = new Set([
  'a',
  'b',
  'blockquote',
  'br',
  'code',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'strong',
  'u',
  'ul',
]);

const VOID_HTML_TAGS = new Set(['br', 'hr']);

const DANGEROUS_BLOCK_RE =
  /<(script|style|iframe|object|embed|svg|math|noscript)[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DANGEROUS_SINGLE_RE =
  /<(script|style|iframe|object|embed|svg|math|noscript|link|meta|base)[^>]*\/?>/gi;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;

/**
 * Resolves path segments under baseDir and throws if the result escapes baseDir.
 */
export function resolveWithin(baseDir, ...segments) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  const relative = path.relative(resolvedBase, resolvedTarget);

  if (
    relative === '' ||
    relative.startsWith('..') ||
    path.isAbsolute(relative)
  ) {
    throw new Error('Invalid file path');
  }

  return resolvedTarget;
}

/**
 * Ensures a query/body value is a plain string (not an array or object).
 */
export function asString(value) {
  return typeof value === 'string' ? value : null;
}

/**
 * Strips control characters, quotes, and path separators for HTTP header filenames.
 */
export function sanitizeFilename(filename) {
  return String(filename ?? 'file')
    .replaceAll(/[\r\n"]/g, '')
    .replaceAll(/[\\/]/g, '_')
    .trim() || 'file';
}

/**
 * Escapes XML special characters.
 */
export function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Validates that a buffer starts with the PNG file signature.
 */
export function hasPngMagicBytes(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= PNG_MAGIC.length &&
    buffer.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)
  );
}

/**
 * Validates that a buffer starts with the JPEG file signature.
 */
export function hasJpegMagicBytes(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= JPEG_MAGIC.length &&
    buffer.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC)
  );
}

/**
 * Checks that a remote URL uses http(s) and is well-formed.
 */
export function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Checks whether an href attribute value is safe to render in HTML.
 */
function isSafeHref(href) {
  const trimmed = href.trim();
  if (trimmed === '' || trimmed.startsWith('#')) {
    return true;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

/**
 * Escapes plain text for safe inclusion inside HTML.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Lightweight allowlist HTML sanitizer for admin-authored rich text (TipTap output).
 */
export function sanitizeHtml(input) {
  if (typeof input !== 'string') {
    return '';
  }

  let output = input
    .replace(HTML_COMMENT_RE, '')
    .replace(DANGEROUS_BLOCK_RE, '')
    .replace(DANGEROUS_SINGLE_RE, '');

  output = output.replace(
    /<\/?([a-zA-Z][a-zA-Z0-9]*)(\s[^>]*)?>/g,
    (fullMatch, rawTag, rawAttrs = '') => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_HTML_TAGS.has(tag)) {
        return '';
      }

      if (fullMatch.startsWith('</')) {
        return VOID_HTML_TAGS.has(tag) ? '' : `</${tag}>`;
      }

      if (tag === 'a') {
        const hrefMatch = rawAttrs.match(
          /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
        );
        const hrefValue = hrefMatch
          ? hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? ''
          : '';
        if (!hrefValue || !isSafeHref(hrefValue)) {
          return '<a>';
        }
        const safeHref = escapeHtml(hrefValue);
        const targetMatch = rawAttrs.match(
          /\btarget\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
        );
        const targetValue = (
          targetMatch?.[1] ??
          targetMatch?.[2] ??
          targetMatch?.[3] ??
          ''
        ).toLowerCase();

        if (targetValue === '_blank') {
          return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">`;
        }
        return `<a href="${safeHref}">`;
      }

      return VOID_HTML_TAGS.has(tag) ? `<${tag} />` : `<${tag}>`;
    }
  );

  return output;
}

/**
 * Validates that a username contains only safe identifier characters.
 */
export function isValidUsername(username) {
  return (
    typeof username === 'string' && /^[A-Za-z0-9_-]{1,50}$/.test(username)
  );
}

/**
 * Validates a GameTDB title ID (alphanumeric only).
 */
export function isValidTitleId(titleId) {
  return (
    typeof titleId === 'string' && /^[A-Za-z0-9]{4,20}$/.test(titleId)
  );
}

/**
 * Validates a CMOC 12-digit entry number (dashes stripped before check).
 */
export function isValidCmocEntryNo(entryNo) {
  return typeof entryNo === 'string' && /^\d{12}$/.test(entryNo);
}
