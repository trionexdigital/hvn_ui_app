
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, RadioTower } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { Spinner } from '@/components/ui/spinner';
import { Separator } from '../../components/ui/separator';
import TrionexLogo from '@/components/icons/trionex-logo';


const formSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

export default function LoginPage() {
  const { user, signIn, loading: authLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // If the user is already authenticated, the main layout will handle redirection.
  // We can show a spinner here while that happens.
  if (authLoading || user) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-3 py-5">
        <Spinner className="h-10 w-10" />
      </div>
    );
  }

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    setLoading(true);
    setError(null);
    signIn(values.email, values.password)
      .catch((error: Error) => setError(error.message || 'An unexpected error occurred.'))
      .finally(() => setLoading(false));
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-3 py-5">
      <Card className="w-full max-w-sm shadow-md">
        <CardHeader className="items-center px-5 pt-5">
          <img
            src="/assets/icons/icon.png"
            alt="Hashmi VIP Numbers"
            className="size-10 object-contain"
          />
        </CardHeader>
        <CardContent className="px-5">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Login Failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="admin@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="h-10 w-full" disabled={loading}>
                {loading ? 'Signing In...' : 'Sign In'}
              </Button>
            </form>
          </Form>
        </CardContent>
        <CardFooter className="flex flex-col items-center gap-2 px-5 text-center text-xs">
          <p className="text-muted-foreground">
            Only admins can create new users.
          </p>
          <Separator className="bg-border" />
          <div className="text-xs text-muted-foreground">
            <div className="flex flex-col items-center">
              <div className="w-full text-center">
                <span>Developed by</span>
              </div>

              <a
                href="https://trionexdigital.netlify.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 flex justify-center font-semibold text-sidebar-foreground/90 hover:text-sidebar-foreground transition-colors"
              >
                <TrionexLogo className="h-5" />
              </a>
            </div>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
