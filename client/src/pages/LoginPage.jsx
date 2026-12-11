import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import GlassEdge from '../components/common/GlassEdge.jsx';
import ThemeToggle from '../components/common/ThemeToggle.jsx';

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const { login, loginWithGoogle, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'OWNER' ? '/dashboard' : '/pos', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedInUser = await login(email, password);
      toast.success(
        `Welcome back, ${loggedInUser.username ? `@${loggedInUser.username}` : loggedInUser.name}`
      );
      navigate(loggedInUser.role === 'OWNER' ? '/dashboard' : '/pos', { replace: true });
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EMAIL_NOT_VERIFIED') {
        toast('Please verify your email with the 6-digit OTP.');
        navigate('/register', {
          state: { verifyEmail: email.trim().toLowerCase() },
        });
        return;
      }
      toast.error(err.response?.data?.message || 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const loggedInUser = await loginWithGoogle();
      if (!loggedInUser.needsUsernameSetup) {
        toast.success(
          `Welcome back, ${loggedInUser.username ? `@${loggedInUser.username}` : loggedInUser.name}`
        );
      }
      navigate(loggedInUser.role === 'OWNER' ? '/dashboard' : '/pos', { replace: true });
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      toast.error(err.response?.data?.message || err.message || 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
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
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">ShelfSync</h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  POS, FEFO Inventory & Analytics
                </p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                htmlFor="login-email"
              >
                Email Address
              </label>
              <div className="relative mt-1">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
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
              <div className="flex items-center justify-between">
                <label
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  htmlFor="login-password"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign In to Terminal'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              or
            </span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={submitting || googleLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:border-emerald-500/50 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-40 cursor-pointer"
          >
            <GoogleIcon />
            {googleLoading ? 'Connecting Google...' : 'Continue with Google'}
          </button>

          <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-4 text-center">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Need a new Admin or Cashier account?
            </p>
            <Link
              to="/register"
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-300"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
