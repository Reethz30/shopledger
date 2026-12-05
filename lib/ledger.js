var dates = require('./dates');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

function findCustomer(db, id) {
  if (!id || !db.customers) return null;
  for (var i = 0; i < db.customers.length; i++) {
    if (db.customers[i].id == id) return db.customers[i];
  }
  return null;
}

function getBalance(customer) {
  return round2(
    Number(customer.openingBalance || 0) +
    Number(customer.totalBilled || 0) -
    Number(customer.totalSettled || 0)
  );
}

exports.findCustomer = findCustomer;

exports.listCustomers = function (db) {
  return (db.customers || []).map(function (c) {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      type: c.type || 'Retail',
      gstin: c.gstin || '',
      creditLimit: Number(c.creditLimit) || 5000,
      openingBalance: Number(c.openingBalance) || 0,
      totalBilled: Number(c.totalBilled) || 0,
      totalSettled: Number(c.totalSettled) || 0,
      balance: getBalance(c)
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var currentBalance = getBalance(c);
  var projected = round2(currentBalance + Number(orderTotal));

  if (c.creditLimit && projected > c.creditLimit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2(Number(c.totalBilled || 0) + Number(orderTotal));
  c.balance = getBalance(c);
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2(Number(c.totalBilled || 0) - Number(orderTotal)));
  c.balance = getBalance(c);
};

// Records a customer payment settling their outstanding Khata balance
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var amountValue = Number(amount);
  if ((typeof amount !== 'number' && typeof amount !== 'string') ||
      (typeof amount === 'string' && !amount.trim()) || !isFinite(amountValue) || amountValue <= 0) {
    return { ok: false, error: 'Settlement amount must be greater than zero' };
  }
  var amountCents = Math.round((amountValue + 1e-9) * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { ok: false, error: 'Settlement amount must be a valid amount in rupees and paise' };
  }
  amountValue = amountCents / 100;

  // Update customer ledger totals
  c.totalSettled = round2(Number(c.totalSettled || 0) + amountValue);
  c.balance = getBalance(c);

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: amountValue,
    mode: mode || 'upi',
    note: note || 'Khata settlement'
  };

  if (!db.settlements) db.settlements = [];
  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};
