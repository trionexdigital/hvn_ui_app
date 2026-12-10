'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CreateUserDialog } from '@/components/create-user-dialog';
import { useAuth } from '@/context/auth-context';
import { useTabs } from '@/context/navigation-context';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function SignupPage() {
    const { role: adminRole } = useAuth();
    const { activeTabId, closeTab, navigate, tabs } = useTabs();
    const pathname = usePathname();

    // Only admins can access this page
    if (adminRole !== 'admin') {
        return (
            <div className="max-w-2xl">
                <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Access Denied</AlertTitle>
                    <AlertDescription>You do not have permission to create new users.</AlertDescription>
                </Alert>
                <Button variant="link" asChild className="mt-4" onClick={() => navigate('/dashboard')}>
                    <Link href="/dashboard">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to Dashboard
                    </Link>
                </Button>
            </div>
        );
    }

    const handleOpenChange = (open: boolean) => {
        if (open) return;
        if (tabs.length > 1) {
            closeTab('/signup');
        } else {
            navigate('/users', { replace: true });
        }
    };

    return (
        <CreateUserDialog
            open={pathname === '/signup' && activeTabId === '/signup'}
            onOpenChange={handleOpenChange}
        />
    );
}
