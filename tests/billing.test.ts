import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { decimal, parseDecimal, totals, upiUri, type Discount, type Item } from '../src/billing.ts';
import {
  deleteProduct, demoShop, getAppearance, getDashboard, getInvoice, getProducts, getShop, listInvoices,
  migrate, sampleProducts, saveAppearance, saveInvoice, saveProduct, saveShop, type Database,
} from '../src/data.ts';

function database(path: string) {
  const sqlite = new DatabaseSync(path);
  // Adapt Node SQLite so the tests exercise the same SQL as the app.
  return {
    db: {
      execAsync: async (sql) => sqlite.exec(sql),
      runAsync: async (sql, ...args) => sqlite.prepare(sql).run(...args),
      async getFirstAsync<T>(sql: string, ...args: (string | number)[]) {
        return (sqlite.prepare(sql).get(...args) as T | undefined) ?? null;
      },
      async getAllAsync<T>(sql: string, ...args: (string | number)[]) {
        return sqlite.prepare(sql).all(...args) as T[];
      },
    } satisfies Database,
    close: () => sqlite.close(),
  };
}

const line = (index: number, quantity = 1): Item => ({ ...sampleProducts[index], quantity });
const fixed = (value: number): Discount => ({ kind: 'fixed', value });
const pct = (value: number): Discount => ({ kind: 'percent', value });
const fixtures: { items: Item[]; discount: Discount; amounts: number[] }[] = [
  { items: [line(0, 2)], discount: fixed(0), amounts: [33000, 0, 1650, 34650] },
  { items: [line(1), line(3)], discount: fixed(1000), amounts: [16000, 1000, 525, 15525] },
  { items: [line(2, 3)], discount: pct(1000), amounts: [19500, 1950, 3159, 20709] },
  { items: [{ name: 'Hessian Bag', price: 1999, rate: 1250, quantity: 3 }, line(6)],
    discount: fixed(1), amounts: [9497, 1, 925, 10421] },
  { items: [line(5), line(7, 2)], discount: pct(1250), amounts: [24500, 3063, 2540, 23977] },
];

for (const [index, { items, discount, amounts }] of fixtures.entries()) {
  test('manual invoice example ' + (index + 1), () => {
    const result = totals(items, discount);
    assert.deepEqual([result.subtotal, result.discount, result.tax, result.total], amounts);
    assert.equal(result.lines.reduce((sum, entry) => sum + entry.discount, 0), result.discount);
    assert.equal(result.lines.reduce((sum, entry) => sum + entry.total, 0), result.total);
  });
}

test('reject invalid decimal values and perform exact amount formatting', () => {
  assert.equal(parseDecimal('199.09', 20000), 19909);
  assert.equal(parseDecimal('1.2', 1000), 120);
  assert.equal(parseDecimal('0.01', 1), 1);
  for (const value of ['-1', '7.231', '1e2', '1,000', '20.00']) assert.equal(parseDecimal(value, 1999), null);
  assert.equal(decimal(19909), '199.09');
});

test('local persistence, product management, invoice history, dashboard, and UPI payloads', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'billbook-'));
  const path = join(folder, 'test.db');
  let connection = database(path);
  try {
    let { db } = connection;
    await migrate(db);
    assert.equal((await getProducts(db)).length, sampleProducts.length);
    assert.equal(await getShop(db), null);
    await assert.rejects(saveInvoice(db, [line(0)], fixed(0)), /shop profile/);
    await saveShop(db, { ...demoShop, name: 'Mango Lane & Sons' });
    await saveAppearance(db, 'dark');
    await saveProduct(db, { name: 'Test Soap', price: 3999, rate: 500 });
    const soap = (await getProducts(db)).find((product) => product.name === 'Test Soap');
    assert.ok(soap);
    await saveProduct(db, { name: 'Hand Soap', price: 4199, rate: 1200 }, soap.id);
    assert.deepEqual({ ...(await getProducts(db)).find((product) => product.id === soap.id) },
      { id: soap.id, name: 'Hand Soap', price: 4199, rate: 1200 });
    await deleteProduct(db, soap.id);
    assert.equal((await getProducts(db)).length, sampleProducts.length);

    await assert.rejects(saveInvoice(db, [line(0, 0)], fixed(0)), /quantities/);
    await assert.rejects(saveInvoice(db, [line(0)], fixed(16501)), /discount/);
    await assert.rejects(saveInvoice(db, [line(0)], pct(10000)), /at least/);
    const now = new Date(2026, 10, 26, 12);
    const yesterday = new Date(2026, 10, 25, 12).getTime();
    const saved = [];
    for (const [index, fixture] of fixtures.entries()) {
      const invoice = await saveInvoice(db, fixture.items, fixture.discount, index ? now.getTime() + index * 60000 : yesterday);
      assert.equal(invoice.total, fixture.amounts[3]);
      assert.match(invoice.number, /^BB-[0-9A-F]{16}$/);
      const qr = new URL(upiUri(invoice.shop, invoice.number, invoice.total));
      assert.equal(qr.protocol + '//' + qr.host, 'upi://pay');
      assert.deepEqual(Object.fromEntries(qr.searchParams), {
        pa: demoShop.upi, pn: 'Mango Lane & Sons', am: decimal(fixture.amounts[3]), tr: invoice.number, cu: 'INR',
      });
      saved.push(invoice);
    }
    assert.equal(new Set(saved.map((invoice) => invoice.number)).size, 5);
    await saveShop(db, demoShop);
    const catalogue = await getProducts(db);
    await deleteProduct(db, catalogue.find((product) => product.name === 'Assam Tea')!.id);
    connection.close();

    connection = database(path);
    db = connection.db;
    await migrate(db);
    assert.equal(await getAppearance(db), 'dark');
    assert.equal((await getShop(db))?.name, demoShop.name);
    assert.equal((await getProducts(db)).length, sampleProducts.length - 1);
    assert.equal((await getInvoice(db, saved[0].id))?.shop.name, 'Mango Lane & Sons');
    assert.equal((await getInvoice(db, saved[0].id))?.amounts.lines[0].name, 'Assam Tea');
    assert.deepEqual((await listInvoices(db, 'hessian', 0, Number.MAX_SAFE_INTEGER, 10)).map((invoice) => invoice.id),
      [saved[3].id]);
    assert.deepEqual((await listInvoices(db, saved[1].number.toLowerCase(), 0, Number.MAX_SAFE_INTEGER, 10))
      .map((invoice) => invoice.id), [saved[1].id]);
    assert.equal((await listInvoices(db, '', new Date(2026, 10, 26).getTime(), new Date(2026, 10, 27).getTime(), 10)).length, 4);
    const dashboard = await getDashboard(db, now);
    assert.deepEqual([dashboard.today, dashboard.count, dashboard.average, dashboard.lifetime], [70632, 4, 17658, 105282]);
    assert.deepEqual(dashboard.recent.map((invoice) => invoice.id), saved.map((invoice) => invoice.id).reverse());
  } finally {
    connection.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
