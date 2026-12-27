-- Non-breaking performance indexes eliminating sequential scans & accelerating aggregations
CREATE INDEX IF NOT EXISTS "Shop_isActive_latitude_longitude_idx" ON "Shop"("isActive", "latitude", "longitude");
CREATE INDEX IF NOT EXISTS "Shop_shopName_idx" ON "Shop"("shopName");

CREATE INDEX IF NOT EXISTS "Product_shopId_isDeleted_stockQuantity_idx" ON "Product"("shopId", "isDeleted", "stockQuantity");
CREATE INDEX IF NOT EXISTS "Product_shopId_categoryId_isDeleted_idx" ON "Product"("shopId", "categoryId", "isDeleted");
CREATE INDEX IF NOT EXISTS "Product_shopId_createdAt_idx" ON "Product"("shopId", "createdAt");

CREATE INDEX IF NOT EXISTS "Order_shopId_createdAt_idx" ON "Order"("shopId", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_shopId_status_createdAt_idx" ON "Order"("shopId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt");

CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE INDEX IF NOT EXISTS "OrderItem_productId_idx" ON "OrderItem"("productId");

CREATE INDEX IF NOT EXISTS "Payment_status_idx" ON "Payment"("status");

CREATE INDEX IF NOT EXISTS "Notification_shopId_isRead_createdAt_idx" ON "Notification"("shopId", "isRead", "createdAt");

CREATE INDEX IF NOT EXISTS "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Report_customerId_createdAt_idx" ON "Report"("customerId", "createdAt");
CREATE INDEX IF NOT EXISTS "Report_vendorId_createdAt_idx" ON "Report"("vendorId", "createdAt");
