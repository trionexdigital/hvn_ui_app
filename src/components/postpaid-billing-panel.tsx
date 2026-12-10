"use client";

import { useState } from 'react';
import type { SaleRecord } from '@/lib/data';
import { useApp } from '@/context/app-context';
import { useAuth } from '@/context/auth-context';
import { billingDay, billingProgress } from '@/lib/postpaid-billing';
import { authenticatedServerRequest } from '@/lib/postpaid-api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { useIndiaDay } from '@/hooks/use-india-day';
import { ApiError } from '@/lib/api';
import { doc, getDoc, recordsClient } from '@/lib/hvn-records';

type Confirmation = { action: 'pay' | 'undo'; billNumber?: number; operationId: string; expectedRevision: number; reason: string };

export function PostpaidBillingPanel({ sale: initial }: { sale: SaleRecord }) {
  const { sales } = useApp();
  const { user, role, profile } = useAuth();
  const today = useIndiaDay();
  const liveSale = sales.find(record => record.id === initial.id);
  const [refreshedSale, setRefreshedSale] = useState<SaleRecord>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [saving, setSaving] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  if (!liveSale?.postpaidBilling) return <p>This sale is unavailable or has no bill tracking.</p>;
  const sale = refreshedSale?.id === liveSale.id && refreshedSale.postpaidBilling &&
    refreshedSale.postpaidBilling.revision > liveSale.postpaidBilling.revision ? refreshedSale : liveSale;
  const billing = sale.postpaidBilling!;
  const { paidCount, nextBill, completed } = billingProgress(billing);
  const canPay = role === 'admin' || profile?.displayName === sale.originalNumberData.assignedTo;
  const begin = (action: 'pay' | 'undo') => {
    setError(''); setNotice('');
    setConfirmation({ action, billNumber: action === 'pay' ? nextBill?.number : undefined,
      operationId: crypto.randomUUID(), expectedRevision: billing.revision, reason: '' });
  };
  const refreshSale = async () => {
    setNeedsRefresh(true);
    setRefreshing(true);
    try {
      const record = await getDoc(doc(recordsClient, 'sales', sale.id));
      if (!record.exists() || !record.data()?.postpaidBilling) {
        setError('This sale is unavailable or has no bill tracking.');
        return;
      }
      setRefreshedSale({ ...record.data(), id: record.id } as SaleRecord);
      setNeedsRefresh(false);
    } catch {
      setError('Could not load the latest billing details. Try refreshing again.');
    } finally {
      setRefreshing(false);
    }
  };
  const submit = async () => {
    if (!confirmation || !user || saving) return;
    setSaving(true); setError('');
    try {
      const path = confirmation.action === 'pay' ? `/api/postpaid/${encodeURIComponent(sale.id)}/bills/${confirmation.billNumber}/pay` : `/api/postpaid/${encodeURIComponent(sale.id)}/undo-payment`;
      await authenticatedServerRequest(user, path, { operationId: confirmation.operationId, expectedRevision: confirmation.expectedRevision,
        ...(confirmation.action === 'undo' ? { reason: confirmation.reason.trim() } : {}) });
      setConfirmation(null); setNotice(confirmation.action === 'pay' ? 'Bill payment saved.' : 'Payment reversed; tracking restored.');
      await refreshSale();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        setConfirmation(null);
        setError('Billing changed. Review the latest details before confirming again.');
        await refreshSale();
      } else {
        setError(failure instanceof Error ? failure.message : 'Could not update payment. Retry this confirmation.');
      }
    }
    finally { setSaving(false); }
  };
  return <div className="space-y-4">
    <div className="flex items-center gap-2"><Badge>{paidCount}/2 paid</Badge><span>{completed ? 'Tracking completed' : 'Sold – Bill Pending'}</span></div>
    <p className="text-sm text-muted-foreground">Account: {sale.originalNumberData.accountName || 'N/A'} · Assigned to: {sale.originalNumberData.assignedTo}</p>
    {billing.bills.map(bill => <div key={bill.number} className="rounded border p-3 text-sm space-y-1">
      <p className="font-medium">Bill {bill.number}/2 · {billingDay(bill.dueDate).split('-').reverse().join('/')} (IST)</p>
      <p>{bill.paidAt ? `Paid on ${billingDay(bill.paidAt)} by ${bill.paidByName}` : billingDay(bill.dueDate) < today ? 'Overdue – unpaid' : 'Pending'}</p>
    </div>)}
    {!confirmation && !saving && !needsRefresh && <div className="flex flex-wrap gap-2">
      {canPay && nextBill && <Button disabled={billingDay(nextBill.dueDate) > today} onClick={() => begin('pay')}>Mark bill {nextBill.number} paid</Button>}
      {role === 'admin' && paidCount > 0 && <Button variant="outline" onClick={() => begin('undo')}>Reverse latest payment</Button>}
    </div>}
    {refreshing && <p role="status" className="text-sm text-muted-foreground">Refreshing billing details…</p>}
    {needsRefresh && !refreshing && <Button variant="outline" onClick={() => { setError(''); void refreshSale(); }}>Refresh billing details</Button>}
    {confirmation && <div className="rounded border p-3 space-y-3">
      <p>{confirmation.action === 'pay' ? `Confirm bill ${confirmation.billNumber}/2 is paid for ${sale.mobile}?` : `Reverse the latest payment for ${sale.mobile}?`}</p>
      {confirmation.action === 'undo' && <Input aria-label="Reason for reversing payment" placeholder="Required reason" maxLength={500} value={confirmation.reason} disabled={saving} onChange={event => setConfirmation({ ...confirmation, reason: event.target.value })} />}
      <div className="flex gap-2"><Button disabled={saving || confirmation.action === 'undo' && !confirmation.reason.trim()} onClick={submit}>{saving ? 'Saving…' : 'Confirm'}</Button>
        <Button variant="outline" disabled={saving} onClick={() => { setConfirmation(null); setError(''); }}>Cancel</Button></div>
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <details><summary className="cursor-pointer text-sm font-medium">Billing history</summary>
      <div className="max-h-48 overflow-auto space-y-2 mt-2">{(sale.originalNumberData.history || []).filter(event => event.action.startsWith('Postpaid ')).map(event =>
        <p key={event.id} className="text-sm">{billingDay(event.timestamp)} · {event.performedBy} · {event.description}</p>)}</div>
    </details>
  </div>;
}
