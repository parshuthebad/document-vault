import { useState } from 'react';
import { useAuth } from '../AuthContext';
import { api } from '../api';
import { useToast } from '../components/Toast';

export default function Profile() {
  const { user } = useAuth();
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const changePassword = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.changePassword(currentPassword, password);
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      toast.success('Password changed successfully');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-2xl space-y-6">
      <div>
        <p className="text-2xl mb-1" aria-hidden="true">👤</p>
        <h1 className="text-xl font-semibold text-slate-900">Profile & security</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your account details and password.</p>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h2 className="font-medium text-slate-800 mb-3">Account</h2>
        <p className="text-xs uppercase tracking-wide text-slate-400">Email address</p>
        <p className="text-slate-700 mt-1">{user?.email}</p>
        <p className="text-xs text-slate-500 mt-2">Your email is used to sign in and receive password recovery links.</p>
      </div>
      <form onSubmit={changePassword} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
        <div>
          <h2 className="font-medium text-slate-800">Change password</h2>
          <p className="text-xs text-slate-500 mt-1">Use at least 8 characters. Your current password is required.</p>
        </div>
        <label className="block text-sm font-medium text-slate-700">Current password
          <input type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </label>
        <label className="block text-sm font-medium text-slate-700">New password
          <input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Confirm new password
          <input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </label>
        <button disabled={loading} className="bg-brand-600 hover:bg-brand-700 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">{loading ? 'Updating…' : 'Update password'}</button>
      </form>
    </section>
  );
}
