const { test } = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');

test('inventory allows an order to consume the last sellable unit', () => {
  const products = [{ id: 1, name: 'One left', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('inventory aggregates duplicate order lines before checking stock', () => {
  const products = [{ id: 1, name: 'Four sellable', stock: 5, reserved: 1 }];
  const result = inventory.check(products, [{ id: 1, qty: 2 }, { id: 1, qty: 3 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /4 available/);
});

test('inventory rejects non-positive or fractional quantities', () => {
  const products = [{ id: 1, name: 'Stock', stock: 5, reserved: 0 }];
  for (const qty of [0, -1, 1.5, NaN, Infinity]) {
    assert.equal(inventory.check(products, [{ id: 1, qty }]).ok, false);
  }
});

test('cancelling an order restores deducted stock and leaves quote reservations unchanged', () => {
  const products = [{ id: 1, stock: 3, reserved: 2 }];
  const items = [{ id: 1, qty: 2 }];
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 1);

  inventory.release(products, items);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].reserved, 2);
});
