"use client";

import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import { useApp } from '@/context/app-context';
import { useAuth } from '@/context/auth-context';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TableSpinner } from '@/components/ui/spinner';
import { Pagination } from '@/components/pagination';
import { EditPostpaidDetailsModal } from '@/components/edit-postpaid-details-modal';
import { BulkEditPostpaidDetailsModal } from '@/components/bulk-edit-postpaid-details-modal';
import { PostpaidBillingPanel } from '@/components/postpaid-billing-panel';
import { billingDay, billingProgress } from '@/lib/postpaid-billing';
import { postpaidRows, type PostpaidRow } from '@/lib/postpaid-view';
import { useIndiaDay } from '@/hooks/use-india-day';

const dateLabel = (date: Parameters<typeof billingDay>[0]) => date ? billingDay(date).split('-').reverse().join('/') : 'N/A';

export default function PostpaidPage() {
  const { numbers, preBookings, sales, loading, addActivity } = useApp();
  const { user } = useAuth();
  const today = useIndiaDay();
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selection, setSelection] = useState<string[]>([]);
  const [editing, setEditing] = useState<PostpaidRow | null>(null);
  const [bulkEdit, setBulkEdit] = useState(false);
  const [billingSaleId, setBillingSaleId] = useState<string | null>(null);
  const rows = useMemo(() => postpaidRows(numbers, preBookings, sales), [numbers, preBookings, sales]);
  const filtered = useMemo(() => {
    const result = rows.filter(row => {
      const progress = row.sale?.postpaidBilling ? billingProgress(row.sale.postpaidBilling) : null;
      return (row.mobile.includes(search) || (row.accountName || '').toLowerCase().includes(search.toLowerCase())) &&
        (stage === 'all' || stage === row.source || stage === 'zero' && progress?.paidCount === 0 ||
          stage === 'one' && progress?.paidCount === 1 || stage === 'overdue' && progress?.nextBill && billingDay(progress.nextBill.dueDate) < today);
    });
    return result.sort((a, b) => sort === 'mobile' ? a.mobile.localeCompare(b.mobile) : sort === 'bill' ?
      (a.sale?.postpaidBilling?.bills.find(bill => !bill.paidAt)?.dueDate?.toMillis() || a.billDate?.toMillis() || Infinity) -
      (b.sale?.postpaidBilling?.bills.find(bill => !bill.paidAt)?.dueDate?.toMillis() || b.billDate?.toMillis() || Infinity) : b.srNo - a.srNo);
  }, [rows, search, stage, sort, today]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selected = rows.filter(row => selection.includes(row.rowKey));
  const editable = selected.filter(row => row.source !== 'sales');
  const allSelected = visible.length > 0 && visible.every(row => selection.includes(row.rowKey));
  const billingSale = sales.find(sale => sale.id === billingSaleId);
  const exportSelected = () => {
    const csv = Papa.unparse(selected.map(row => {
      const billing = row.sale?.postpaidBilling;
      const progress = billing ? billingProgress(billing) : null;
      return { Mobile: row.mobile, Account: row.accountName || 'N/A', Stage: row.source === 'sales' ? 'Sold – Bill Pending' : row.source === 'numbers' ? 'Inventory' : 'Pre-Booked',
        RTP: row.status, 'PD Bill': row.pdBill || 'No', 'Bill Date': dateLabel(row.billDate),
        'Bill 1 Date': dateLabel(billing?.bills[0].dueDate), 'Bill 1 Paid': billing?.bills[0].paidAt ? 'Yes' : billing ? 'No' : '',
        'Bill 2 Date': dateLabel(billing?.bills[1].dueDate), 'Bill 2 Paid': billing?.bills[1].paidAt ? 'Yes' : billing ? 'No' : '',
        Progress: progress ? `${progress.paidCount}/2` : '', 'Next Bill': dateLabel(progress?.nextBill?.dueDate) };
    }));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'postpaid_numbers.csv'; anchor.click(); URL.revokeObjectURL(url);
    addActivity({ employeeName: user?.displayName || 'User', action: 'Exported Data', description: `Exported ${selected.length} Postpaid records.` });
  };
  return <>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <Input className="sm:w-64" aria-label="Search postpaid numbers" placeholder="Search number or account…" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
      <Select value={stage} onValueChange={value => { setStage(value); setPage(1); }}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger><SelectContent>
        {[['all', 'All active records'], ['numbers', 'Inventory'], ['prebookings', 'Pre-Booked'], ['sales', 'Sold – Bill Pending'], ['zero', '0/2 paid'], ['one', '1/2 paid'], ['overdue', 'Overdue']].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
      </SelectContent></Select>
      <Select value={sort} onValueChange={setSort}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent>
        <SelectItem value="newest">Newest first</SelectItem><SelectItem value="mobile">Number</SelectItem><SelectItem value="bill">Bill date</SelectItem>
      </SelectContent></Select>
      <Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent>
        {[10, 25, 50, 100, 250, 500, 1000, 5000].map(size => <SelectItem key={size} value={String(size)}>{size} / page</SelectItem>)}
      </SelectContent></Select>
      {selected.length > 0 && <Button variant="outline" onClick={exportSelected}>Export selected ({selected.length})</Button>}
      {editable.length > 0 && <Button variant="outline" onClick={() => setBulkEdit(true)}>Edit unsold details ({editable.length})</Button>}
    </div>
    <div className="overflow-hidden rounded-lg border bg-card"><Table><TableHeader><TableRow>
      <TableHead><Checkbox aria-label="Select page" checked={allSelected} onCheckedChange={checked => setSelection(previous => checked ? [...new Set([...previous, ...visible.map(row => row.rowKey)])] : previous.filter(key => !visible.some(row => row.rowKey === key)))} /></TableHead>
      {['Number', 'Stage', 'RTP', 'RTP Date', 'PD Bill', 'Bill 1 / Bill Date', 'Bill 2', 'Progress', 'Next Bill', 'Actions'].map(label => <TableHead key={label}>{label}</TableHead>)}
    </TableRow></TableHeader><TableBody>
      {loading ? <TableSpinner colSpan={11} /> : visible.length ? visible.map(row => {
        const billing = row.sale?.postpaidBilling;
        const progress = billing ? billingProgress(billing) : null;
        const overdue = progress?.nextBill && billingDay(progress.nextBill.dueDate) < today;
        return <TableRow key={row.rowKey}>
          <TableCell><Checkbox checked={selection.includes(row.rowKey)} aria-label={`Select ${row.mobile}`} onCheckedChange={checked => setSelection(previous => checked ? [...previous, row.rowKey] : previous.filter(key => key !== row.rowKey))} /></TableCell>
          <TableCell className="font-medium">{row.mobile}<p className="text-xs text-muted-foreground">{row.accountName || 'N/A'} · Sum {row.sum}</p></TableCell>
          <TableCell><Badge variant={row.sale ? 'secondary' : 'outline'}>{row.sale ? 'Sold – Bill Pending' : row.source === 'prebookings' ? 'Pre-Booked' : 'Inventory'}</Badge></TableCell>
          <TableCell>{row.status}</TableCell><TableCell>{dateLabel(row.rtpDate)}</TableCell><TableCell>{row.pdBill || 'No'}</TableCell>
          <TableCell>{dateLabel(billing?.bills[0].dueDate || row.billDate)}{billing?.bills[0].paidAt && <p className="text-xs">Paid</p>}</TableCell>
          <TableCell>{dateLabel(billing?.bills[1].dueDate)}{billing?.bills[1].paidAt && <p className="text-xs">Paid</p>}</TableCell>
          <TableCell>{progress ? `${progress.paidCount}/2` : '—'}</TableCell>
          <TableCell>{dateLabel(progress?.nextBill?.dueDate)}{overdue && <Badge variant="destructive">Overdue</Badge>}</TableCell>
          <TableCell>{row.sale ? <Button size="sm" variant="outline" onClick={() => setBillingSaleId(row.sourceId)}>Manage bills</Button> :
            <Button size="sm" variant="outline" onClick={() => setEditing(row)}>Edit details</Button>}</TableCell>
        </TableRow>;
      }) : <TableRow><TableCell colSpan={11} className="text-center h-24">No matching Postpaid numbers.</TableCell></TableRow>}
    </TableBody></Table></div>
    <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} itemsPerPage={pageSize} totalItems={filtered.length} />
    {editing && <EditPostpaidDetailsModal isOpen onClose={() => setEditing(null)} number={{ ...editing, id: editing.rowKey }} />}
    <BulkEditPostpaidDetailsModal isOpen={bulkEdit} onClose={() => { setBulkEdit(false); setSelection([]); }} selectedNumbers={editable.map(row => ({ ...row, id: row.rowKey }))} />
    <Dialog open={!!billingSaleId} onOpenChange={open => { if (!open) setBillingSaleId(null); }}><DialogContent className="max-h-[85vh] overflow-auto"><DialogHeader><DialogTitle>Postpaid billing · {billingSale?.mobile}</DialogTitle></DialogHeader>
      {billingSale ? <PostpaidBillingPanel key={billingSale.id} sale={billingSale} /> : <p>This sale is no longer available.</p>}
    </DialogContent></Dialog>
  </>;
}
