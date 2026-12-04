import type { NumberRecord, PreBookingRecord, SaleRecord } from './data';
import { billingProgress } from './postpaid-billing';

export type PostpaidRow = NumberRecord & {
  source: 'numbers' | 'prebookings' | 'sales'; sourceId: string; rowKey: string; sale?: SaleRecord;
};
export function postpaidRows(numbers: NumberRecord[], bookings: PreBookingRecord[], sales: SaleRecord[]): PostpaidRow[] {
  return [
    ...numbers.filter(number => number.numberType === 'Postpaid').map(number => ({ ...number, source: 'numbers' as const, sourceId: number.id, rowKey: `numbers:${number.id}` })),
    ...bookings.filter(booking => booking.originalNumberData?.numberType === 'Postpaid').map(booking => ({ ...booking.originalNumberData, id: booking.id, source: 'prebookings' as const, sourceId: booking.id, rowKey: `prebookings:${booking.id}` })),
    ...sales.filter(sale => sale.postpaidBilling && !billingProgress(sale.postpaidBilling).completed).map(sale => ({ ...sale.originalNumberData, id: sale.id, source: 'sales' as const, sourceId: sale.id, rowKey: `sales:${sale.id}`, sale }))
  ];
}
