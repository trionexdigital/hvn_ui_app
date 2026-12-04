import { request } from './api';
import type { RecordsClient } from './hvn-records';

export type SaleDetails = { salePrice: number; soldTo: string; saleDate: Date; remark?: string; saleReason?: string };

export async function sellInventoryRecords(_client: RecordsClient, _uid: string, source: 'numbers' | 'prebookings',
    ids: string[], details: SaleDetails, _firstSrNo: number) {
    const result = await request<{ saved: number }>('/api/hvn/sell', { source, ids, ...details, saleDate: details.saleDate.toISOString() });
    return result.saved;
}
