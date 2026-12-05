const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const store = require('../lib/store');

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

test('order and settlement routes validate requests using an in-memory store', async (t) => {
  let db = {
    products: [{ id: 1, sku: 'ONE', name: 'One left', hsn: '1006', price: 10, stock: 1, reserved: 0 }],
    customers: [{ id: 1, name: 'Customer', openingBalance: 0, totalBilled: 200, totalSettled: 50, creditLimit: 1000 }],
    orders: [],
    settlements: [],
    auditLog: [],
    nextOrderId: 1001,
    nextSettlementId: 501
  };
  let writeCount = 0;
  const originalRead = store.read;
  const originalWrite = store.write;
  store.read = () => clone(db);
  store.write = (next) => { db = clone(next); writeCount++; };

  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    store.read = originalRead;
    store.write = originalWrite;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body) => fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });

  for (const qty of [0, -1, 1.5, '2abc']) {
    const response = await post('/api/orders', { items: [{ id: 1, qty }] });
    assert.equal(response.status, 400, String(qty));
  }

  const duplicateLines = await post('/api/orders', {
    items: [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]
  });
  assert.equal(duplicateLines.status, 409);
  assert.equal(writeCount, 0);

  const oversized = await fetch(base + '/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items: [], unused: 'x'.repeat(110 * 1024) })
  });
  assert.equal(oversized.status, 413);
  assert.equal(writeCount, 0);

  const placed = await post('/api/orders', { items: [{ id: 1, qty: 1 }] });
  assert.equal(placed.status, 201);
  assert.equal(db.products[0].stock, 0);

  const cancelled = await post('/api/orders/1001/cancel', {});
  assert.equal(cancelled.status, 200);
  assert.equal(db.products[0].stock, 1);

  const settled = await post('/api/customers/1/settle', { amount: '125.50', mode: 'upi' });
  assert.equal(settled.status, 201);
  assert.equal(db.customers[0].totalSettled, 175.5);
  assert.equal(db.customers[0].balance, 24.5);

  const badSettlement = await post('/api/customers/1/settle', { amount: 'not-a-number', mode: 'cash' });
  assert.equal(badSettlement.status, 400);
});

test('pricing preview rejects invalid quantities', async (t) => {
  const originalRead = store.read;
  store.read = () => ({
    products: [{ id: 1, name: 'Sample', hsn: '1006', price: 10, stock: 2 }],
    orders: [], customers: [], settlements: [], auditLog: []
  });

  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    store.read = originalRead;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  await new Promise((resolve) => server.once('listening', resolve));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/pricing/preview`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items: [{ id: 1, qty: 0.5 }] })
  });
  assert.equal(response.status, 400);
});

test('admin export requires the configured bearer key, never a URL query key', async (t) => {
  const config = require('../config');
  const originalRead = store.read;
  const originalKey = config.adminKey;
  store.read = () => ({ export: 'in-memory-only' });
  config.adminKey = 'test-secret';

  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    store.read = originalRead;
    config.adminKey = originalKey;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/admin/export`;

  const queryKey = await fetch(base + '?key=test-secret');
  assert.equal(queryKey.status, 403);
  const bearerKey = await fetch(base, { headers: { authorization: 'Bearer test-secret' } });
  assert.equal(bearerKey.status, 200);
  assert.deepEqual(await bearerKey.json(), { export: 'in-memory-only' });
});
