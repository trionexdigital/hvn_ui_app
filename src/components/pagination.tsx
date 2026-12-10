import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  itemsPerPage: number;
  totalItems: number;
};

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  itemsPerPage,
  totalItems
}: PaginationProps) {
  const empty = totalItems === 0;
  const page = Math.min(Math.max(currentPage, 1), Math.max(totalPages, 1));
  const startItem = (page - 1) * itemsPerPage + 1;
  const endItem = Math.min(page * itemsPerPage, totalItems);

  useEffect(() => {
    if (page !== currentPage) onPageChange(page);
  }, [page, currentPage, onPageChange]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
      <div className="text-xs text-muted-foreground">
        {empty ? 'Showing 0 entries' : `Showing ${startItem} to ${endItem} of ${totalItems} entries`}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={empty || page <= 1}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous</span>
        </Button>
        {!empty && <span className="text-xs font-medium tabular-nums">Page {page} of {totalPages}</span>}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={empty || page >= totalPages}
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
