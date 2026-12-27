const prisma = require("../config/prisma");
const { hashPassword, verifyPassword, dummyVerify } = require("../utils/password");
const { signAccessToken } = require("../utils/jwt");
const { issueAuthCookies } = require("../utils/cookies");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");
const { invalidateShopCache, getCacheStats } = require("../services/cacheService");
const { getLatencySnapshot } = require("../telemetry/metrics");
const { getAllCircuitBreakerStatuses } = require("../utils/circuitBreaker");
const { getQueueStatus } = require("../queues/jobQueue");
const { pingRedis } = require("../config/redis");
const { getEnv } = require("../config/env");
const { getChildLogger, instanceId } = require("../utils/logger");

const log = getChildLogger("admin");

/**
 * Admin Login
 * Auto-seeds initial admin only when ADMIN_PASSWORD is explicitly configured in env
 * (never falls back to a hardcoded password in production).
 */
const adminLogin = async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({
                success: false,
                message: "Username/Email and password are required",
            });
        }

        const env = getEnv();
        const adminCount = await prisma.admin.count();
        if (adminCount === 0) {
            if (env.isProd && !env.ADMIN_PASSWORD) {
                log.error("Attempted admin bootstrap in production without ADMIN_PASSWORD env var");
                return res.status(503).json({
                    success: false,
                    message: "Administrator account is not configured. Set ADMIN_PASSWORD in server environment.",
                });
            }
            const defaultEmail = env.ADMIN_EMAIL || "admin@shopflow.com";
            const defaultUsername = env.ADMIN_USERNAME || "admin";
            const bootstrapPassword = env.ADMIN_PASSWORD || "Admin@123456";

            const passwordHash = await hashPassword(bootstrapPassword);

            await prisma.admin.create({
                data: {
                    email: defaultEmail.toLowerCase().trim(),
                    username: defaultUsername.toLowerCase().trim(),
                    name: "System Administrator",
                    passwordHash,
                    role: "ADMIN",
                },
            });
            log.info({ username: defaultUsername }, "Initialized default admin account with Argon2id");
        }

        const normalizedIdentifier = identifier.trim().toLowerCase();

        const admin = await prisma.admin.findFirst({
            where: {
                OR: [
                    { username: normalizedIdentifier },
                    { email: normalizedIdentifier },
                ],
            },
        });

        if (!admin) {
            await dummyVerify(password);
            return res.status(401).json({
                success: false,
                message: "Invalid administrator credentials",
            });
        }

        const { valid: isMatch, needsRehash } = await verifyPassword(password, admin.passwordHash);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid administrator credentials",
            });
        }

        if (needsRehash) {
            const upgradedHash = await hashPassword(password);
            await prisma.admin.update({
                where: { id: admin.id },
                data: { passwordHash: upgradedHash },
            });
            log.info({ adminId: admin.id }, "Upgraded admin password hash to Argon2id");
        }

        const { token } = signAccessToken({
            id: admin.id,
            username: admin.username,
            email: admin.email,
            role: admin.role || "ADMIN",
        });
        const csrfToken = issueAuthCookies(res, { accessToken: token, role: "ADMIN" });

        return res.status(200).json({
            success: true,
            message: "Admin authenticated successfully",
            token,
            csrfToken,
            admin: {
                id: admin.id,
                name: admin.name,
                username: admin.username,
                email: admin.email,
                role: admin.role,
            },
        });
    } catch (error) {
        log.error({ err: error.message }, "Admin login error");
        return res.status(500).json({
            success: false,
            message: "Admin authentication service error",
        });
    }
};

/**
 * Get comprehensive Admin Dashboard statistics
 */
const getAdminStats = async (req, res) => {
    try {
        const [
            totalVendors,
            totalShops,
            activeShops,
            totalCustomers,
            totalOrders,
            completedOrders,
            revenueAggregate,
            pendingReports,
            underReviewReports,
            resolvedReports,
            dismissedReports,
        ] = await Promise.all([
            prisma.vendor.count(),
            prisma.shop.count(),
            prisma.shop.count({ where: { isActive: true } }),
            prisma.customer.count(),
            prisma.order.count(),
            prisma.order.count({ where: { status: "COMPLETED" } }),
            prisma.order.aggregate({
                _sum: { totalAmount: true },
                where: { status: "COMPLETED" },
            }),
            prisma.report.count({ where: { status: "PENDING" } }),
            prisma.report.count({ where: { status: "UNDER_REVIEW" } }),
            prisma.report.count({ where: { status: "RESOLVED" } }),
            prisma.report.count({ where: { status: "DISMISSED" } }),
        ]);

        const totalRevenue = revenueAggregate._sum.totalAmount || 0;

        return res.status(200).json({
            success: true,
            data: {
                vendors: {
                    total: totalVendors,
                },
                shops: {
                    total: totalShops,
                    active: activeShops,
                    inactive: totalShops - activeShops,
                },
                customers: {
                    total: totalCustomers,
                },
                orders: {
                    total: totalOrders,
                    completed: completedOrders,
                    totalRevenue: Number(totalRevenue),
                },
                reports: {
                    pending: pendingReports,
                    underReview: underReviewReports,
                    resolved: resolvedReports,
                    dismissed: dismissedReports,
                    total: pendingReports + underReviewReports + resolvedReports + dismissedReports,
                },
            },
        });
    } catch (error) {
        console.error("Get admin stats error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load platform statistics",
        });
    }
};

/**
 * Get all Reports with filters
 */
const getAdminReports = async (req, res) => {
    try {
        const { status, category, search } = req.query;

        const where = {};

        if (status && status !== "ALL") {
            where.status = status;
        }

        if (category && category !== "ALL") {
            where.category = category;
        }

        if (search) {
            where.OR = [
                { reportNumber: { contains: search, mode: "insensitive" } },
                { subject: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
                { orderNumber: { contains: search, mode: "insensitive" } },
            ];
        }

        const { page, limit, skip, take, cursor, useCursor } = parsePagination(req.query, { defaultLimit: 25 });

        const [total, reports] = await Promise.all([
            prisma.report.count({ where }),
            prisma.report.findMany({
                where,
                include: {
                    customer: {
                        select: { id: true, mobile: true, email: true },
                    },
                    vendor: {
                        select: { id: true, ownerName: true, mobile: true, email: true },
                    },
                    shop: {
                        select: { id: true, shopName: true, contactNumber: true, address: true, isActive: true },
                    },
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                ...(useCursor ? { cursor: { id: cursor }, skip: 1, take } : { skip, take }),
            }),
        ]);

        return res.status(200).json({
            success: true,
            data: reports,
            pagination: buildPaginationMeta({ page, limit, total, items: reports, useCursor }),
        });
    } catch (error) {
        console.error("Get admin reports error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load reports",
        });
    }
};

/**
 * Update Report Status and add admin review notes
 */
const updateReportStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, adminNotes } = req.body;

        const allowedStatuses = ["PENDING", "UNDER_REVIEW", "RESOLVED", "DISMISSED"];
        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Status must be one of: ${allowedStatuses.join(", ")}`,
            });
        }

        const updateData = {};
        if (status) {
            updateData.status = status;
            if (status === "RESOLVED") {
                updateData.resolvedAt = new Date();
            } else if (status === "PENDING" || status === "UNDER_REVIEW") {
                updateData.resolvedAt = null;
            }
        }

        if (adminNotes !== undefined) {
            updateData.adminNotes = adminNotes;
        }

        const updatedReport = await prisma.report.update({
            where: { id },
            data: updateData,
            include: {
                customer: { select: { id: true, mobile: true, email: true } },
                vendor: { select: { id: true, ownerName: true, mobile: true, email: true } },
                shop: { select: { id: true, shopName: true, contactNumber: true, address: true, isActive: true } },
            },
        });

        return res.status(200).json({
            success: true,
            message: "Report updated successfully",
            data: updatedReport,
        });
    } catch (error) {
        console.error("Update report status error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update report",
        });
    }
};

/**
 * Get all Shops for Admin moderation
 */
const getAdminShops = async (req, res) => {
    try {
        const { search, status } = req.query;

        const where = {};
        if (status === "active") where.isActive = true;
        if (status === "inactive") where.isActive = false;

        if (search) {
            where.OR = [
                { shopName: { contains: search, mode: "insensitive" } },
                { address: { contains: search, mode: "insensitive" } },
                { contactNumber: { contains: search, mode: "insensitive" } },
                {
                    vendor: {
                        ownerName: { contains: search, mode: "insensitive" },
                    },
                },
            ];
        }

        const { page, limit, skip, take, cursor, useCursor } = parsePagination(req.query, { defaultLimit: 25 });

        const [total, shops] = await Promise.all([
            prisma.shop.count({ where }),
            prisma.shop.findMany({
                where,
                include: {
                    vendor: {
                        select: { id: true, ownerName: true, email: true, mobile: true, isActive: true },
                    },
                    _count: {
                        select: {
                            products: true,
                            orders: true,
                            reports: true,
                        },
                    },
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                ...(useCursor ? { cursor: { id: cursor }, skip: 1, take } : { skip, take }),
            }),
        ]);

        return res.status(200).json({
            success: true,
            data: shops,
            pagination: buildPaginationMeta({ page, limit, total, items: shops, useCursor }),
        });
    } catch (error) {
        console.error("Get admin shops error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load shops",
        });
    }
};

/**
 * Toggle Shop Active Status (Activate / Suspend)
 */
const toggleShopStatus = async (req, res) => {
    try {
        const { shopId } = req.params;

        const shop = await prisma.shop.findUnique({
            where: { id: shopId },
            include: { vendor: true },
        });

        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }

        const newStatus = !shop.isActive;

        const updatedShop = await prisma.shop.update({
            where: { id: shopId },
            data: {
                isActive: newStatus,
            },
            include: { vendor: true },
        });

        // Sync vendor account status with shop status
        if (shop.vendorId) {
            await prisma.vendor.update({
                where: { id: shop.vendorId },
                data: { isActive: newStatus },
            });
        }

        // When suspending, create an alert notification for the vendor's dashboard
        if (!newStatus) {
            try {
                await prisma.notification.create({
                    data: {
                        shopId: shop.id,
                        type: "OUT_OF_STOCK",
                        title: "Account & Shop Suspended by Platform Admin",
                        message: "Your shop and vendor account have been suspended by platform administration until further action is taken. Storefront discovery is marked as suspended and ordering is paused. Please contact admin support.",
                    },
                });
            } catch (notifErr) {
                console.warn("Could not create suspension notification:", notifErr.message);
            }
        }

        await invalidateShopCache(updatedShop.id, updatedShop.shopId);

        return res.status(200).json({
            success: true,
            message: `Shop "${updatedShop.shopName}" has been ${updatedShop.isActive ? "activated" : "suspended"}`,
            data: updatedShop,
        });
    } catch (error) {
        console.error("Toggle shop status error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update shop status",
        });
    }
};

/**
 * Get all Customer accounts for Admin moderation
 */
const getAdminCustomers = async (req, res) => {
    try {
        const { search, status } = req.query;

        const where = {};
        if (status === "active") where.isActive = true;
        if (status === "inactive") where.isActive = false;

        if (search) {
            where.OR = [
                { mobile: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
            ];
        }

        const { page, limit, skip, take, cursor, useCursor } = parsePagination(req.query, { defaultLimit: 25 });

        const [total, customers] = await Promise.all([
            prisma.customer.count({ where }),
            prisma.customer.findMany({
                where,
                select: {
                    id: true,
                    mobile: true,
                    email: true,
                    isActive: true,
                    mobileVerified: true,
                    emailVerified: true,
                    createdAt: true,
                    _count: {
                        select: {
                            orders: true,
                            reports: true,
                        },
                    },
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                ...(useCursor ? { cursor: { id: cursor }, skip: 1, take } : { skip, take }),
            }),
        ]);

        return res.status(200).json({
            success: true,
            data: customers,
            pagination: buildPaginationMeta({ page, limit, total, items: customers, useCursor }),
        });
    } catch (error) {
        console.error("Get admin customers error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load customers",
        });
    }
};

/**
 * Toggle Customer Active / Suspended Status
 */
const toggleCustomerStatus = async (req, res) => {
    try {
        const { customerId } = req.params;

        const customer = await prisma.customer.findUnique({
            where: { id: customerId },
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer account not found",
            });
        }

        const newStatus = !customer.isActive;

        const updatedCustomer = await prisma.customer.update({
            where: { id: customerId },
            data: { isActive: newStatus },
        });

        return res.status(200).json({
            success: true,
            message: `Customer account (${updatedCustomer.mobile}) has been ${updatedCustomer.isActive ? "activated" : "suspended"}`,
            data: updatedCustomer,
        });
    } catch (error) {
        console.error("Toggle customer status error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update customer status",
        });
    }
};

/**
 * Update Admin Password
 */
const updateAdminPassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Current password and new password are required",
            });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 6 characters long",
            });
        }

        const admin = await prisma.admin.findUnique({
            where: { id: req.admin.id },
        });

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin account not found",
            });
        }

        const { valid: isMatch } = await verifyPassword(currentPassword, admin.passwordHash);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect",
            });
        }

        const passwordHash = await hashPassword(newPassword);

        await prisma.admin.update({
            where: { id: admin.id },
            data: { passwordHash },
        });

        return res.status(200).json({
            success: true,
            message: "Password updated successfully",
        });
    } catch (error) {
        log.error({ err: error.message }, "Update admin password error");
        return res.status(500).json({
            success: false,
            message: "Failed to update password",
        });
    }
};

/**
 * Live p95/p99 API Latency & Error Metrics (Admin-only JSON endpoint)
 */
const getAdminMetrics = async (req, res) => {
    const windowMinutes = Math.min(60, Math.max(1, Number.parseInt(req.query.windowMinutes, 10) || 15));
    return res.status(200).json({
        success: true,
        data: getLatencySnapshot(windowMinutes * 60 * 1000),
    });
};

/**
 * Live Operations Health Snapshot: Redis, Cache Hit Rate, Job Queue, Circuit Breakers, Instance ID
 */
const getAdminOps = async (req, res) => {
    try {
        const [redis, queue] = await Promise.all([pingRedis(), getQueueStatus()]);
        return res.status(200).json({
            success: true,
            data: {
                instanceId,
                redis,
                cache: getCacheStats(),
                queue,
                circuitBreakers: getAllCircuitBreakerStatuses(),
                latency: getLatencySnapshot(15 * 60 * 1000),
                timestamp: new Date().toISOString(),
            },
        });
    } catch (error) {
        log.error({ err: error.message }, "Get admin ops error");
        return res.status(500).json({
            success: false,
            message: "Failed to load operational diagnostics",
        });
    }
};

module.exports = {
    adminLogin,
    getAdminStats,
    getAdminReports,
    updateReportStatus,
    getAdminShops,
    toggleShopStatus,
    getAdminCustomers,
    toggleCustomerStatus,
    updateAdminPassword,
    getAdminMetrics,
    getAdminOps,
};
