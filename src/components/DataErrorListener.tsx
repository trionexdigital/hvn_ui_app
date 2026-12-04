'use client';

import { useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import { errorEmitter } from '@/lib/data-error/error-emitter';
import type { DataPermissionError } from '@/lib/data-error/errors';

export function DataErrorListener() {
    const { toast } = useToast();
    useEffect(() => {
        const onError = (error: DataPermissionError) => {
            toast({ variant: 'destructive', title: 'Data Request Failed', description: error.message, duration: 10000 });
        };
        errorEmitter.on('permission-error', onError);
        return () => errorEmitter.off('permission-error', onError);
    }, [toast]);
    return null;
}
