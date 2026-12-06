const Product = require('../models/Product');
const StockAlert = require('../models/StockAlert');
const { sendMail, layout, button, escapeHtml, appUrl } = require('./mailer');

// Email everyone waiting on any of these products that now has stock, then remove their alerts.
// Never throws: a failed email must not break the admin's or customer's request.
async function notifyBackInStock(productIds) {
  try {
    const ids = [...new Set(productIds.map(String))];
    const waiting = await StockAlert.distinct('product', { product: { $in: ids } });
    if (!waiting.length) return 0;
    const products = await Product.find({ _id: { $in: waiting }, countInStock: { $gt: 0 } }).select('name slug finalPrice price discount countInStock');
    let sent = 0;
    for (const p of products) {
      const alerts = await StockAlert.find({ product: p._id });
      const link = `${appUrl()}/product/${p.slug}`;
      for (const a of alerts) {
        try {
          await sendMail({
            to: a.email,
            subject: `${p.name} is back in stock`,
            html: layout('Good news — it’s back!', `<p><strong>${escapeHtml(p.name)}</strong> is back in stock at LuxeSphere. Only ${p.countInStock} available right now, so grab it before it’s gone.</p>${button(link, 'View product')}<p style="font-size:13px;color:#4b5563">${link}</p>`)
          });
          await a.deleteOne();
          sent += 1;
        } catch (err) {
          console.error('Back-in-stock email failed:', err.message);
        }
      }
    }
    return sent;
  } catch (err) {
    console.error('Back-in-stock check failed:', err.message);
    return 0;
  }
}

module.exports = { notifyBackInStock };
