import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { User, AtSign, Mail, Lock, ShieldCheck, ArrowLeft, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import GlassEdge from '../components/common/GlassEdge.jsx';
import ThemeToggle from '../components/common/ThemeToggle.jsx';
import OtpCodeStep from '../components/auth/OtpCodeStep.jsx';

export default function RegisterPage() {
  const { register, verifyEmailOtp, resendOtp, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialVerifyEmail = location.state?.verifyEmail || '';

  const [step, setStep] = useState(initialVerifyEmail ? 'verify' : 'form');
  const [role, setRole] = useState('CASHIER');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState(initialVerifyEmail);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'OWNER' ? '/dashboard' : '/pos', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedUsername = username.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_]{3,25}$/.test(cleanedUsername)) {
      toast.error('Username must be 3-25 letters, numbers, or underscores');
      return;
    }

    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await register({
        name: name.trim(),
        username: cleanedUsername,
        email: normalizedEmail,
        password,
        role,
      });
      setEmail(res.email || normalizedEmail);
      toast.success('Verification code sent to your email');
      setStep('verify');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Account creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (otp) => {
    const verifiedUser = await verifyEmailOtp(email, otp);
    toast.success(`Welcome, @${verifiedUser.username || verifiedUser.name}`);
    navigate(verifiedUser.role === 'OWNER' ? '/dashboard' : '/pos', { replace: true });
  };

  const isAdmin = role === 'OWNER';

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
                  {step === 'verify' ? 'Verify Your Email' : 'Create Account'}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {step === 'verify'
                    ? 'Enter the 6-digit OTP to activate your account'
                    : 'Direct Admin & Cashier Onboarding'}
                </p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          {step === 'verify' ? (
            <OtpCodeStep
              email={email}
              title="Email Verification Required"
              subtitle="Enter the 6-digit code sent to"
              submitLabel="Verify & Activate Account"
              initialCooldown={initialVerifyEmail ? 0 : 60}
              onVerify={handleVerifyOtp}
              onResend={() => resendOtp(email, 'EMAIL_VERIFICATION')}
              onBack={() => setStep('form')}
            />
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Account Role
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('CASHIER')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      role === 'CASHIER'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    Cashier
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('OWNER')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      role === 'OWNER'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Admin (Owner)
                  </button>
                </div>
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  htmlFor="reg-name"
                >
                  Full Name
                </label>
                <div className="relative mt-1">
                  <User
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  htmlFor="reg-username"
                >
                  Username
                </label>
                <div className="relative mt-1">
                  <AtSign
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={25}
                    value={username}
                    onChange={(e) =>
                      setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())
                    }
                    placeholder={isAdmin ? 'admin_handle' : 'cashier_handle'}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  htmlFor="reg-email"
                >
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@store.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  htmlFor="reg-password"
                >
                  Password (min 6 characters)
                </label>
                <div className="relative mt-1">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {submitting
                  ? 'Creating Account...'
                  : `Create ${isAdmin ? 'Admin' : 'Cashier'} Account`}
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4 text-center">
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
