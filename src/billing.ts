// Amounts are integer paise. Rates are integer basis points (18% = 1800).
export const MAX_PRICE = 9_999_999;
export const MAX_QUANTITY = 999;
export const MAX_LINES = 40;

export type ProductInput = { name: string; price: number; rate: number };
export type Product = ProductInput & { id: number };
export type Item = ProductInput & { quantity: number };
export type CartItem = Item & { key: string };
export type Discount = { kind: 'fixed' | 'percent'; value: number };
export type Shop = {
  name: string;
  owner: string;
  address: string;
  phone: string;
  upi: string;
  gst: string;
  logo: string | null;
};
export type Appearance = 'system' | 'light' | 'dark';
export const emptyShop: Shop = { name: '', owner: '', address: '', phone: '', upi: '', gst: '', logo: null };

export function parseDecimal(value: string, max: number): number | null {
  const cleaned = value.trim();
  if (!/^\d{1,12}(?:\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ''] = cleaned.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount <= max ? amount : null;
}

export function decimal(value: number): string {
  return (value / 100).toFixed(2);
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});
export const money = (value: number) => rupees.format(value / 100);

export function validateShop(shop: Shop): string | null {
  if (!shop.name || !shop.owner || !shop.address || !shop.phone || !shop.upi) {
    return 'Enter your shop name, owner name, address, phone and UPI ID.';
  }
  if (!/^[\d+() -]{7,24}$/.test(shop.phone) || shop.phone.replace(/\D/g, '').length < 7) {
    return 'Enter a valid phone number.';
  }
  if (!/^[a-z0-9.+-]{1,100}@[a-z0-9.-]{1,32}$/i.test(shop.upi)) {
    return 'Enter a valid UPI ID, such as name@bank.';
  }
  if (shop.gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[A-Z0-9]$/.test(shop.gst)) {
    return 'Enter a 15-character GSTIN or leave it blank.';
  }
  return null;
}

export function validProduct(product: ProductInput): boolean {
  return !!product.name.trim() && product.name.length <= 80 &&
    Number.isInteger(product.price) && product.price >= 0 && product.price <= MAX_PRICE &&
    Number.isInteger(product.rate) && product.rate >= 0 && product.rate <= 10000;
}

function roundRatio(multiplier: number, amount: number, divisor: number) {
  const denominator = BigInt(divisor);
  const numerator = BigInt(multiplier) * BigInt(amount);
  return Number((numerator + denominator / 2n) / denominator);
}

export function totals(items: Item[], discount: Discount) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = discount.kind === 'percent'
    ? roundRatio(subtotal, Math.min(10000, discount.value), 10000)
    : Math.min(subtotal, discount.value);

  // Allocate the bill discount proportionally with cumulative rounding.
  // The line allocations therefore sum to the exact invoice discount.
  let runningSubtotal = 0;
  let allocated = 0;
  const lines = items.map((item) => {
    const gross = item.price * item.quantity;
    runningSubtotal += gross;
    const allocation = subtotal ? roundRatio(runningSubtotal, discountAmount, subtotal) : 0;
    const lineDiscount = allocation - allocated;
    allocated = allocation;
    const taxable = gross - lineDiscount;
    const tax = roundRatio(taxable, item.rate, 10000);
    return { ...item, gross, discount: lineDiscount, tax, total: taxable + tax };
  });
  const tax = lines.reduce((sum, item) => sum + item.tax, 0);
  return { subtotal, discount: discountAmount, tax, total: subtotal - discountAmount + tax, lines };
}

export function upiUri(shop: Shop, invoice: string, amount: number) {
  const fields = { pa: shop.upi, pn: shop.name, am: decimal(amount), tr: invoice, cu: 'INR' };
  return 'upi://pay?' + Object.entries(fields)
    .map(([key, value]) => key + '=' + encodeURIComponent(value)).join('&');
}

export function dayStart(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function dayOffset(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function shortDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function dateTime(timestamp: number) {
  return shortDate(timestamp) + ' · ' + new Date(timestamp)
    .toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}
