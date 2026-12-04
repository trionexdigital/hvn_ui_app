
'use client';

import { useTabs } from '@/context/navigation-context';
import { Button } from '../ui/button';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from '../ui/scroll-area';

export function TabBar() {
  const { tabs, activeTabId, openTab, closeTab } = useTabs();

  return (
    <div className="shrink-0 border-b bg-card px-2 sm:px-3">
        <ScrollArea className="w-full whitespace-nowrap">
            <div className="flex w-max gap-1 py-1">
                {tabs.map(tab => (
                <Button
                    key={tab.id}
                    variant="ghost"
                    size="sm"
                    className={cn(
                    'group relative h-8 justify-start gap-1.5 px-2.5 text-xs',
                    activeTabId === tab.id
                        ? 'bg-accent font-semibold text-accent-foreground'
                        : 'text-muted-foreground'
                    )}
                    onClick={() => openTab(tab.href)}
                >
                    {tab.label}
                    <div
                        role="button"
                        aria-label={`Close tab ${tab.label}`}
                        className={cn(
                            "ml-0.5 flex size-5 items-center justify-center rounded hover:bg-destructive/15 hover:text-destructive",
                            tabs.length === 1 && "invisible" // Hide close button if it's the last tab
                        )}
                        onClick={(e) => {
                            e.stopPropagation();
                            closeTab(tab.id);
                        }}
                    >
                        <X className="h-3 w-3" />
                    </div>
                </Button>
                ))}
            </div>
             <ScrollBar orientation="horizontal" />
        </ScrollArea>
    </div>
  );
}
