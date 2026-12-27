const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Parse offset and/or cursor pagination parameters from Express req.query.
 * Clamps limit strictly to [1, 100] and page >= 1 to protect DB memory & latency.
 */
function parsePagination(query = {}, { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}) {
  const rawLimit = Number.parseInt(query.limit, 10);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0
    ? Math.min(rawLimit, maxLimit)
    : defaultLimit;

  const rawPage = Number.parseInt(query.page, 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const cursor =
    typeof query.cursor === "string" && query.cursor.trim().length > 0
      ? decodeCursor(query.cursor.trim())
      : null;

  const useCursor = Boolean(cursor);
  const skip = useCursor ? 0 : (page - 1) * limit;

  return {
    page,
    limit,
    skip,
    take: limit,
    cursor,
    useCursor,
  };
}

function encodeCursor(id) {
  if (!id) return null;
  return Buffer.from(JSON.stringify({ id: String(id) }), "utf8").toString("base64url");
}

function decodeCursor(raw) {
  try {
    // Allow plain safe IDs as fallback for ergonomic API callers
    if (/^[A-Za-z0-9_-]{8,64}$/.test(raw)) {
      const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
      if (parsed && typeof parsed.id === "string" && parsed.id.length > 0) {
        return parsed.id;
      }
    }
  } catch {
    // fall through
  }
  return null;
}

/**
 * Build standardized pagination metadata.
 */
function buildPaginationMeta({ page, limit, total, items = [], useCursor = false, idKey = "id" }) {
  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);
  const hasNextPage = useCursor ? items.length === limit : page * limit < total;
  const hasPrevPage = useCursor ? false : page > 1;
  const lastItem = items.length > 0 ? items[items.length - 1] : null;
  const nextCursor = hasNextPage && lastItem?.[idKey] ? encodeCursor(lastItem[idKey]) : null;

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage,
    hasPrevPage,
    nextCursor,
  };
}

module.exports = {
  parsePagination,
  buildPaginationMeta,
  encodeCursor,
  decodeCursor,
  DEFAULT_LIMIT,
  MAX_LIMIT,
};
