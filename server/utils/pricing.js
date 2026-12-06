// Single source of truth for order money maths (all values in whole rupees).
const FREE_SHIPPING_THRESHOLD = 999;
const SHIPPING_FEE = 49;
const TAX_RATE = 0.05; // 5% GST, applied on the discounted subtotal

const round = (n) => Math.round(n);

const couponDiscount = (coupon, subtotal) => {
  if (!coupon) return 0;
  let d = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount > 0) d = Math.min(d, coupon.maxDiscount);
  return round(Math.min(d, subtotal));
};

const calculateTotals = (itemsTotal, coupon) => {
  const discount = couponDiscount(coupon, itemsTotal);
  const afterDiscount = itemsTotal - discount;
  const shippingFee = itemsTotal === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const tax = round(afterDiscount * TAX_RATE);
  return { itemsTotal, discount, shippingFee, tax, totalAmount: afterDiscount + shippingFee + tax };
};

module.exports = { calculateTotals, couponDiscount, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, TAX_RATE };
