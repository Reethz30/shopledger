const { test } = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../lib/ledger');

function sampleDb() {
  return {
    customers: [{ id: 1, name: 'Customer', openingBalance: 0, totalBilled: 200, totalSettled: 50 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('ledger converts a numeric settlement string before updating totals', () => {
  const db = sampleDb();
  const result = ledger.recordSettlement(db, 1, '125.50', 'upi', 'Receipt');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 125.5);
  assert.equal(result.customer.totalSettled, 175.5);
  assert.equal(result.customer.balance, 24.5);
});

test('ledger rejects invalid settlement amounts without changing customer totals', () => {
  for (const amount of [null, '', 'abc', NaN, Infinity, 0, -1, true]) {
    const db = sampleDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'Invalid');
    assert.equal(result.ok, false, String(amount));
    assert.equal(db.customers[0].totalSettled, 50, String(amount));
    assert.equal(db.settlements.length, 0, String(amount));
  }
});
