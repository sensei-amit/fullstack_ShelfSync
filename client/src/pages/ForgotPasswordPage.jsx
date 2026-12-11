import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, ArrowLeft, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import GlassEdge from '../components/common/GlassEdge.jsx';
import ThemeToggle from '../components/common/ThemeToggle.jsx';
import OtpCodeStep from '../components/auth/OtpCodeStep.jsx';

export default function ForgotPasswordPage() {
  const { resendOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('email'); // 'email' | 'otp' | 'reset'
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: normalizedEmail });
      setEmail(normalizedEmail);
      toast.success(data.message || 'Reset code sent if account exists');
      setStep('otp');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to request reset code');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyResetOtp = async (otp) => {
    const { data } = await api.post('/auth/verify-reset-otp', { email, otp });
    setResetToken(data.resetToken);
    toast.success('Code verified. Set your new password.');
    setStep('reset');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/reset-password', {
        email,
        resetToken,
        newPassword,
      });
      toast.success(data.message || 'Password reset successful');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password reset failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="shelfsync-backdrop flex min-h-screen items-center justify-center p-4">
      <div className="glass-card relative isolate w-full max-w-md overflow-hidden rounded-3xl p-7">
        <GlassEdge diagonal />
        <span aria-hidden="true" className="glass-grain pointer-events-none absolute inset-0 opacity-10" />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 font-mono text-base font-bold text-slate-950">
                SS
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                  Reset Password
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {step === 'email' && 'Step 1 of 3 · Enter account email'}
                  {step === 'otp' && 'Step 2 of 3 · Verify 6-digit email code'}
                  {step === 'reset' && 'Step 3 of 3 · Choose a new password'}
                </p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          {step === 'email' && (
            <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@store.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                {submitting ? 'Sending Code...' : 'Send 6-Digit OTP'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}

          {step === 'otp' && (
            <OtpCodeStep
              email={email}
              title="Check your inbox"
              subtitle="Enter the 6-digit password reset code sent to"
              submitLabel="Verify Reset Code"
              onVerify={handleVerifyResetOtp}
              onResend={() => resendOtp(email, 'PASSWORD_RESET')}
              onBack={() => setStep('email')}
            />
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  New Password (min 6 characters)
                </label>
                <div className="relative mt-1">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="new-password"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Confirm New Password
                </label>
                <div className="relative mt-1">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="confirm-password"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
