import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Pencil, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate } from '../utils/formatters.js';
import GlassEdge from '../components/common/GlassEdge.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';

const INPUT_CLS =
  'mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100';

export default function StaffPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('CASHIER');

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data.users || [],
  });

  const closeModal = () => {
    setModalOpen(false);
    setEditingUser(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('CASHIER');
  };

  const openCreate = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('CASHIER');
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setName(u.name || '');
    setEmail(u.email || '');
    setPassword('');
    setRole(u.role || 'CASHIER');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingUser) {
        return (await api.put(`/users/${editingUser._id}`, payload)).data.user;
      }
      return (await api.post('/users', payload)).data.user;
    },
    onSuccess: () => {
      toast.success(editingUser ? 'Staff member updated' : 'Staff member created');
      closeModal();
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save staff'),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }) =>
      (await api.patch(`/users/${id}/status`, { isActive })).data.user,
    onSuccess: (updated) => {
      toast.success(`${updated.name} ${updated.isActive ? 'activated' : 'deactivated'}`);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Status update failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => api.delete(`/users/${id}`),
    onSuccess: () => {
      toast.success('Staff member deleted');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Staff & Role Access
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Create, edit, activate/deactivate, or remove Cashier and Owner accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Add Staff Account
        </button>
      </div>

      <div className="glass-card relative isolate overflow-hidden rounded-2xl p-4">
        <GlassEdge />
        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">Name</th>
                <th className="py-2.5 pr-3">Email</th>
                <th className="py-2.5 pr-3">Role</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">Created</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Loading staff directory...
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u._id === currentUser?._id;
                  return (
                    <tr key={u._id} className="hover:bg-slate-100/70 dark:hover:bg-slate-900/50">
                      <td className="py-3 pr-3 font-medium text-slate-900 dark:text-slate-100">
                        {u.name}
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {u.email}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge tone={u.role === 'OWNER' ? 'success' : 'info'}>
                          {u.role}
                        </StatusBadge>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge tone={u.isActive ? 'success' : 'danger'}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </StatusBadge>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf || toggleStatusMutation.isPending}
                            onClick={() =>
                              toggleStatusMutation.mutate({ id: u._id, isActive: !u.isActive })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                              u.isActive
                                ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200 hover:bg-rose-500/20'
                                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/20'
                            }`}
                          >
                            {isSelf ? 'Current User' : u.isActive ? 'Deactivate' : 'Activate'}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            title="Edit Staff"
                            aria-label={`Edit ${u.name}`}
                            className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isSelf || deleteMutation.isPending}
                            onClick={() => {
                              if (window.confirm(`Delete staff account for ${u.name} (${u.email})?`)) {
                                deleteMutation.mutate(u._id);
                              }
                            }}
                            title="Delete Staff"
                            aria-label={`Delete ${u.name}`}
                            className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="glass-modal relative isolate w-full max-w-md overflow-hidden rounded-3xl p-6">
            <GlassEdge />
            <div className="relative flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                {editingUser ? `Edit ${editingUser.name}` : 'Create Staff Account'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close staff modal"
                className="rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const payload = { name: name.trim(), email: email.trim(), role };
                if (password) payload.password = password;
                saveMutation.mutate(payload);
              }}
              className="relative mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400">Full Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400">Email *</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400">
                  {editingUser ? 'New Password (optional, min 6 chars)' : 'Password (min 6 chars) *'}
                </label>
                <input
                  required={!editingUser}
                  minLength={6}
                  type="password"
                  value={password}
                  placeholder={editingUser ? 'Leave blank to keep current password' : ''}
                  onChange={(e) => setPassword(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400">Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value)} className={INPUT_CLS}>
                  <option value="CASHIER">CASHIER (POS, Inventory lookup, Own Shift)</option>
                  <option value="OWNER">OWNER (Full Store & Analytics Access)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingUser
                    ? 'Save Changes'
                    : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
