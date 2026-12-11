/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Input sanitization & NoSQL injection guard utilities.
 */

function escapeRegex(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips ASCII control characters (except newline/tab) and trims whitespace.
 */
function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();
}

/**
 * Recursively removes keys starting with "$" or containing "." to prevent
 * MongoDB operator injection in req.body / req.query / req.params.
 */
function stripMongoOperators(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripMongoOperators);
  }
  const cleaned = {};
  for (const [key, val] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      continue;
    }
    cleaned[key] = stripMongoOperators(val);
  }
  return cleaned;
}

function noSqlSanitizeMiddleware(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripMongoOperators(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripMongoOperators(req.params);
  }
  next();
}

module.exports = {
  escapeRegex,
  sanitizeText,
  stripMongoOperators,
  noSqlSanitizeMiddleware,
};
