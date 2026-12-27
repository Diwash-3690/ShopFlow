const PDFDocument = require("pdfkit");

/**
 * Generate an invoice PDF purely in memory (stateless — no local temp files leaked on disk).
 * Resolves to a Buffer suitable for HTTP streaming or async upload to object storage.
 */
function generateInvoiceBuffer(bill) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const shopName = bill.shop?.shopName || bill.owner?.shopName || "ShopFlow Store";
    const createdDate = bill.issuedAt || bill.createdAt || new Date();

    doc.fontSize(20).text(shopName, { align: "center" });
    doc.moveDown();

    doc.fontSize(12).text(`Bill Number: ${bill.billNumber}`);
    doc.text(`Date: ${new Date(createdDate).toDateString()}`);
    if (bill.orderNumber) doc.text(`Order Number: ${bill.orderNumber}`);
    if (bill.pickupId) doc.text(`Pickup ID: ${bill.pickupId}`);
    doc.moveDown();

    doc.text("Customer Details");
    doc.text(`Name: ${bill.customer?.name || "Walk-in Customer"}`);
    doc.text(`Mobile: ${bill.customer?.mobile || "N/A"}`);
    doc.moveDown();

    doc.text("Items");
    doc.moveDown(0.5);

    (bill.items || []).forEach((item) => {
      const price = Number(item.unitPrice ?? item.sellingPrice ?? 0);
      const total = Number(item.lineTotal ?? item.total ?? price * (item.quantity || 1));
      doc.text(
        `${item.productName} | Qty: ${item.quantity} | Price: Rs.${price.toFixed(2)} | Total: Rs.${total.toFixed(2)}`
      );
    });

    doc.moveDown();
    const subtotal = Number(bill.subtotal ?? bill.subTotal ?? 0);
    const totalAmount = Number(bill.totalAmount ?? bill.grandTotal ?? subtotal);
    const discount = Number(bill.discount ?? 0);

    doc.text(`Subtotal: Rs.${subtotal.toFixed(2)}`);
    if (discount > 0) doc.text(`Discount: Rs.${discount.toFixed(2)}`);
    doc.text(`Grand Total: Rs.${totalAmount.toFixed(2)}`);
    doc.moveDown();

    const method = bill.payment?.method || bill.paymentMethod || "UPI";
    doc.text(`Payment Method: ${method}`);
    doc.moveDown();

    doc.text(`Thank you for shopping with ${shopName}!`, { align: "center" });
    doc.end();
  });
}

// Legacy compatibility wrapper returning Buffer instead of writing unsafe local disk paths
const generateInvoice = (bill) => generateInvoiceBuffer(bill);

module.exports = generateInvoice;
module.exports.generateInvoiceBuffer = generateInvoiceBuffer;
