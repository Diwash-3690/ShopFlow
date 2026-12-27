const { z } = require("zod");

/**
 * Detect obviously malicious raw SQL injection probes inside identifier/sort fields.
 * NOTE: Primary SQLi defense is ALWAYS Prisma parameterized queries; this adds defense-in-depth.
 */
const SAFE_SORT_ALLOWLISTS = {
  products: new Set(["name", "sellingPrice", "stockQuantity", "createdAt", "updatedAt"]),
  orders: new Set(["createdAt", "totalAmount", "status", "orderNumber"]),
  shops: new Set(["shopName", "createdAt"]),
  reports: new Set(["createdAt", "status", "category"]),
};

function sanitizeSortField(field, resource, fallback = "createdAt") {
  const allow = SAFE_SORT_ALLOWLISTS[resource];
  if (!allow || typeof field !== "string") return fallback;
  return allow.has(field) ? field : fallback;
}

function sanitizeSortOrder(order, fallback = "desc") {
  return String(order || "").toLowerCase() === "asc" ? "asc" : fallback;
}

/**
 * Express middleware validating req.body, req.query, and/or req.params against Zod schemas.
 * Strips unknown keys by default (mass-assignment protection).
 */
function validate({ body, query, params } = {}) {
  return (req, res, next) => {
    const errors = [];

    if (params) {
      const parsed = params.safeParse(req.params);
      if (!parsed.success) {
        errors.push(...parsed.error.issues.map((i) => ({ source: "params", path: i.path.join("."), message: i.message })));
      } else {
        req.params = parsed.data;
      }
    }

    if (query) {
      const parsed = query.safeParse(req.query);
      if (!parsed.success) {
        errors.push(...parsed.error.issues.map((i) => ({ source: "query", path: i.path.join("."), message: i.message })));
      } else {
        req.validatedQuery = parsed.data;
        // Express 5 exposes req.query as a getter; shadow it on the request instance cleanly
        Object.defineProperty(req, "query", {
          value: parsed.data,
          configurable: true,
          enumerable: true,
          writable: true,
        });
      }
    }

    if (body) {
      const parsed = body.safeParse(req.body ?? {});
      if (!parsed.success) {
        errors.push(...parsed.error.issues.map((i) => ({ source: "body", path: i.path.join("."), message: i.message })));
      } else {
        req.body = parsed.data;
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: errors[0].message || "Invalid request input",
        errors,
      });
    }

    return next();
  };
}

// Reusable safe schema primitives
const safeId = z
  .string()
  .trim()
  .min(1, "ID is required")
  .max(64, "ID is too long")
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid identifier format");

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().trim().max(128).optional(),
});

const safeSearchString = z
  .string()
  .trim()
  .max(120, "Search query is too long")
  .transform((s) => s.replace(/[\0-\x1F\x7F]/g, ""));

const orderItemSchema = z.object({
  productId: safeId,
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(10000),
});

const schemas = {
  shopIdParam: z.object({ shopId: safeId }),
  orderIdParam: z.object({ orderId: safeId }),
  idParam: z.object({ id: safeId }),
  customerIdParam: z.object({ customerId: safeId }),

  shopSearchQuery: paginationQuery.extend({
    query: safeSearchString.optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radius: z.coerce.number().min(0.1).max(50).optional(),
  }),

  reverseGeocodeQuery: z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
  }),

  calculateCheckoutBody: z.object({
    shopId: safeId,
    items: z.array(orderItemSchema).min(1, "Your cart is empty").max(100),
  }),

  createOnlineOrderBody: z.object({
    shopId: safeId,
    items: z.array(orderItemSchema).min(1, "Cart cannot be empty").max(100),
  }),

  createWalkInOrderBody: z.object({
    items: z.array(orderItemSchema).min(1, "Items are required").max(100),
    paymentMethod: z.enum(["CASH", "UPI", "cash", "upi"]).default("CASH"),
    providerTransactionId: z.string().trim().max(120).optional(),
  }),

  submitPaymentBody: z.object({
    providerTransactionId: z.string().trim().min(6, "UPI Reference / UTR must be at least 6 characters").max(120),
  }),

  verifyPaymentBody: z.object({
    providerTransactionId: z.string().trim().max(120).optional(),
  }).optional(),

  productQuery: paginationQuery.extend({
    search: safeSearchString.optional(),
    categoryId: safeId.or(z.literal("ALL")).optional(),
    status: z.enum(["ALL", "AVAILABLE", "OUT_OF_STOCK"]).optional(),
  }),

  publicProductQuery: paginationQuery.extend({
    search: safeSearchString.optional(),
    categoryId: safeId.or(z.literal("ALL")).optional(),
  }),

  vendorOrderQuery: paginationQuery.extend({
    status: z.enum(["ALL", "AWAITING_PICKUP", "COMPLETED"]).optional(),
    type: z.enum(["ALL", "ONLINE", "WALK_IN"]).optional(),
    paymentStatus: z.enum(["ALL", "PENDING", "VERIFIED", "FAILED"]).optional(),
    search: safeSearchString.optional(),
  }),

  adminListQuery: paginationQuery.extend({
    status: z.string().trim().max(32).optional(),
    category: z.string().trim().max(40).optional(),
    search: safeSearchString.optional(),
  }),

  loginBody: z.object({
    identifier: z.string().trim().max(160).optional(),
    mobile: z.string().trim().max(20).optional(),
    name: z.string().trim().max(100).optional(),
    password: z.string().min(1, "Password is required").max(128),
  }),
};

module.exports = {
  validate,
  schemas,
  sanitizeSortField,
  sanitizeSortOrder,
  safeId,
  paginationQuery,
  safeSearchString,
};
