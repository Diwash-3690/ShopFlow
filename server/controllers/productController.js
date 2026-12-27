const prisma = require("../config/prisma");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");
const { getOrSet, hashKeyPart, invalidateShopCache } = require("../services/cacheService");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("products");

// Helper to trigger out-of-stock notification for vendor
const triggerOutOfStockNotification = async (shopId, productId, productName) => {
    try {
        // Prevent duplicate unread notifications for the same product
        const existing = await prisma.notification.findFirst({
            where: {
                shopId,
                productId,
                type: "OUT_OF_STOCK",
                isRead: false,
            },
        });

        if (!existing) {
            await prisma.notification.create({
                data: {
                    shopId,
                    productId,
                    type: "OUT_OF_STOCK",
                    title: "Product Out of Stock",
                    message: `Product "${productName}" has reached 0 stock and is now marked as Out of Stock.`,
                },
            });
        }
    } catch (err) {
        console.error("Error creating stock notification:", err);
    }
};

// @desc    Create a Product for Vendor's Shop
// @route   POST /api/products
const createProduct = async (req, res) => {
    try {
        if (!req.shop) {
            return res.status(400).json({
                success: false,
                message: "Please register your shop before adding products.",
            });
        }

        const {
            name,
            categoryId,
            description,
            imageUrl,
            costPrice,
            sellingPrice,
            stockQuantity = 0,
            unit = "piece",
        } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Product name is required",
            });
        }

        if (sellingPrice === undefined || isNaN(parseFloat(sellingPrice))) {
            return res.status(400).json({
                success: false,
                message: "Valid selling price is required",
            });
        }

        if (costPrice === undefined || isNaN(parseFloat(costPrice))) {
            return res.status(400).json({
                success: false,
                message: "Valid cost price is required",
            });
        }

        let finalCategoryId = categoryId && categoryId.trim() ? categoryId.trim() : null;

        // Strict category validation: category must belong to vendor's shop
        if (finalCategoryId) {
            const categoryExists = await prisma.category.findFirst({
                where: {
                    id: finalCategoryId,
                    shopId: req.shop.id,
                },
            });

            if (!categoryExists) {
                return res.status(400).json({
                    success: false,
                    message: "The selected category does not belong to your shop",
                });
            }
        } else {
            // Auto-link: if vendor did not choose a category, check if shop has a category matching the product name
            const matchingCategory = await prisma.category.findFirst({
                where: {
                    shopId: req.shop.id,
                    name: { equals: name.trim(), mode: "insensitive" },
                },
            });
            if (matchingCategory) {
                finalCategoryId = matchingCategory.id;
            }
        }

        const stock = parseInt(stockQuantity, 10) || 0;

        const product = await prisma.product.create({
            data: {
                shopId: req.shop.id,
                name: name.trim(),
                categoryId: finalCategoryId,
                description: description ? description.trim() : null,
                imageUrl: imageUrl ? imageUrl.trim() : null,
                costPrice: parseFloat(costPrice),
                sellingPrice: parseFloat(sellingPrice),
                stockQuantity: stock,
                unit: unit ? unit.trim() : "piece",
            },
            include: {
                category: {
                    select: { id: true, name: true },
                },
            },
        });

        if (stock === 0) {
            await triggerOutOfStockNotification(req.shop.id, product.id, product.name);
        }

        await invalidateShopCache(req.shop.id, req.shop.shopId);

        return res.status(201).json({
            success: true,
            message: "Product added successfully",
            product,
        });
    } catch (error) {
        console.error("createProduct error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to create product",
        });
    }
};

// @desc    Get All Products for Vendor's Shop (Private - includes costPrice & stock)
// @route   GET /api/products
const getProducts = async (req, res) => {
    try {
        if (!req.shop) {
            return res.status(200).json({
                success: true,
                count: 0,
                products: [],
            });
        }

        const { search, categoryId, status } = req.query;

        const where = {
            shopId: req.shop.id,
            isDeleted: false,
        };

        if (search && search.trim()) {
            where.name = { contains: search.trim(), mode: "insensitive" };
        }

        if (categoryId && categoryId !== "ALL") {
            const catObj = await prisma.category.findFirst({
                where: { id: categoryId, shopId: req.shop.id },
                select: { id: true, name: true },
            });
            if (catObj) {
                where.OR = [
                    { categoryId: catObj.id },
                    { name: { contains: catObj.name, mode: "insensitive" } },
                ];
            } else {
                where.categoryId = categoryId;
            }
        }

        if (status === "OUT_OF_STOCK") {
            where.stockQuantity = { lte: 0 };
        } else if (status === "AVAILABLE") {
            where.stockQuantity = { gt: 0 };
        }

        const { page, limit, skip, take, cursor, useCursor } = parsePagination(req.query, { defaultLimit: 50 });

        const [total, products] = await Promise.all([
            prisma.product.count({ where }),
            prisma.product.findMany({
                where,
                include: {
                    category: {
                        select: { id: true, name: true },
                    },
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                ...(useCursor ? { cursor: { id: cursor }, skip: 1, take } : { skip, take }),
            }),
        ]);

        return res.status(200).json({
            success: true,
            count: products.length,
            products,
            pagination: buildPaginationMeta({ page, limit, total, items: products, useCursor }),
        });
    } catch (error) {
        console.error("getProducts error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch products",
        });
    }
};

// @desc    Get Single Product (Private Vendor)
// @route   GET /api/products/:id
const getProductById = async (req, res) => {
    try {
        if (!req.shop) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        const product = await prisma.product.findFirst({
            where: {
                id: req.params.id,
                shopId: req.shop.id,
                isDeleted: false,
            },
            include: {
                category: {
                    select: { id: true, name: true },
                },
            },
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        return res.status(200).json({
            success: true,
            product,
        });
    } catch (error) {
        console.error("getProductById error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch product",
        });
    }
};

// @desc    Update Product
// @route   PUT /api/products/:id
const updateProduct = async (req, res) => {
    try {
        if (!req.shop) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        const existing = await prisma.product.findFirst({
            where: {
                id: req.params.id,
                shopId: req.shop.id,
            },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Product not found in your shop",
            });
        }

        const {
            name,
            categoryId,
            description,
            imageUrl,
            costPrice,
            sellingPrice,
            stockQuantity,
            unit,
        } = req.body;

        // Verify category belongs to vendor's shop
        if (categoryId && categoryId.trim()) {
            const categoryExists = await prisma.category.findFirst({
                where: {
                    id: categoryId.trim(),
                    shopId: req.shop.id,
                },
            });

            if (!categoryExists) {
                return res.status(400).json({
                    success: false,
                    message: "The selected category does not belong to your shop",
                });
            }
        }

        const updateData = {};
        if (name) updateData.name = name.trim();
        if (categoryId !== undefined) updateData.categoryId = categoryId && categoryId.trim() ? categoryId.trim() : null;
        if (description !== undefined) updateData.description = description ? description.trim() : null;
        if (imageUrl !== undefined) updateData.imageUrl = imageUrl ? imageUrl.trim() : null;
        if (costPrice !== undefined) updateData.costPrice = parseFloat(costPrice);
        if (sellingPrice !== undefined) updateData.sellingPrice = parseFloat(sellingPrice);
        if (stockQuantity !== undefined) updateData.stockQuantity = parseInt(stockQuantity, 10);
        if (unit) updateData.unit = unit.trim();

        const updated = await prisma.product.update({
            where: { id: req.params.id },
            data: updateData,
            include: {
                category: {
                    select: { id: true, name: true },
                },
            },
        });

        if (updated.stockQuantity === 0) {
            await triggerOutOfStockNotification(req.shop.id, updated.id, updated.name);
        }

        await invalidateShopCache(req.shop.id, req.shop.shopId);

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            product: updated,
        });
    } catch (error) {
        console.error("updateProduct error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update product",
        });
    }
};

// @desc    Update Product Stock Quantity (Inventory quick-update)
// @route   PATCH /api/products/:id/stock
const updateProductStock = async (req, res) => {
    try {
        if (!req.shop) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        const { stockQuantity, delta } = req.body;

        const product = await prisma.product.findFirst({
            where: {
                id: req.params.id,
                shopId: req.shop.id,
                isDeleted: false,
            },
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        let newStock = product.stockQuantity;

        if (stockQuantity !== undefined) {
            newStock = Math.max(0, parseInt(stockQuantity, 10));
        } else if (delta !== undefined) {
            newStock = Math.max(0, product.stockQuantity + parseInt(delta, 10));
        }

        const updated = await prisma.product.update({
            where: { id: req.params.id },
            data: { stockQuantity: newStock },
            include: {
                category: { select: { id: true, name: true } },
            },
        });

        if (newStock === 0) {
            await triggerOutOfStockNotification(req.shop.id, updated.id, updated.name);
        }

        await invalidateShopCache(req.shop.id, req.shop.shopId);

        return res.status(200).json({
            success: true,
            message: "Stock updated successfully",
            product: updated,
            availability: newStock > 0 ? "AVAILABLE" : "OUT_OF_STOCK",
        });
    } catch (error) {
        console.error("updateProductStock error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update stock",
        });
    }
};

// @desc    Delete Product
// @route   DELETE /api/products/:id
const deleteProduct = async (req, res) => {
    try {
        if (!req.shop) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        const product = await prisma.product.findFirst({
            where: {
                id: req.params.id,
                shopId: req.shop.id,
                isDeleted: false,
            },
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        // Delete any notifications linked to this product first to satisfy foreign keys
        await prisma.notification.deleteMany({
            where: { productId: req.params.id },
        });

        // Check if there are order items referencing this product
        const orderItemCount = await prisma.orderItem.count({
            where: { productId: req.params.id },
        });

        if (orderItemCount > 0) {
            // Soft delete: mark as deleted, 0 stock so it's not purchasable and hidden from catalog
            await prisma.product.update({
                where: { id: req.params.id },
                data: {
                    isDeleted: true,
                    stockQuantity: 0,
                },
            });
        } else {
            // Hard delete if never ordered
            await prisma.product.delete({
                where: { id: req.params.id },
            });
        }

        await invalidateShopCache(req.shop.id, req.shop.shopId);

        return res.status(200).json({
            success: true,
            message: "Product deleted successfully",
        });
    } catch (error) {
        console.error("deleteProduct error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to delete product",
        });
    }
};

// @desc    Public Customer Product Catalog for a Single Shop
//          Hides costPrice and exact stockQuantity, returns computed availability
// @route   GET /api/products/public/shop/:shopId
const getPublicShopProducts = async (req, res) => {
    try {
        const { shopId } = req.params;
        const { categoryId, search } = req.query;

        // Resolve shop by user-facing shopId or database id
        const shop = await prisma.shop.findFirst({
            where: {
                OR: [{ shopId }, { id: shopId }],
            },
            select: { id: true, shopId: true, shopName: true },
        });

        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }

        const { page, limit, skip, take, cursor, useCursor } = parsePagination(req.query, { defaultLimit: 50 });

        const cacheSuffix = `public_products:${hashKeyPart({
            categoryId: categoryId || "ALL",
            search: (search || "").trim().toLowerCase(),
            page,
            limit,
            cursor: cursor || null,
        })}`;

        const { value: payload, cacheStatus } = await getOrSet(
            [`shop:${shop.id}`],
            cacheSuffix,
            45, // 45s TTL + immediate invalidation on vendor product/order mutations
            async () => {
                const where = {
                    shopId: shop.id,
                    isDeleted: false,
                };

                if (categoryId && categoryId !== "ALL") {
                    const catObj = await prisma.category.findFirst({
                        where: { id: categoryId, shopId: shop.id },
                        select: { id: true, name: true },
                    });
                    if (catObj) {
                        where.OR = [
                            { categoryId: catObj.id },
                            { name: { contains: catObj.name, mode: "insensitive" } },
                        ];
                    } else {
                        where.categoryId = categoryId;
                    }
                }

                if (search && search.trim()) {
                    where.name = { contains: search.trim(), mode: "insensitive" };
                }

                // Fetch bounded products & categories (NO nested orderItems row explosion!)
                const [total, products, shopCategories] = await Promise.all([
                    prisma.product.count({ where }),
                    prisma.product.findMany({
                        where,
                        select: {
                            id: true,
                            name: true,
                            description: true,
                            imageUrl: true,
                            sellingPrice: true,
                            unit: true,
                            stockQuantity: true,
                            categoryId: true,
                            category: {
                                select: { id: true, name: true },
                            },
                        },
                        orderBy: [{ name: "asc" }, { id: "asc" }],
                        ...(useCursor ? { cursor: { id: cursor }, skip: 1, take } : { skip, take }),
                    }),
                    prisma.category.findMany({
                        where: { shopId: shop.id },
                        select: { id: true, name: true },
                    }),
                ]);

                // Single aggregated groupBy query eliminates N+1 / unbounded OrderItem hydration
                const productIds = products.map((p) => p.id);
                const salesMap = new Map();
                if (productIds.length > 0) {
                    const salesRows = await prisma.orderItem.groupBy({
                        by: ["productId"],
                        where: { productId: { in: productIds } },
                        _sum: { quantity: true },
                    });
                    for (const row of salesRows) {
                        if (row.productId) {
                            salesMap.set(row.productId, Number(row._sum?.quantity || 0));
                        }
                    }
                }

                let maxSold = 0;
                const productsWithSales = products.map((p) => {
                    const totalSold = salesMap.get(p.id) || 0;
                    if (totalSold > maxSold) maxSold = totalSold;
                    return { ...p, totalSold };
                });

                // Safe transformation: strip costPrice completely, resolve category, parse sellingPrice
                const safeProducts = productsWithSales.map((p) => {
                    const { stockQuantity, totalSold, ...rest } = p;
                    const isMostSelling = totalSold > 0 && totalSold === maxSold;
                    let resolvedCategoryId = p.categoryId || p.category?.id || null;
                    let resolvedCategoryName = p.category?.name || null;

                    if (!resolvedCategoryId) {
                        const match = shopCategories.find(
                            (c) =>
                                c.name.toLowerCase().trim() === p.name.toLowerCase().trim() ||
                                p.name.toLowerCase().trim().includes(c.name.toLowerCase().trim())
                        );
                        if (match) {
                            resolvedCategoryId = match.id;
                            resolvedCategoryName = match.name;
                        }
                    }

                    if (!resolvedCategoryName) {
                        resolvedCategoryName = "General";
                    }

                    return {
                        ...rest,
                        categoryId: resolvedCategoryId,
                        categoryName: resolvedCategoryName,
                        sellingPrice: parseFloat(p.sellingPrice) || 0,
                        stockQuantity: Math.max(0, parseInt(stockQuantity, 10) || 0),
                        availability: stockQuantity > 0 ? "AVAILABLE" : "OUT_OF_STOCK",
                        isAvailable: stockQuantity > 0,
                        totalSold,
                        isMostSelling,
                    };
                });

                safeProducts.sort((a, b) => {
                    if (a.isMostSelling && !b.isMostSelling) return -1;
                    if (!a.isMostSelling && b.isMostSelling) return 1;
                    return (b.totalSold || 0) - (a.totalSold || 0);
                });

                return {
                    count: safeProducts.length,
                    shop,
                    products: safeProducts,
                    pagination: buildPaginationMeta({ page, limit, total, items: safeProducts, useCursor }),
                };
            }
        );

        res.setHeader("X-Cache", cacheStatus);
        return res.status(200).json({
            success: true,
            ...payload,
        });
    } catch (error) {
        console.error("getPublicShopProducts error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch shop catalog",
        });
    }
};

module.exports = {
    createProduct,
    getProducts,
    getProductById,
    updateProduct,
    updateProductStock,
    deleteProduct,
    getPublicShopProducts,
};
