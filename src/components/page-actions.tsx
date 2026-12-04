import type { ReactNode } from 'react';

export function PageActions({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex min-w-0 flex-wrap items-center gap-2 [&>*]:max-w-full">
      {children}
    </div>
  );
}
