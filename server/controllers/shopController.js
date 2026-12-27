const prisma = require("../config/prisma");
const generateShopId = require("../utils/generateShopId");
const { getOrSet, hashKeyPart, invalidateShopCache } = require("../services/cacheService");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");
const { getCircuitBreaker } = require("../utils/circuitBreaker");
const { getEnv } = require("../config/env");
const { getChildLogger } = require("../utils/logger");
const { withSpan } = require("../telemetry/tracing");

const log = getChildLogger("shops");

const nominatimBreaker = getCircuitBreaker("nominatim-geocode", {
    failureThreshold: 3,
    resetTimeoutMs: 30_000,
    timeoutMs: 4_000,
});

const bdcBreaker = getCircuitBreaker("bigdatacloud-geocode", {
    failureThreshold: 3,
    resetTimeoutMs: 30_000,
    timeoutMs: 4_000,
});

/**
 * Calculate distance between two GPS points in kilometers using Haversine formula.
 */
const calculateHaversineDistanceKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371; // Earth's radius in km

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
};

// @desc    Register a new Shop for the authenticated vendor
// @route   POST /api/shops
const createShop = async (req, res) => {
    try {
        const vendorId = req.vendor.id;

        // Ensure vendor doesn't already own a shop
        const existingShop = await prisma.shop.findUnique({
            where: { vendorId },
        });

        if (existingShop) {
            return res.status(400).json({
                success: false,
                message: "You have already registered a shop. Each vendor manages one shop.",
                shop: existingShop,
            });
        }

        const {
            shopName,
            address,
            contactNumber,
            latitude,
            longitude,
            upiId,
            shopNumber,
        } = req.body;

        if (!shopName || !address || !contactNumber) {
            return res.status(400).json({
                success: false,
                message: "Shop name, address, and contact number are required",
            });
        }

        // UPI ID is mandatory for shop registration to support direct customer counter-pickup payments
        if (!upiId || !upiId.trim()) {
            return res.status(400).json({
                success: false,
                message: "Shop UPI ID is mandatory for receiving customer direct payments",
            });
        }

        // Validate UPI ID format (e.g. merchant@okhdfcbank or 9876543210@paytm)
        if (!/^[\w.\-_]{2,256}@[a-zA-Z0-9.\-_]{2,64}$/.test(upiId.trim())) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid UPI ID (e.g., shopname@okhdfcbank or 9876543210@paytm)",
            });
        }

        // Generate unique Shop ID
        const shopId = await generateShopId();

        const latFloat = latitude !== undefined && latitude !== null && latitude !== "" ? parseFloat(latitude) : null;
        const lonFloat = longitude !== undefined && longitude !== null && longitude !== "" ? parseFloat(longitude) : null;

        const shop = await prisma.shop.create({
            data: {
                vendorId,
                shopId,
                shopName: shopName.trim(),
                address: address.trim(),
                contactNumber: contactNumber.trim(),
                shopNumber: shopNumber && shopNumber.trim() ? shopNumber.trim() : null,
                latitude: latFloat,
                longitude: lonFloat,
                upiId: upiId.trim(),
            },
        });

        await invalidateShopCache(shop.id, shop.shopId);

        return res.status(201).json({
            success: true,
            message: "Shop registered successfully",
            shop,
        });
    } catch (error) {
        console.error("createShop error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to register shop",
        });
    }
};

// @desc    Get authenticated vendor's shop profile
// @route   GET /api/shops/me
const getMyShop = async (req, res) => {
    try {
        const vendorId = req.vendor.id;

        const shop = await prisma.shop.findUnique({
            where: { vendorId },
            include: {
                _count: {
                    select: {
                        products: {
                            where: { isDeleted: false },
                        },
                        categories: true,
                        orders: true,
                    },
                },
            },
        });

        if (!shop) {
            return res.status(200).json({
                success: true,
                hasShop: false,
                shop: null,
            });
        }

        return res.status(200).json({
            success: true,
            hasShop: true,
            shop,
        });
    } catch (error) {
        console.error("getMyShop error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve shop details",
        });
    }
};

// @desc    Update authenticated vendor's shop profile
// @route   PUT /api/shops/me
const updateMyShop = async (req, res) => {
    try {
        const vendorId = req.vendor.id;

        const existingShop = await prisma.shop.findUnique({
            where: { vendorId },
        });

        if (!existingShop) {
            return res.status(404).json({
                success: false,
                message: "No registered shop found for your account",
            });
        }

        const {
            shopName,
            address,
            contactNumber,
            latitude,
            longitude,
            upiId,
            shopNumber,
        } = req.body;

        if (upiId && !/^[\w.\-_]{2,256}@[a-zA-Z0-9.\-_]{2,64}$/.test(upiId.trim())) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid UPI ID (e.g., shopname@okhdfcbank or 9876543210@paytm)",
            });
        }

        const updateData = {};
        if (shopName) updateData.shopName = shopName.trim();
        if (address) updateData.address = address.trim();
        if (contactNumber) updateData.contactNumber = contactNumber.trim();
        if (latitude !== undefined) updateData.latitude = latitude !== "" && latitude !== null ? parseFloat(latitude) : null;
        if (longitude !== undefined) updateData.longitude = longitude !== "" && longitude !== null ? parseFloat(longitude) : null;
        if (upiId !== undefined) updateData.upiId = upiId ? upiId.trim() : null;
        if (shopNumber !== undefined) updateData.shopNumber = shopNumber && shopNumber.trim() ? shopNumber.trim() : null;

        const updatedShop = await prisma.shop.update({
            where: { id: existingShop.id },
            data: updateData,
        });

        await invalidateShopCache(updatedShop.id, updatedShop.shopId);

        return res.status(200).json({
            success: true,
            message: "Shop updated successfully",
            shop: updatedShop,
        });
    } catch (error) {
        console.error("updateMyShop error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update shop",
        });
    }
};

// @desc    Public endpoint for customers to get shop details by shopId
// @route   GET /api/shops/public/:shopId
const getPublicShopById = async (req, res) => {
    try {
        const { shopId } = req.params;

        const { value: shop, cacheStatus } = await getOrSet(
            [`shop:${shopId}`],
            "public_profile",
            60,
            async () => {
                return prisma.shop.findFirst({
                    where: {
                        OR: [
                            { shopId },
                            { id: shopId },
                        ],
                    },
                    select: {
                        id: true,
                        shopId: true,
                        shopName: true,
                        shopNumber: true,
                        address: true,
                        contactNumber: true,
                        latitude: true,
                        longitude: true,
                        upiId: true,
                        isActive: true,
                        createdAt: true,
                        _count: {
                            select: {
                                products: {
                                    where: { isDeleted: false },
                                },
                                categories: true,
                            },
                        },
                    },
                });
            }
        );

        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }

        res.setHeader("X-Cache", cacheStatus);
        return res.status(200).json({
            success: true,
            shop,
        });
    } catch (error) {
        console.error("getPublicShopById error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch shop",
        });
    }
};

// @desc    Public search for shops (by keyword, Shop ID, or GPS distance)
// @route   GET /api/shops/search
const searchNearbyShops = async (req, res) => {
    try {
        const { query, lat, lng, radius = 25 } = req.query;
        const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });

        const userLat = lat !== undefined && lat !== "" ? parseFloat(lat) : null;
        const userLon = lng !== undefined && lng !== "" ? parseFloat(lng) : null;
        const hasGps = userLat !== null && userLon !== null && !isNaN(userLat) && !isNaN(userLon);
        const hasQuery = Boolean(query && String(query).trim());

        // If neither GPS nor search query is provided, do NOT return all registered shops!
        if (!hasGps && !hasQuery) {
            return res.status(200).json({
                success: true,
                count: 0,
                shops: [],
                requiresLocation: true,
                message: "GPS location is required to discover nearby shops within 2 km range",
                pagination: buildPaginationMeta({ page, limit, total: 0, items: [] }),
            });
        }

        const maxRadiusKm = Math.min(50, Math.max(0.1, parseFloat(radius) || 2));
        const cacheKey = hashKeyPart({
            q: hasQuery ? String(query).trim().toLowerCase() : "",
            lat: hasGps ? Number(userLat.toFixed(3)) : null, // ~111m bucket for high cache hit rate
            lng: hasGps ? Number(userLon.toFixed(3)) : null,
            r: maxRadiusKm,
            page,
            limit,
        });

        const { value: payload, cacheStatus } = await getOrSet(
            "shops_search",
            `q:${cacheKey}`,
            30,
            async () => {
                const whereClause = {};
                if (hasQuery) {
                    const term = String(query).trim();
                    whereClause.OR = [
                        { shopName: { contains: term, mode: "insensitive" } },
                        { shopId: { contains: term, mode: "insensitive" } },
                        { address: { contains: term, mode: "insensitive" } },
                    ];
                }

                // Bounding-box SQL pre-filter avoids full-table scans on GPS queries
                if (hasGps) {
                    const latDelta = maxRadiusKm / 111.0;
                    const cosLat = Math.max(0.01, Math.abs(Math.cos((userLat * Math.PI) / 180)));
                    const lngDelta = maxRadiusKm / (111.0 * cosLat);
                    whereClause.latitude = { gte: userLat - latDelta, lte: userLat + latDelta };
                    whereClause.longitude = { gte: userLon - lngDelta, lte: userLon + lngDelta };
                }

                const selectFields = {
                    id: true,
                    shopId: true,
                    shopName: true,
                    shopNumber: true,
                    address: true,
                    contactNumber: true,
                    latitude: true,
                    longitude: true,
                    upiId: true,
                    isActive: true,
                    _count: {
                        select: {
                            products: {
                                where: { isDeleted: false },
                            },
                        },
                    },
                };

                if (hasGps) {
                    const candidates = await prisma.shop.findMany({
                        where: whereClause,
                        select: selectFields,
                        take: 250,
                    });

                    const filtered = candidates
                        .map((shop) => ({
                            ...shop,
                            distanceKm:
                                shop.latitude !== null && shop.longitude !== null
                                    ? calculateHaversineDistanceKm(userLat, userLon, shop.latitude, shop.longitude)
                                    : null,
                        }))
                        .filter((shop) => shop.distanceKm !== null && shop.distanceKm <= maxRadiusKm)
                        .sort((a, b) => a.distanceKm - b.distanceKm);

                    const paged = filtered.slice(skip, skip + limit);
                    return {
                        count: paged.length,
                        shops: paged,
                        radiusKm: maxRadiusKm,
                        pagination: buildPaginationMeta({ page, limit, total: filtered.length, items: paged }),
                    };
                }

                const [total, shops] = await Promise.all([
                    prisma.shop.count({ where: whereClause }),
                    prisma.shop.findMany({
                        where: whereClause,
                        select: selectFields,
                        orderBy: [{ shopName: "asc" }, { id: "asc" }],
                        skip,
                        take: limit,
                    }),
                ]);

                return {
                    count: shops.length,
                    shops,
                    pagination: buildPaginationMeta({ page, limit, total, items: shops }),
                };
            }
        );

        res.setHeader("X-Cache", cacheStatus);
        return res.status(200).json({
            success: true,
            ...payload,
        });
    } catch (error) {
        log.error({ err: error.message }, "searchNearbyShops error");
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to search shops",
        });
    }
};

// @desc    Delete Registered Shop
// @route   DELETE /api/shops/my-shop
const deleteMyShop = async (req, res) => {
    try {
        const vendorId = req.vendor.id;

        const shop = await prisma.shop.findUnique({
            where: { vendorId },
        });

        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "No registered shop found for your account",
            });
        }

        await prisma.$transaction(async (tx) => {
            // Delete notifications
            await tx.notification.deleteMany({ where: { shopId: shop.id } });
            // Delete order items
            await tx.orderItem.deleteMany({ where: { order: { shopId: shop.id } } });
            // Delete bills
            await tx.bill.deleteMany({ where: { order: { shopId: shop.id } } });
            // Delete payments
            await tx.payment.deleteMany({ where: { order: { shopId: shop.id } } });
            // Delete orders
            await tx.order.deleteMany({ where: { shopId: shop.id } });
            // Delete products
            await tx.product.deleteMany({ where: { shopId: shop.id } });
            // Delete categories
            await tx.category.deleteMany({ where: { shopId: shop.id } });
            // Delete shop
            await tx.shop.delete({ where: { id: shop.id } });
        });

        await invalidateShopCache(shop.id, shop.shopId);

        return res.status(200).json({
            success: true,
            message: "Registered shop and all its catalog products and orders have been deleted successfully.",
        });
    } catch (error) {
        console.error("deleteMyShop error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to delete shop",
        });
    }
};

// @desc    Reverse geocode latitude and longitude to physical street address
// @route   GET /api/shops/reverse-geocode
const reverseGeocodeLocation = async (req, res) => {
    try {
        const { lat, lng } = req.query;
        if (lat === undefined || lng === undefined) {
            return res.status(400).json({ success: false, message: "lat and lng are required" });
        }

        const latitude = parseFloat(lat);
        const longitude = parseFloat(lng);
        if (isNaN(latitude) || isNaN(longitude)) {
            return res.status(400).json({ success: false, message: "Invalid latitude or longitude" });
        }

        const env = getEnv();
        const cacheKey = `${latitude.toFixed(4)}:${longitude.toFixed(4)}`;

        const { value: geoResult, cacheStatus } = await getOrSet(
            "geocode",
            cacheKey,
            3600, // reverse-geocoded street addresses rarely change (1h TTL)
            async () =>
                withSpan("geocode.lookup", { "geo.bucket": cacheKey }, async () => {
                    // 1. OpenStreetMap Nominatim protected by circuit breaker + hard timeout
                    const osmAddress = await nominatimBreaker.execute(
                        async () => {
                            const osmRes = await fetch(
                                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
                                {
                                    headers: {
                                        "User-Agent": "ShopFlow-Hyperlocal-App/1.0 (contact@shopflow.app)",
                                        Accept: "application/json",
                                    },
                                    signal: AbortSignal.timeout(env.EXTERNAL_TIMEOUT_MS),
                                }
                            );
                            if (!osmRes.ok) throw new Error(`Nominatim HTTP ${osmRes.status}`);
                            const osmData = await osmRes.json();
                            if (!osmData?.display_name) throw new Error("Nominatim returned empty display_name");
                            return { address: osmData.display_name, details: osmData.address, provider: "nominatim" };
                        },
                        () => null
                    );

                    if (osmAddress) return osmAddress;

                    // 2. BigDataCloud fallback protected by independent circuit breaker + hard timeout
                    const bdcAddress = await bdcBreaker.execute(
                        async () => {
                            const bdcRes = await fetch(
                                `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
                                { signal: AbortSignal.timeout(env.EXTERNAL_TIMEOUT_MS) }
                            );
                            if (!bdcRes.ok) throw new Error(`BigDataCloud HTTP ${bdcRes.status}`);
                            const bdcData = await bdcRes.json();
                            const parts = [
                                bdcData.locality,
                                bdcData.city,
                                bdcData.principalSubdivision,
                                bdcData.postcode,
                                bdcData.countryName,
                            ].filter(Boolean);
                            if (parts.length === 0) throw new Error("BigDataCloud returned empty address");
                            return { address: parts.join(", "), details: bdcData, provider: "bigdatacloud" };
                        },
                        () => null
                    );

                    if (bdcAddress) return bdcAddress;

                    return {
                        address: `Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)}`,
                        provider: "coords-fallback",
                    };
                })
        );

        res.setHeader("X-Cache", cacheStatus);
        return res.status(200).json({
            success: true,
            ...geoResult,
        });
    } catch (error) {
        log.error({ err: error.message }, "reverseGeocodeLocation error");
        return res.status(500).json({ success: false, message: "Failed to reverse geocode" });
    }
};

module.exports = {
    createShop,
    getMyShop,
    updateMyShop,
    deleteMyShop,
    getPublicShopById,
    searchNearbyShops,
    reverseGeocodeLocation,
};
