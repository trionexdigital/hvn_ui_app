'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, request } from '@/lib/api';
import type { User } from '@/lib/data';
import { useToast } from '@/hooks/use-toast';

type AuthContextType = {
    user: User | null;
    role: User['role'] | null;
    profile: User | null;
    loading: boolean;
    signIn: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
    noteActivity: () => Promise<void>;
};
const AuthContext = createContext<AuthContextType | undefined>(undefined);
const sessionChangeKey = 'hvn-session-change';

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const { toast } = useToast();

    useEffect(() => {
        let current = true;
        const load = async () => {
            try {
                const session = await request<{ user: User }>('/api/auth/session');
                if (current) setUser(existing => existing && JSON.stringify(existing) === JSON.stringify(session.user) ? existing : session.user);
            } catch (error) {
                if (current && error instanceof ApiError && error.status === 401) setUser(null);
            } finally {
                if (current) setLoading(false);
            }
        };
        const expired = () => { if (current) setUser(null); };
        const sync = (event: StorageEvent) => { if (event.key === sessionChangeKey) void load(); };
        const refreshProfile = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 30000);
        void load();
        window.addEventListener('hvn:session-expired', expired);
        window.addEventListener('storage', sync);
        return () => {
            current = false;
            clearInterval(refreshProfile);
            window.removeEventListener('hvn:session-expired', expired);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const signIn = useCallback(async (email: string, password: string) => {
        const result = await request<{ user: User }>('/api/auth/login', { email, password });
        setUser(result.user);
        localStorage.setItem('lastActivityTime', String(Date.now()));
        localStorage.setItem(sessionChangeKey, String(Date.now()));
        toast({ title: 'Logged In Successfully', description: `Welcome back, ${result.user.displayName || result.user.email}!` });
    }, [toast]);

    const signOut = useCallback(async () => {
        await request('/api/auth/logout', {});
        setUser(null);
        localStorage.setItem(sessionChangeKey, String(Date.now()));
    }, []);

    const noteActivity = useCallback(() => request<void>('/api/auth/activity', {}), []);
    return <AuthContext.Provider value={{ user, role: user?.role ?? null, profile: user, loading, signIn, signOut, noteActivity }}>
        {children}
    </AuthContext.Provider>;
}

export const useAuth = () => {
    const auth = useContext(AuthContext);
    if (!auth) throw new Error('useAuth must be used within AuthProvider.');
    return auth;
};
