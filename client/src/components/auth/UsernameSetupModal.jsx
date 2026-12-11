import { useState } from 'react';
import { AtSign, User, ArrowRight, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import GlassEdge from '../common/GlassEdge.jsx';

export default function UsernameSetupModal() {
  const { user, setupUsername, logout } = useAuth();
  const [username, setUsername] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = username.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_]{3,25}$/.test(cleaned)) {
      setError('Username must be 3-25 characters (letters, numbers, underscores).');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const updated = await setupUsername({
        username: cleaned,
        name: name.trim() || undefined,
      });
      toast.success(`Welcome, @${updated.username}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save username');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="shelfsync-backdrop flex min-h-screen items-center justify-center p-4">
      <div className="glass-modal relative isolate w-full max-w-md overflow-hidden rounded-3xl p-7">
        <GlassEdge diagonal />
        <span aria-hidden="true" className="glass-grain pointer-events-none absolute inset-0 opacity-10" />

        <div className="relative">
          <div className="flex items-center gap-3">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-11 w-11 rounded-2xl border border-emerald-500/40 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 font-mono text-base font-bold text-slate-950">
                SS
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                Choose Your Username
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Finish setting up your ShelfSync profile
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="setup-username"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Username *
              </label>
              <div className="relative mt-1">
                <AtSign
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500"
                  aria-hidden="true"
                />
                <input
                  id="setup-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={25}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase());
                    if (error) setError('');
                  }}
                  placeholder="your_handle"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                3–25 characters: letters, numbers, underscores.
              </p>
            </div>

            <div>
              <label
                htmlFor="setup-display-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Display Name
              </label>
              <div className="relative mt-1">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="setup-display-name"
                  type="text"
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-950/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
            >
              {submitting ? 'Saving Profile...' : 'Continue to ShelfSync'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4 text-center">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Use a different account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
