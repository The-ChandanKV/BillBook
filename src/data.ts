import {
  dayOffset, dayStart, MAX_LINES, MAX_QUANTITY, totals, validateShop, validProduct,
  type Appearance, type Discount, type Item, type Product, type ProductInput, type Shop,
} from './billing.ts';

type BindValue = string | number;
export type Database = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...args: BindValue[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, ...args: BindValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...args: BindValue[]): Promise<T[]>;
};
type InvoiceRow = {
  id: number;
  number: string;
  created: number;
  total: number;
  payload: string;
};
export type InvoiceSummary = Omit<InvoiceRow, 'payload'> & { shopName: string };
type InvoiceData = { shop: Shop; amounts: ReturnType<typeof totals> };
export type Invoice = Omit<InvoiceRow, 'payload'> & InvoiceData;

export const demoShop: Shop = {
  name: 'Mango Lane General Store',
  owner: 'Mira Joshi',
  address: '12 Mango Lane, Pune, Maharashtra',
  phone: '0000000000',
  upi: 'billbook-demo@example',
  gst: '',
  logo: null,
};

export const sampleProducts: ProductInput[] = [
  { name: 'Assam Tea', price: 16500, rate: 500 },
  { name: 'Basmati Rice', price: 11200, rate: 500 },
  { name: 'Coconut Cookies', price: 6500, rate: 1800 },
  { name: 'Fresh Bananas', price: 4800, rate: 0 },
  { name: 'Jaggery Powder', price: 7900, rate: 500 },
  { name: 'Kitchen Towels', price: 12900, rate: 1800 },
  { name: 'Peanut Chikki', price: 3500, rate: 500 },
  { name: 'Whole Wheat Flour', price: 5800, rate: 500 },
];

export async function migrate(db: Database) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (version && version.user_version > 1) throw new Error('This database requires a newer version of BillBook.');
  if (version?.user_version === 1) return;
  await db.execAsync('BEGIN IMMEDIATE');
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, price INTEGER NOT NULL, rate INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        number TEXT NOT NULL UNIQUE DEFAULT ('BB-' || upper(hex(randomblob(8)))),
        created INTEGER NOT NULL,
        total INTEGER NOT NULL,
        shopName TEXT NOT NULL,
        searchText TEXT NOT NULL,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS invoice_date ON invoices(created DESC, id DESC);
    `);
    for (const product of sampleProducts) await saveProduct(db, product);
    await db.execAsync('PRAGMA user_version = 1; COMMIT;');
  } catch (error) {
    await db.execAsync('ROLLBACK;');
    throw error;
  }
}

async function setting<T>(db: Database, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row ? JSON.parse(row.value) as T : null;
}

async function setSetting(db: Database, key: string, value: Shop | Appearance) {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, JSON.stringify(value),
  );
}

export const getShop = (db: Database) => setting<Shop>(db, 'shop');
export async function saveShop(db: Database, shop: Shop) {
  const error = validateShop(shop);
  if (error) throw new Error(error);
  await setSetting(db, 'shop', shop);
}
export const getAppearance = (db: Database) => setting<Appearance>(db, 'appearance');
export const saveAppearance = (db: Database, appearance: Appearance) => setSetting(db, 'appearance', appearance);

export const getProducts = (db: Database) =>
  db.getAllAsync<Product>('SELECT id, name, price, rate FROM products ORDER BY name COLLATE NOCASE, id');

export async function saveProduct(db: Database, product: ProductInput, id?: number) {
  if (!validProduct(product)) throw new Error('Enter a valid name, price and tax rate.');
  const values = [product.name.trim(), product.price, product.rate] as const;
  if (id === undefined) await db.runAsync('INSERT INTO products (name, price, rate) VALUES (?, ?, ?)', ...values);
  else await db.runAsync('UPDATE products SET name = ?, price = ?, rate = ? WHERE id = ?', ...values, id);
}

export async function deleteProduct(db: Database, id: number) {
  await db.runAsync('DELETE FROM products WHERE id = ?', id);
}

function decode(row: InvoiceRow): Invoice {
  const { payload, ...invoice } = row;
  return { ...invoice, ...JSON.parse(payload) as InvoiceData };
}

export async function saveInvoice(db: Database, items: Item[], discount: Discount, now = Date.now()) {
  if (!items.length || items.length > MAX_LINES || items.some((item) => !validProduct(item) ||
    !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY)) {
    throw new Error('Check the items and quantities on this bill.');
  }
  const discountError = 'Enter a discount within the bill subtotal or between 0% and 100%.';
  if (!Number.isSafeInteger(discount.value) || discount.value < 0 ||
    (discount.kind === 'percent' && discount.value > 10000)) throw new Error(discountError);
  const amounts = totals(items.map(({ name, price, rate, quantity }) => ({ name, price, rate, quantity })), discount);
  if (discount.kind === 'fixed' && discount.value > amounts.subtotal) throw new Error(discountError);
  if (amounts.total < 1) throw new Error('A UPI invoice needs a payable amount of at least ₹0.01.');
  const shop = await getShop(db);
  if (!shop || validateShop(shop)) throw new Error('Save your shop profile and UPI ID in Settings before creating an invoice.');
  const payload = JSON.stringify({ shop, amounts } satisfies InvoiceData);
  const searchText = [shop.name, ...items.map((item) => item.name)].join(' ').toLowerCase();
  const row = await db.getFirstAsync<InvoiceRow>(
    'INSERT INTO invoices (created, total, shopName, searchText, payload) VALUES (?, ?, ?, ?, ?) RETURNING *',
    now, amounts.total, shop.name, searchText, payload,
  );
  if (!row) throw new Error('Could not save the invoice.');
  return decode(row);
}

export async function getInvoice(db: Database, id: number) {
  const row = await db.getFirstAsync<InvoiceRow>('SELECT * FROM invoices WHERE id = ?', id);
  return row ? decode(row) : null;
}

export async function listInvoices(db: Database, search: string, from: number, until: number, limit: number) {
  const term = search.trim().toLowerCase();
  return db.getAllAsync<InvoiceSummary>(
    `SELECT id, number, created, total, shopName FROM invoices
     WHERE created >= ? AND created < ? AND (instr(lower(number), ?) > 0 OR instr(searchText, ?) > 0)
     ORDER BY created DESC, id DESC LIMIT ?`,
    from, until, term, term, limit,
  );
}

export async function getDashboard(db: Database, now = new Date()) {
  const start = dayStart(now);
  const tomorrow = dayOffset(start, 1).getTime();
  const summary = await db.getFirstAsync<{ today: number; count: number; lifetime: number }>(
    `SELECT COALESCE(SUM(CASE WHEN created >= ? AND created < ? THEN total END), 0) AS today,
     COUNT(CASE WHEN created >= ? AND created < ? THEN 1 END) AS count,
     COALESCE(SUM(total), 0) AS lifetime FROM invoices`,
    start.getTime(), tomorrow, start.getTime(), tomorrow,
  );
  const recent = await listInvoices(db, '', 0, Number.MAX_SAFE_INTEGER, 5);
  const { today = 0, count = 0, lifetime = 0 } = summary ?? {};
  return { today, count, lifetime, average: count ? Math.round(today / count) : 0, recent };
}
