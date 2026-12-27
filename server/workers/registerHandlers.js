const { registerJobHandler } = require("../queues/jobQueue");
const prisma = require("../config/prisma");
const { generateInvoiceBuffer } = require("../utils/generateInvoice");
const sendWhatsApp = require("../utils/sendWhatsApp");
const { getChildLogger } = require("../utils/logger");

const log = getChildLogger("worker-handlers");

function registerAllJobHandlers() {
  registerJobHandler("notification.dispatch", async (data) => {
    const { shopId, productId, orderId, type, title, message } = data;
    await prisma.notification.create({
      data: {
        shopId,
        productId: productId || null,
        orderId: orderId || null,
        type,
        title,
        message,
      },
    });
    return { delivered: true };
  });

  registerJobHandler("invoice.generate", async (data) => {
    const { orderId } = data;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        shop: { select: { shopName: true, address: true, contactNumber: true } },
        customer: { select: { name: true, mobile: true } },
        items: true,
        payment: true,
        bill: true,
      },
    });
    if (!order || !order.bill) {
      log.debug({ orderId }, "Skipping invoice generation; order/bill not found");
      return { skipped: true };
    }
    const pdfBuffer = await generateInvoiceBuffer({
      billNumber: order.bill.billNumber,
      orderNumber: order.orderNumber,
      pickupId: order.pickupId,
      issuedAt: order.bill.issuedAt,
      subtotal: order.bill.subtotal,
      totalAmount: order.bill.totalAmount,
      shop: order.shop,
      customer: order.customer,
      items: order.items,
      payment: order.payment,
    });
    log.info(
      { orderId, billNumber: order.bill.billNumber, bytes: pdfBuffer.length },
      "Generated in-memory PDF invoice in background worker"
    );
    if (order.customer?.mobile) {
      await sendWhatsApp(order.customer.mobile, order.bill.billNumber);
    }
    return { billNumber: order.bill.billNumber, bytes: pdfBuffer.length };
  });

  registerJobHandler("otp.deliver", async (data) => {
    const { channel, destination, purpose } = data;
    // Never log plaintext OTP codes in structured production logs!
    const masked =
      channel === "email"
        ? String(destination || "").replace(/^(..).+(@.+)$/, "$1***$2")
        : `******${String(destination || "").slice(-4)}`;
    log.info({ channel, destination: masked, purpose }, "OTP delivery job executed");
    return { dispatched: true };
  });

  registerJobHandler("bills.archive", async (data) => {
    const months = Math.max(1, Number(data?.olderThanMonths || 12));
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    const eligibleCount = await prisma.bill.count({
      where: { issuedAt: { lt: cutoff } },
    });
    log.info({ olderThanMonths: months, eligibleCount }, "Completed Prisma bill archival scan");
    return { eligibleCount, cutoff: cutoff.toISOString() };
  });
}

module.exports = {
  registerAllJobHandlers,
};
