import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, ArrowLeft } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button } from '../../components/common/UI';
import { api, extractApiError } from '../../services/api';

const schema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

type FormData = z.infer<typeof schema>;

export const ForgotPasswordPage: React.FC = () => {
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setError('');
    setMessage('');
    setDevToken('');
    try {
      const res = await api.post<{
        message: string;
        devResetToken?: string;
      }>('/auth/forgot-password', data);
      setMessage(res.data.message);
      if (res.data.devResetToken) {
        setDevToken(res.data.devResetToken);
      }
    } catch (err) {
      setError(extractApiError(err).message);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email to receive reset instructions."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs text-danger">
            {error}
          </div>
        )}
        {message && (
          <div className="p-3.5 rounded-xl bg-soft border border-border text-xs text-text space-y-2">
            <p>{message}</p>
            {devToken && (
              <div className="pt-2 border-t border-border">
                <p className="font-semibold text-primary">Development reset token:</p>
                <code className="block mt-1 p-2 bg-card rounded-lg border border-border break-all text-xs">
                  {devToken}
                </code>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="inline-block mt-2 font-semibold text-primary hover:underline"
                >
                  Continue to Reset Password →
                </Link>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">Email address</label>
          <input
            type="email"
            placeholder="you@university.edu"
            {...register('email')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          {errors.email && (
            <p className="text-xs text-danger mt-1">{errors.email.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting} icon={Mail}>
          Request Password Reset
        </Button>

        <div className="text-center pt-2">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
};
