const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const loadTs = require('./helpers/load-ts.cjs');
const { Timestamp } = loadTs(require('node:path').join(__dirname, '../src/lib/record-date.ts'));
const load = (relative, dependencies = {}) => {
  const filename = path.resolve(__dirname, relative), loaded = new Module(filename, module);
  loaded.require = name => dependencies[name] || require(name);
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText, filename);
  return loaded.exports;
};
const billing = load('../src/lib/postpaid-billing.ts');
let sale, role;
const component = tag => props => React.createElement(tag, props, props.children);
const { PostpaidBillingPanel } = load('../src/components/postpaid-billing-panel.tsx', {
  '@/context/app-context': { useApp: () => ({ sales: [sale] }) },
  '@/context/auth-context': { useAuth: () => ({ user: { uid: 'employee' }, role, profile: { displayName: 'Employee' } }) },
  '@/lib/postpaid-billing': billing, '@/lib/postpaid-api': {}, '@/hooks/use-india-day': { useIndiaDay: () => '2026-11-09' },
  '@/lib/api': load('../src/lib/api.ts'), '@/lib/hvn-records': {},
  './ui/button': { Button: component('button') }, './ui/input': { Input: component('input') }, './ui/badge': { Badge: component('span') }
});
const actor = { uid: 'employee', displayName: 'Employee', role: 'employee' };
const render = () => renderToStaticMarkup(React.createElement(PostpaidBillingPanel, { sale }));
test('billing panel renders unpaid, partial and completed progress with permitted actions and retained history', () => {
  role = 'employee';
  sale = { id: 'sale', mobile: '9559159555', originalNumberData: { assignedTo: 'Employee', history: [{ id: 'event', action: 'Postpaid Bill Paid', timestamp: Timestamp.now(), performedBy: 'Employee', description: 'Payment history retained' }] }, postpaidBilling: billing.initializePostpaidBilling(new Date('2020-01-03'), Timestamp.fromDate) };
  assert.match(render(), /0\/2 paid/); assert.match(render(), /Mark bill 1 paid/); assert.match(render(), /Overdue/);
  sale.postpaidBilling = billing.changeBillPayment(sale.postpaidBilling, 'pay', 1, actor, Timestamp.fromDate);
  assert.match(render(), /1\/2 paid/); assert.match(render(), /Mark bill 2 paid/);
  sale.postpaidBilling = billing.changeBillPayment(sale.postpaidBilling, 'pay', 2, actor, Timestamp.fromDate);
  assert.match(render(), /Tracking completed/); assert.doesNotMatch(render(), /Mark bill/);
  role = 'admin'; assert.match(render(), /Reverse latest payment/); assert.match(render(), /Payment history retained/);
});

test('Sales details actually embeds completed billing and exposes the admin reversal action', () => {
  role = 'admin';
  sale = { id: 'completed', mobile: '9559159555', salePrice: 100, originalNumberData: { assignedTo: 'Employee', history: [] }, postpaidBilling: billing.initializePostpaidBilling(new Date('2020-01-03'), Timestamp.fromDate) };
  sale.postpaidBilling = billing.changeBillPayment(billing.changeBillPayment(sale.postpaidBilling, 'pay', 1, actor, Timestamp.fromDate), 'pay', 2, actor, Timestamp.fromDate);
  const { SaleDetailsModal } = load('../src/components/sale-details-modal.tsx', {
    './postpaid-billing-panel': { PostpaidBillingPanel },
    '@/components/ui/dialog': Object.fromEntries(['Dialog', 'DialogContent', 'DialogHeader', 'DialogTitle', 'DialogDescription', 'DialogFooter'].map(name => [name, component('div')])),
    '@/components/ui/button': { Button: component('button') }, '@/components/ui/separator': { Separator: component('hr') }, './ui/separator': { Separator: component('hr') }, './ui/utils': {},
    '@/lib/utils': { cn: (...classes) => classes.filter(Boolean).join(' ') }
  });
  const html = renderToStaticMarkup(React.createElement(SaleDetailsModal, { isOpen: true, onClose() {}, sale }));
  assert.match(html, /Tracking completed/);
  assert.match(html, /Reverse latest payment/);
});
