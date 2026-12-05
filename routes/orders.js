var express = require('express');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var router = express.Router();

router.get('/orders', function (req, res) {
  var db = store.read();
  var filters = {
    status: req.query.status || 'all',
    search: req.query.search || '',
    from: req.query.from || '',
    to: req.query.to || ''
  };
  res.json(orders.list(db, filters));
});

router.get('/orders/:id', function (req, res) {
  var db = store.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  res.json(o);
});

router.post('/orders', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var items = [];

  if (!Array.isArray(body.items) || !body.items.length) {
    return res.status(400).json({ error: 'Pick at least one item to place an order' });
  }
  if (body.items.length > 100) {
    return res.status(400).json({ error: 'An order cannot contain more than 100 line items' });
  }

  for (var i = 0; i < body.items.length; i++) {
    var input = body.items[i];
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return res.status(400).json({ error: 'Each order line must be an object' });
    }

    var p = inventory.find(db.products, input.id);
    if (!p) {
      return res.status(400).json({ error: 'Unknown product ID ' + input.id });
    }
    var q = Number(input.qty);
    if (!Number.isSafeInteger(q) || q < 1) {
      return res.status(400).json({ error: 'Quantity for ' + p.name + ' must be a positive whole number' });
    }

    // Note: hsn is stored on line items; tax slab is resolved via lib/tax.js
    items.push({
      id: p.id,
      sku: p.sku,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: q
    });
  }

  var paymentMode = body.paymentMode == null ? 'cash' : body.paymentMode;
  if (typeof paymentMode !== 'string' || ['cash', 'upi', 'khata'].indexOf(paymentMode.toLowerCase()) === -1) {
    return res.status(400).json({ error: 'Payment mode must be cash, upi, or khata' });
  }
  paymentMode = paymentMode.toLowerCase();

  var status = body.status == null ? 'completed' : body.status;
  if (typeof status !== 'string' || ['completed', 'pending'].indexOf(status.toLowerCase()) === -1) {
    return res.status(400).json({ error: 'Order status must be completed or pending' });
  }
  status = status.toLowerCase();

  if (body.customer != null && typeof body.customer !== 'string') {
    return res.status(400).json({ error: 'Customer name must be text' });
  }
  if (body.customer && body.customer.length > 200) {
    return res.status(400).json({ error: 'Customer name cannot exceed 200 characters' });
  }
  var customerId = body.customerId == null || body.customerId === '' ? null : Number(body.customerId);
  if (customerId !== null && (!Number.isSafeInteger(customerId) || !ledger.findCustomer(db, customerId))) {
    return res.status(400).json({ error: 'Unknown customer ID' });
  }

  var stock = inventory.check(db.products, items);
  if (!stock.ok) {
    return res.status(409).json({ error: stock.msg });
  }

  var sub = pricing.subtotal(items);
  var rawCoupon = coupons.normalizeCode(body.coupon);
  if (rawCoupon) {
    var checkCoupon = coupons.validate(rawCoupon, sub);
    if (!checkCoupon.valid) {
      return res.status(400).json({ error: checkCoupon.error });
    }
  }

  var totals = pricing.computeTotals(items, rawCoupon);
  var customerName = (body.customer || '').trim() || 'Walk-in';
  if (customerId !== null) {
    customerName = ledger.findCustomer(db, customerId).name;
  }

  if (paymentMode === 'khata') {
    if (!customerId) {
      return res.status(400).json({ error: 'Select a registered Khata customer account for credit billing' });
    }
    var khataRes = ledger.chargeOrderToKhata(db, customerId, totals.total);
    if (!khataRes.ok) {
      return res.status(409).json({ error: khataRes.error });
    }
  }

  inventory.reserve(db.products, items);

  var order = orders.add(db, {
    customer: customerName,
    customerId: customerId,
    paymentMode: paymentMode,
    status: status,
    items: items,
    coupon: rawCoupon,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  });

  store.appendAudit(db, 'ORDER_CREATED', 'Order #' + order.id + ' (' + customerName + ') ₹' + order.total.toFixed(2));
  store.write(db);

  res.status(201).json(order);
});

router.post('/orders/:id/cancel', function (req, res) {
  var db = store.read();
  var reason = (req.body && req.body.reason) ? req.body.reason : 'Cancelled from order desk';
  if (typeof reason !== 'string' || reason.length > 500) {
    return res.status(400).json({ error: 'Cancellation reason must be text up to 500 characters' });
  }
  var result = orders.cancel(db, req.params.id, reason);

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(db, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
  store.write(db);

  res.json(result.order);
});

module.exports = router;
