const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// POST /api/orders persists price, qty, and HSN, but does not persist gstRate.
// Undefined keeps that checkout snapshot shape while making the optional field explicit.
function item(name, hsn, price, qty) {
  return { name, sku: name, hsn, price, qty, gstRate: undefined };
}

const orders = {
  '1001': {
    coupon: '',
    items: [
      item('Assam CTC Masala Chai 250g', '0902', 140, 2),
      item('Unpolished Toor Dal 1kg', '0713', 165, 2)
    ],
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    currentInvoice: { tax: 66.9, total: 676.9, rates: [18, 5] }
  },
  '1002': {
    coupon: 'SAVE10',
    items: [
      item('Indrayani Basmati Rice 5kg', '1006', 640, 1),
      item('Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
    ],
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    currentInvoice: { tax: 45.9, discount: 102, total: 963.9, rates: [5, 5] }
  },
  '1004': {
    coupon: 'SAVE10',
    items: [item('Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)],
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    currentInvoice: { tax: 104.5, discount: 150, total: 2194.5, rates: [5] }
  },
  '1008': {
    coupon: '',
    items: [
      item('Assam CTC Masala Chai 250g', '0902', 140, 1),
      item('Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
    ],
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    currentInvoice: { tax: 90, total: 590, rates: [18, 18] }
  }
};

for (const [id, sample] of Object.entries(orders)) {
  test(`CURRENT BEHAVIOUR: order #${id} invoice figures`, () => {
    const checkout = pricing.computeTotals(sample.items, sample.coupon);
    const figures = invoice.computeInvoiceFigures({ id: Number(id), ...sample });

    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      sample.checkout
    );
    assert.equal(figures.subtotal, sample.checkout.subtotal);
    assert.equal(figures.tax, sample.currentInvoice.tax);
    assert.equal(figures.total, sample.currentInvoice.total);
    if (sample.currentInvoice.discount !== undefined) {
      assert.equal(figures.discount, sample.currentInvoice.discount);
    }
    assert.deepEqual(figures.rows.map((row) => row.gstPercent), sample.currentInvoice.rates);
  });
}

test('FIXED BEHAVIOUR: invoice figures and line GST match checkout for all sample orders', () => {
  for (const sample of Object.values(orders)) {
    const checkout = pricing.computeTotals(sample.items, sample.coupon);
    const figures = invoice.computeInvoiceFigures(sample);

    assert.deepEqual(
      {
        subtotal: figures.subtotal,
        discount: figures.discount,
        tax: figures.tax,
        cgst: figures.cgst,
        sgst: figures.sgst,
        total: figures.total
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        cgst: checkout.cgst,
        sgst: checkout.sgst,
        total: checkout.total
      }
    );
    assert.deepEqual(
      figures.rows.map((row) => ({ gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax })),
      checkout.lines.map((line) => ({ gstPercent: line.gstPercent, line: line.gross, lineTax: line.tax }))
    );
  }
});
