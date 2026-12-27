const prisma = require("../config/prisma");
const { getOrSet } = require("../services/cacheService");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("dashboard");

/**
 * Helper to compute profit per window using a single parameterized PostgreSQL aggregation query
 * instead of loading every historical order + item row into Node.js memory.
 */
async function aggregateProfitWindows(shopId, startOfToday, sevenDaysAgo, thirtyDaysAgo) {
  const rows = await prisma.$queryRaw`
    SELECT
      COALESCE(SUM(CASE WHEN o."createdAt" >= ${startOfToday} THEN GREATEST(0, (oi."unitPrice" - COALESCE(p."costPrice", 0)) * oi."quantity") ELSE 0 END), 0)::float8 AS today_profit,
      COALESCE(SUM(CASE WHEN o."createdAt" >= ${sevenDaysAgo} THEN GREATEST(0, (oi."unitPrice" - COALESCE(p."costPrice", 0)) * oi."quantity") ELSE 0 END), 0)::float8 AS weekly_profit,
      COALESCE(SUM(CASE WHEN o."createdAt" >= ${thirtyDaysAgo} THEN GREATEST(0, (oi."unitPrice" - COALESCE(p."costPrice", 0)) * oi."quantity") ELSE 0 END), 0)::float8 AS monthly_profit,
      COALESCE(SUM(GREATEST(0, (oi."unitPrice" - COALESCE(p."costPrice", 0)) * oi."quantity")), 0)::float8 AS total_profit
    FROM "Order" o
    INNER JOIN "Payment" pay ON pay."orderId" = o."id" AND pay."status" = 'VERIFIED'
    INNER JOIN "OrderItem" oi ON oi."orderId" = o."id"
    LEFT JOIN "Product" p ON p."id" = oi."productId"
    WHERE o."shopId" = ${shopId}
  `;
  const row = rows?.[0] || {};
  return {
    todayProfit: parseFloat(Number(row.today_profit || 0).toFixed(2)),
    weeklyProfit: parseFloat(Number(row.weekly_profit || 0).toFixed(2)),
    monthlyProfit: parseFloat(Number(row.monthly_profit || 0).toFixed(2)),
    totalProfit: parseFloat(Number(row.total_profit || 0).toFixed(2)),
  };
}

// @desc    Get comprehensive sales and inventory dashboard summary for a vendor
//          Calculated strictly from verified payments using O(1)-memory SQL aggregations + cache-aside
// @route   GET /api/dashboard/vendor-summary
const getVendorDashboardSummary = async (req, res) => {
  try {
    const shopId = req.shop?.id;
    if (!shopId) {
      return res.status(403).json({
        success: false,
        message: "Vendor shop profile is required",
      });
    }

    const { value: summary, cacheStatus } = await getOrSet(
      `vendor_dash:${shopId}`,
      "summary",
      20, // short 20s TTL + immediate invalidation on order/product writes
      async () => {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const sevenDaysAgo = new Date(startOfToday);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const thirtyDaysAgo = new Date(startOfToday);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const verifiedWhere = { shopId, payment: { status: "VERIFIED" } };

        const [
          todayAgg,
          weeklyAgg,
          monthlyAgg,
          totalAgg,
          profitWindows,
          channelGroups,
          statusGroups,
          pendingPaymentCount,
          totalProducts,
          outOfStockProducts,
          lowStockProducts,
          totalCategories,
          recentOrders,
        ] = await Promise.all([
          prisma.order.aggregate({
            where: { ...verifiedWhere, createdAt: { gte: startOfToday } },
            _sum: { totalAmount: true },
            _count: { _all: true },
          }),
          prisma.order.aggregate({
            where: { ...verifiedWhere, createdAt: { gte: sevenDaysAgo } },
            _sum: { totalAmount: true },
          }),
          prisma.order.aggregate({
            where: { ...verifiedWhere, createdAt: { gte: thirtyDaysAgo } },
            _sum: { totalAmount: true },
          }),
          prisma.order.aggregate({
            where: verifiedWhere,
            _sum: { totalAmount: true },
            _count: { _all: true },
          }),
          aggregateProfitWindows(shopId, startOfToday, sevenDaysAgo, thirtyDaysAgo).catch(() => ({
            todayProfit: 0,
            weeklyProfit: 0,
            monthlyProfit: 0,
            totalProfit: 0,
          })),
          prisma.order.groupBy({
            by: ["orderType"],
            where: verifiedWhere,
            _sum: { totalAmount: true },
            _count: { _all: true },
          }),
          prisma.order.groupBy({
            by: ["status"],
            where: verifiedWhere,
            _count: { _all: true },
          }),
          prisma.order.count({
            where: { shopId, payment: { status: "PENDING" } },
          }),
          prisma.product.count({ where: { shopId, isDeleted: false } }),
          prisma.product.count({ where: { shopId, isDeleted: false, stockQuantity: { lte: 0 } } }),
          prisma.product.count({ where: { shopId, isDeleted: false, stockQuantity: { gt: 0, lte: 5 } } }),
          prisma.category.count({ where: { shopId } }),
          // Strictly bounded recent 5 orders (no full-table scan!)
          prisma.order.findMany({
            where: verifiedWhere,
            take: 5,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              orderNumber: true,
              pickupId: true,
              orderType: true,
              status: true,
              totalAmount: true,
              createdAt: true,
              customer: { select: { mobile: true } },
              payment: { select: { method: true } },
              bill: { select: { billNumber: true } },
              _count: { select: { items: true } },
            },
          }),
        ]);

        const onlineChannel = channelGroups.find((g) => g.orderType === "ONLINE");
        const walkInChannel = channelGroups.find((g) => g.orderType === "WALK_IN");
        const awaitingPickupCount =
          statusGroups.find((g) => g.status === "AWAITING_PICKUP")?._count?._all || 0;
        const completedOrdersCount =
          statusGroups.find((g) => g.status === "COMPLETED")?._count?._all || 0;

        const recentSales = recentOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          pickupId: o.pickupId,
          orderType: o.orderType,
          status: o.status,
          customerMobile: o.customer?.mobile || "Walk-in Counter",
          itemCount: o._count?.items || 0,
          totalAmount: parseFloat(o.totalAmount || 0),
          paymentMethod: o.payment?.method || "UPI",
          billNumber: o.bill?.billNumber || null,
          createdAt: o.createdAt,
        }));

        return {
          sales: {
            today: parseFloat(Number(todayAgg._sum.totalAmount || 0).toFixed(2)),
            todayOrdersCount: todayAgg._count._all || 0,
            todayProfit: profitWindows.todayProfit,
            weekly: parseFloat(Number(weeklyAgg._sum.totalAmount || 0).toFixed(2)),
            weeklyProfit: profitWindows.weeklyProfit,
            monthly: parseFloat(Number(monthlyAgg._sum.totalAmount || 0).toFixed(2)),
            monthlyProfit: profitWindows.monthlyProfit,
            total: parseFloat(Number(totalAgg._sum.totalAmount || 0).toFixed(2)),
            totalProfit: profitWindows.totalProfit,
          },
          channels: {
            onlineCount: onlineChannel?._count?._all || 0,
            onlineAmount: parseFloat(Number(onlineChannel?._sum?.totalAmount || 0).toFixed(2)),
            walkInCount: walkInChannel?._count?._all || 0,
            walkInAmount: parseFloat(Number(walkInChannel?._sum?.totalAmount || 0).toFixed(2)),
          },
          orderStatus: {
            pendingPaymentCount,
            awaitingPickupCount,
            completedOrdersCount,
            totalVerifiedOrders: totalAgg._count._all || 0,
          },
          inventory: {
            totalProducts,
            outOfStockProducts,
            lowStockProducts,
            totalCategories,
          },
          recentSales,
        };
      }
    );

    res.setHeader("X-Cache", cacheStatus);
    return res.status(200).json({ success: true, summary });
  } catch (error) {
    log.error({ err: error.message }, "getVendorDashboardSummary error");
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch vendor dashboard summary",
    });
  }
};

// @desc    Get shopping summary for an authenticated customer using SQL aggregations
// @route   GET /api/dashboard/customer-summary
const getCustomerDashboardSummary = async (req, res) => {
  try {
    const customerId = req.customer?.id;
    if (!customerId) {
      return res.status(401).json({
        success: false,
        message: "Customer authentication required",
      });
    }

    const [totalOrders, verifiedAgg, activePickupsCount, completedCount, distinctShops] =
      await Promise.all([
        prisma.order.count({ where: { customerId } }),
        prisma.order.aggregate({
          where: { customerId, payment: { status: "VERIFIED" } },
          _sum: { totalAmount: true },
        }),
        prisma.order.count({
          where: { customerId, status: "AWAITING_PICKUP", payment: { status: "VERIFIED" } },
        }),
        prisma.order.count({
          where: { customerId, status: "COMPLETED" },
        }),
        prisma.order.findMany({
          where: { customerId },
          distinct: ["shopId"],
          select: { shopId: true },
        }),
      ]);

    return res.status(200).json({
      success: true,
      summary: {
        totalOrders,
        activePickupsCount,
        completedCount,
        totalSpent: parseFloat(Number(verifiedAgg._sum.totalAmount || 0).toFixed(2)),
        shopsCount: distinctShops.length,
      },
    });
  } catch (error) {
    log.error({ err: error.message }, "getCustomerDashboardSummary error");
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch customer summary",
    });
  }
};

module.exports = {
  getVendorDashboardSummary,
  getCustomerDashboardSummary,
  getDashboardSummary: getVendorDashboardSummary,
};
