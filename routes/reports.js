var express = require('express');
var crypto = require('crypto');
var config = require('../config');
var store = require('../lib/store');
var reports = require('../lib/reports');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');

var router = express.Router();

router.get('/reports/dashboard', function (req, res) {
  var db = store.read();
  res.json({
    shop: config.shop,
    summary: reports.getDashboardSummary(db),
    recentAudit: (db.auditLog || []).slice(0, 12)
  });
});

router.get('/reports/gst-reconciliation', function (req, res) {
  var db = store.read();
  res.json(reports.getGstReconciliation(db));
});

// Cart live preview calculation for the POS drawer
router.post('/pricing/preview', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var rawItems = body.items == null ? [] : body.items;
  if (!Array.isArray(rawItems) || rawItems.length > 100) {
    return res.status(400).json({ error: 'Items must be a list with at most 100 lines' });
  }
  var resolved = [];

  for (var i = 0; i < rawItems.length; i++) {
    var rawItem = rawItems[i];
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      return res.status(400).json({ error: 'Each preview line must be an object' });
    }
    var quantity = Number(rawItem.qty);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return res.status(400).json({ error: 'Preview quantities must be positive whole numbers' });
    }

    var p = null;
    for (var j = 0; j < db.products.length; j++) {
      if (db.products[j].id == rawItem.id) {
        p = db.products[j];
        break;
      }
    }
    if (!p) {
      return res.status(400).json({ error: 'Unknown product ID ' + rawItem.id });
    }

    resolved.push({ id: p.id, name: p.name, hsn: p.hsn, price: p.price, qty: quantity });
  }

  var sub = pricing.subtotal(resolved);
  var code = coupons.normalizeCode(body.coupon);
  var couponStatus = coupons.validate(code, sub);
  var totals = pricing.computeTotals(resolved, couponStatus.valid ? code : '');

  res.json({
    totals: totals,
    couponStatus: couponStatus
  });
});

router.get('/admin/export', function (req, res) {
  if (!config.adminKey) {
    return res.status(503).json({ error: 'Admin export is disabled; configure ADMIN_KEY' });
  }

  var provided = req.get('authorization') || '';
  var expected = 'Bearer ' + config.adminKey;
  var providedBuffer = Buffer.from(provided);
  var expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(providedBuffer, expectedBuffer)) {
    return res.sendStatus(403);
  }
  res.json(store.read());
});

module.exports = router;
