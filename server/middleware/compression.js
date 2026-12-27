const zlib = require("zlib");

const COMPRESSIBLE_TYPES =
  /^(text\/|application\/json|application\/javascript|application\/xml|application\/xhtml\+xml|image\/svg\+xml|application\/wasm)/i;

const THRESHOLD_BYTES = 1024;

function appendVaryAcceptEncoding(res) {
  const existing = res.getHeader("Vary");
  if (!existing) {
    res.setHeader("Vary", "Accept-Encoding");
    return;
  }
  const str = String(existing);
  if (!/accept-encoding/i.test(str)) {
    res.setHeader("Vary", `${str}, Accept-Encoding`);
  }
}

function chooseEncoding(acceptEncoding = "") {
  const header = String(acceptEncoding).toLowerCase();
  if (!header) return null;

  // Prefer Brotli (br) when client advertises it with non-zero quality
  if (/\bbr\b/.test(header) && !/\bbr\s*;\s*q=0(?:\.0+)?\b/.test(header)) {
    return "br";
  }
  if (/\bgzip\b/.test(header) && !/\bgzip\s*;\s*q=0(?:\.0+)?\b/.test(header)) {
    return "gzip";
  }
  return null;
}

/**
 * Native Node.js zlib Brotli-first compression middleware.
 * - Prioritizes Brotli (quality 4: sweet spot for dynamic JSON CPU vs size)
 * - Falls back cleanly to Gzip (level 6)
 * - Respects threshold (1 KiB), MIME types, Cache-Control: no-transform, and x-no-compression
 * - Handles small/buffered responses AND streaming responses accurately
 */
function brotliCompression({ threshold = THRESHOLD_BYTES, brotliQuality = 4, gzipLevel = 6 } = {}) {
  return (req, res, next) => {
    if (req.method === "HEAD" || req.headers["x-no-compression"]) {
      return next();
    }

    appendVaryAcceptEncoding(res);
    const encoding = chooseEncoding(req.headers["accept-encoding"]);
    if (!encoding) return next();

    const originalWrite = res.write;
    const originalEnd = res.end;
    const originalSetHeader = res.setHeader;

    let compressor = null;
    let decided = false;
    let bypassed = false;
    let bufferedChunks = [];
    let bufferedLength = 0;

    const shouldCompress = () => {
      if (res.getHeader("Content-Encoding")) return false;
      const cc = String(res.getHeader("Cache-Control") || "");
      if (/no-transform/i.test(cc)) return false;
      if (res.statusCode === 204 || res.statusCode === 304) return false;
      const ct = String(res.getHeader("Content-Type") || "");
      if (!COMPRESSIBLE_TYPES.test(ct)) return false;
      return true;
    };

    const createCompressor = () => {
      if (encoding === "br") {
        return zlib.createBrotliCompress({
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: brotliQuality,
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
          },
        });
      }
      return zlib.createGzip({ level: gzipLevel });
    };

    const startCompressor = () => {
      compressor = createCompressor();
      res.removeHeader("Content-Length");
      originalSetHeader.call(res, "Content-Encoding", encoding);
      compressor.on("data", (chunk) => {
        originalWrite.call(res, chunk);
      });
      compressor.on("end", () => {
        originalEnd.call(res);
      });
      compressor.on("error", () => {
        if (!res.writableEnded) {
          originalEnd.call(res);
        }
      });
    };

    const flushBypassed = () => {
      bypassed = true;
      decided = true;
      for (const c of bufferedChunks) {
        originalWrite.call(res, c.chunk, c.enc);
      }
      bufferedChunks = [];
      bufferedLength = 0;
    };

    res.write = function patchedWrite(chunk, enc, cb) {
      if (bypassed) return originalWrite.call(res, chunk, enc, cb);
      if (compressor) return compressor.write(chunk, enc, cb);

      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof enc === "string" ? enc : undefined);
      bufferedChunks.push({ chunk: buf, enc: undefined });
      bufferedLength += buf.length;

      if (!decided && bufferedLength >= threshold) {
        decided = true;
        if (!shouldCompress()) {
          flushBypassed();
          if (typeof cb === "function") cb();
          return true;
        }
        startCompressor();
        for (const c of bufferedChunks) {
          compressor.write(c.chunk);
        }
        bufferedChunks = [];
        bufferedLength = 0;
      }
      if (typeof cb === "function") cb();
      return true;
    };

    res.end = function patchedEnd(chunk, enc, cb) {
      if (bypassed) return originalEnd.call(res, chunk, enc, cb);
      if (compressor) {
        if (chunk) compressor.write(chunk, typeof enc === "string" ? enc : undefined);
        return compressor.end(typeof enc === "function" ? enc : cb);
      }

      if (chunk !== undefined && chunk !== null && typeof chunk !== "function") {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof enc === "string" ? enc : undefined);
        bufferedChunks.push({ chunk: buf, enc: undefined });
        bufferedLength += buf.length;
      }

      if (!decided) {
        decided = true;
        const contentLenHeader = Number(res.getHeader("Content-Length") || 0);
        const totalLen = Math.max(bufferedLength, contentLenHeader);
        if (totalLen < threshold || !shouldCompress()) {
          flushBypassed();
          return originalEnd.call(res, typeof chunk === "function" ? chunk : typeof enc === "function" ? enc : cb);
        }
        startCompressor();
        for (const c of bufferedChunks) {
          compressor.write(c.chunk);
        }
        bufferedChunks = [];
        bufferedLength = 0;
        return compressor.end(typeof chunk === "function" ? chunk : typeof enc === "function" ? enc : cb);
      }

      return originalEnd.call(res, chunk, enc, cb);
    };

    next();
  };
}

module.exports = {
  brotliCompression,
  chooseEncoding,
};
