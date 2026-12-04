const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const load = (relative, dependencies = {}) => {
  const filename = path.resolve(__dirname, relative); const loaded = new Module(filename, module);
  loaded.require = name => dependencies[name] || require(name);
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
  return loaded.exports;
};
const billing = load('../src/lib/postpaid-billing.ts');
const dates = date => date;
const employee = { uid: 'e', displayName: 'Employee', role: 'employee' };
const admin = { uid: 'a', displayName: 'Admin', role: 'admin' };

test('billing helper source stays identical between UI and bot', () => {
  const ui = fs.readFileSync(path.resolve(__dirname, '../src/lib/postpaid-billing.ts'), 'utf8');
  const bot = fs.readFileSync(path.resolve(__dirname, '../../hvn-telegram-bot-kvm2/src/shared/utils/postpaidBilling.ts'), 'utf8');
  assert.equal(ui.replaceAll('\r\n', '\n'), bot.replaceAll('\r\n', '\n'));
});

test('example advances 0/2 → 1/2 → 2/2 and admin reversal restores tracking without shifting dates', () => {
  let record = billing.initializePostpaidBilling(new Date('2026-12-03T10:00:00+05:30'), dates);
  assert.deepEqual(record.bills.map(bill => billing.billingDay(bill.dueDate)), ['2026-12-03', '2027-01-03']);
  assert.equal(record.bills[0].dueDate.toISOString(), '2026-12-02T18:30:00.000Z');
  record = billing.changeBillPayment(record, 'pay', 1, employee, dates, new Date('2027-02-01'));
  assert.equal(billing.billingProgress(record).paidCount, 1);
  assert.equal(billing.billingDay(billing.billingProgress(record).nextBill.dueDate), '2027-01-03');
  record = billing.changeBillPayment(record, 'pay', 2, employee, dates, new Date('2027-02-01'));
  assert.equal(billing.billingProgress(record).completed, true);
  record = billing.changeBillPayment(record, 'undo', undefined, admin, dates);
  assert.equal(billing.billingProgress(record).paidCount, 1);
  assert.equal(record.completedAt, null);
  assert.equal(record.revision, 3);
});

test('calendar months clamp month ends and cover leap years and year changes', () => {
  for (const [first, second] of [['2026-01-31', '2026-02-28'], ['2028-01-31', '2028-02-29'], ['2026-03-31', '2026-04-30'], ['2026-12-31', '2027-01-31']]) {
    assert.equal(billing.billingDay(billing.billingDates(new Date(first + 'T00:00:00+05:30'))[1]), second);
  }
  assert.equal(billing.billingDay(new Date('2026-12-02T18:29:59Z')), '2026-12-02');
  assert.equal(billing.billingDay(new Date('2026-12-02T18:30:00Z')), '2026-12-03');
});

test('missing dates, early payments, out-of-order payments and employee reversals are rejected', () => {
  for (const date of [null, undefined, 'bad', new Date(NaN)]) assert.throws(() => billing.initializePostpaidBilling(date, dates));
  const record = billing.initializePostpaidBilling(new Date('2026-12-03'), dates);
  assert.throws(() => billing.changeBillPayment(record, 'pay', 1, employee, dates, new Date('2026-12-01')), /on or after/);
  assert.throws(() => billing.changeBillPayment(record, 'pay', 2, employee, dates, new Date('2027-02-01')), /earliest/);
  assert.throws(() => billing.changeBillPayment(record, 'undo', undefined, employee, dates), /administrators/);
  assert.throws(() => billing.changeBillPayment(record, 'undo', undefined, admin, dates), /no payment/);
});

test('source-qualified rows retain unsold stock and pending sales, excluding history and completed tracking', () => {
  const { postpaidRows } = load('../src/lib/postpaid-view.ts', { './postpaid-billing': billing });
  const initial = billing.initializePostpaidBilling(new Date('2020-01-01'), dates);
  const number = { id: 'same', mobile: '9559159555', numberType: 'Postpaid' };
  const completed = billing.changeBillPayment(billing.changeBillPayment(initial, 'pay', 1, admin, dates), 'pay', 2, admin, dates);
  const rows = postpaidRows([number, { ...number, id: 'prepaid', numberType: 'Prepaid' }], [{ id: 'same', originalNumberData: number }], [
    { id: 'same', originalNumberData: number, postpaidBilling: initial }, { id: 'old', originalNumberData: number }, { id: 'done', originalNumberData: number, postpaidBilling: completed }
  ]);
  assert.deepEqual(rows.map(row => row.rowKey), ['numbers:same', 'prebookings:same', 'sales:same']);
});

module.exports = { load };
