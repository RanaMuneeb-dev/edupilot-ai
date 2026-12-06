import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Button } from '../../components/common/UI';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';
import { useToast } from '../../components/common/Toast';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    email: z.string().trim().email('Please enter a valid email address.'),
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

type RegisterForm = z.infer<typeof registerSchema>;

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (!pw) return { label: '', score: 0, color: 'bg-track' };
  if (score <= 1) return { label: 'Weak', score: 1, color: 'bg-danger' };
  if (score === 2) return { label: 'Fair', score: 2, color: 'bg-warning' };
  if (score === 3) return { label: 'Good', score: 3, color: 'bg-primary' };
  return { label: 'Strong', score: 4, color: 'bg-success' };
}

export const RegisterPage: React.FC = () => {
  const { register: registerUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const passwordVal = watch('password', '');
  const strength = getPasswordStrength(passwordVal);

  const onSubmit = async (data: RegisterForm) => {
    setServerError('');
    try {
      await registerUser(data.fullName, data.email, data.password);
      showToast('Account created! Welcome to EduPilot AI.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractApiError(err).message);
    }
  };

  return (
    <AuthLayout
      title="Create your student account"
      subtitle="Start transforming your course PDFs, slides, and notes into an adaptive study plan."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs sm:text-sm text-danger">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">Full name</label>
          <input
            type="text"
            placeholder="Muneeb Ahmad"
            {...register('fullName')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          {errors.fullName && (
            <p className="text-xs text-danger mt-1">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">Email address</label>
          <input
            type="email"
            placeholder="student@university.edu"
            {...register('email')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          {errors.email && (
            <p className="text-xs text-danger mt-1">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars, uppercase & number"
              {...register('password')}
              className="w-full min-h-[42px] px-3.5 py-2 pr-10 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-text"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {passwordVal && (
            <div className="mt-2">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= n ? strength.color : 'bg-track'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-muted mt-1">
                Password strength: <span className="font-medium text-text">{strength.label}</span>
              </p>
            </div>
          )}
          {errors.password && (
            <p className="text-xs text-danger mt-1">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1.5">
            Confirm password
          </label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              placeholder="Re-enter your password"
              {...register('confirmPassword')}
              className="w-full min-h-[42px] px-3.5 py-2 pr-10 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-text"
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-danger mt-1">{errors.confirmPassword.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting} icon={UserPlus}>
          Create Free Account
        </Button>

        <p className="text-center text-sm text-muted pt-2">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};
