import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button } from '../../components/common/UI';
import { api, extractApiError } from '../../services/api';
import { useToast } from '../../components/common/Toast';

const schema = z
  .object({
    token: z.string().min(10, 'Please enter a valid reset token.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type FormData = z.infer<typeof schema>;

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      token: searchParams.get('token') || '',
    },
  });

  const onSubmit = async (data: FormData) => {
    setError('');
    try {
      await api.post('/auth/reset-password', {
        token: data.token,
        password: data.password,
      });
      showToast('Password updated successfully. Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setError(extractApiError(err).message);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Enter your reset token and choose a strong password."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs text-danger">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">Reset token</label>
          <input
            type="text"
            placeholder="Paste reset token"
            {...register('token')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          {errors.token && <p className="text-xs text-danger mt-1">{errors.token.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">New password</label>
          <input
            type="password"
            placeholder="Min 8 chars, uppercase & number"
            {...register('password')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          {errors.password && (
            <p className="text-xs text-danger mt-1">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">
            Confirm new password
          </label>
          <input
            type="password"
            placeholder="Re-enter password"
            {...register('confirmPassword')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          {errors.confirmPassword && (
            <p className="text-xs text-danger mt-1">{errors.confirmPassword.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting} icon={KeyRound}>
          Update Password
        </Button>

        <div className="text-center pt-2">
          <Link to="/login" className="text-sm font-medium text-primary hover:underline">
            Back to sign in
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
};
