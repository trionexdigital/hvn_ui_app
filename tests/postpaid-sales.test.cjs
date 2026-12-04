const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./helpers/load-ts.cjs');
const calls = [];
const { sellInventoryRecords } = load(require('node:path').join(__dirname, '../src/lib/inventory-sales.ts'), {
  './api': { async request(path, body) { calls.push({ path, body }); return { saved: 1 }; } }
});

test('inventory and pre-booking sales submit IDs and sale details to the same-origin backend', async () => {
  const details = { soldTo: 'Buyer', salePrice: 100, saleDate: new Date('2026-11-29T12:00:00Z') };
  for (const source of ['numbers', 'prebookings']) {
    assert.equal(await sellInventoryRecords({}, 'profile', source, ['number'], details, 1), 1);
    assert.deepEqual(calls.pop(), { path: '/api/hvn/sell', body: { source, ids: ['number'],
      ...details, saleDate: '2026-11-29T12:00:00.000Z' } });
  }
});
