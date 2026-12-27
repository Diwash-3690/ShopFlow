/**
 * Centralized Role-Based Access Control (RBAC) policy for ShopFlow.
 * Single source of truth for roles, permissions, and ownership checks.
 */

const ROLES = Object.freeze({
  CUSTOMER: "CUSTOMER",
  VENDOR: "VENDOR",
  ADMIN: "ADMIN",
  SUPER_ADMIN: "SUPER_ADMIN",
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.CUSTOMER]: new Set([
    "customer:profile",
    "order:create_online",
    "order:submit_payment",
    "order:read_own",
    "report:create",
    "report:read_own",
    "bill:read_own",
  ]),
  [ROLES.VENDOR]: new Set([
    "vendor:profile",
    "shop:manage",
    "category:manage",
    "product:manage",
    "media:upload",
    "notification:manage",
    "dashboard:vendor",
    "order:read_shop",
    "order:create_walkin",
    "order:verify_payment",
    "order:reject_payment",
    "order:complete",
    "report:create",
    "report:read_own",
    "bill:read_shop",
  ]),
  [ROLES.ADMIN]: new Set([
    "admin:stats",
    "admin:reports",
    "admin:moderate_shops",
    "admin:moderate_customers",
    "admin:password",
    "admin:metrics",
    "admin:ops",
  ]),
  [ROLES.SUPER_ADMIN]: new Set(["*"]),
});

function getRequestRole(req) {
  if (req.auth?.role) return req.auth.role;
  if (req.admin) return req.admin.role === ROLES.SUPER_ADMIN ? ROLES.SUPER_ADMIN : ROLES.ADMIN;
  if (req.vendor) return ROLES.VENDOR;
  if (req.customer) return ROLES.CUSTOMER;
  return null;
}

function hasPermission(role, permission) {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return perms.has("*") || perms.has(permission);
}

/**
 * Require the authenticated principal to hold one of the allowed roles.
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const role = getRequestRole(req);
    if (!role) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHENTICATED",
        message: "Authentication required",
      });
    }
    if (role !== ROLES.SUPER_ADMIN && !allowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ROLE",
        message: `Access forbidden: requires role ${allowedRoles.join(" or ")}`,
      });
    }
    return next();
  };
}

/**
 * Require the authenticated principal to possess every listed permission.
 */
function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    const role = getRequestRole(req);
    if (!role) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHENTICATED",
        message: "Authentication required",
      });
    }
    const missing = requiredPermissions.filter((p) => !hasPermission(role, p));
    if (missing.length > 0) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_PERMISSION",
        message: `Access forbidden: missing permission (${missing.join(", ")})`,
      });
    }
    return next();
  };
}

/**
 * Require that a vendor has an active registered shop before accessing shop-scoped mutations.
 */
function requireActiveShop(req, res, next) {
  if (!req.shop) {
    return res.status(403).json({
      success: false,
      code: "SHOP_REQUIRED",
      message: "Please register your shop first.",
    });
  }
  if (req.shop.isActive === false) {
    return res.status(403).json({
      success: false,
      code: "SHOP_SUSPENDED",
      message: "Your shop is currently suspended by platform administration.",
    });
  }
  return next();
}

/**
 * Require that an authenticated customer account is not suspended before mutating orders/reports.
 */
function requireActiveCustomer(req, res, next) {
  if (!req.customer) {
    return res.status(401).json({
      success: false,
      code: "UNAUTHENTICATED",
      message: "Customer authentication required",
    });
  }
  if (req.customer.isActive === false) {
    return res.status(403).json({
      success: false,
      code: "ACCOUNT_SUSPENDED",
      message: "Your customer account is suspended. Ordering and submissions are disabled.",
    });
  }
  return next();
}

module.exports = {
  ROLES,
  ROLE_PERMISSIONS,
  getRequestRole,
  hasPermission,
  requireRole,
  requirePermission,
  requireActiveShop,
  requireActiveCustomer,
};
