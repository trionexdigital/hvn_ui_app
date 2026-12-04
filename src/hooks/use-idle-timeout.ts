'use client';

import { useEffect } from 'react';
import { useNavigation } from '@/context/navigation-context';
import { useAuth } from '@/context/auth-context';
import { useToast } from './use-toast';

const LAST_ACTIVITY_KEY = 'lastActivityTime';

export function useIdleTimeout(timeout: number) {
    const { user, signOut, noteActivity } = useAuth();
    const { navigate } = useNavigation();
    const { toast } = useToast();

    useEffect(() => {
        if (!user) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let sentAt = 0;
        let ending = false;
        const expire = async () => {
            if (ending) return;
            ending = true;
            try {
                await signOut();
                localStorage.removeItem(LAST_ACTIVITY_KEY);
                toast({ title: 'Session Expired', description: 'You have been logged out due to inactivity.' });
                navigate('/login', { replace: true });
            } catch {
                ending = false;
            }
        };
        const check = () => {
            clearTimeout(timer);
            const last = Number(localStorage.getItem(LAST_ACTIVITY_KEY) ?? Date.now());
            const remaining = last + timeout - Date.now();
            if (remaining <= 0) void expire();
            else timer = setTimeout(check, remaining);
        };
        const activity = () => {
            if (ending) return;
            const now = Date.now();
            localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
            if (now - sentAt >= 15000) {
                sentAt = now;
                void noteActivity().catch(() => undefined);
            }
            check();
        };
        const events = ['mousemove', 'keydown', 'click', 'touchstart'];
        events.forEach(name => window.addEventListener(name, activity, { passive: true }));
        document.addEventListener('visibilitychange', check);
        if (!localStorage.getItem(LAST_ACTIVITY_KEY)) localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        check();
        return () => {
            clearTimeout(timer);
            events.forEach(name => window.removeEventListener(name, activity));
            document.removeEventListener('visibilitychange', check);
        };
    }, [user?.uid, timeout, navigate, noteActivity, signOut, toast]);
}
