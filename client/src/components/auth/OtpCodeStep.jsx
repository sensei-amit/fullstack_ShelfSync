import { useState, useEffect } from 'react';
import { ShieldCheck, RefreshCw, ArrowLeft } from 'lucide-react';

export default function OtpCodeStep({
  email,
  title,
  subtitle,
  submitLabel = 'Verify Code',
  onVerify,
  onResend,
  onBack,
  initialCooldown = 60,
}) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit numeric code sent to your email.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onVerify(otp);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      await onResend();
      setCooldown(60);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to resend code');
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs text-slate-700 dark:text-slate-300">
        <p className="font-semibold text-slate-900 dark:text-slate-100">{title}</p>
        <p className="mt-1">
          {subtitle} <span className="font-mono font-semibold">{email}</span>
        </p>
      </div>

      <div>
        <label
          htmlFor="otp-code-input"
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          6-Digit Verification Code
        </label>
        <input
          id="otp-code-input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={otp}
          onChange={(e) => {
            setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
            if (error) setError('');
          }}
          placeholder="000000"
          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-3 px-4 text-center font-mono text-xl font-bold tracking-[0.45em] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
        {error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting || otp.length !== 6}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
      >
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        {submitting ? 'Verifying...' : submitLabel}
      </button>

      <div className="flex items-center justify-between pt-1 text-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </button>

        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 disabled:text-slate-400 dark:disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
          {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending...' : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}
