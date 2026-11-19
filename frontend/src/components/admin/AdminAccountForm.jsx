import { useState } from 'react';
import { Eye, EyeOff, KeyRound, User } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../utils/axiosInstance';
import useAuthStore from '../../store/authStore';

const Field = ({ label, icon: Icon, hint, children }) => (
  <label className="block">
    <span className="block text-xs font-medium text-slate-400 mb-1.5">{label}</span>
    <div className="flex items-center bg-[#14141c] border border-white/5 rounded-xl px-3 focus-within:border-[#7b6ef6]/40 transition-all">
      <Icon size={15} className="text-slate-500 mr-2.5 flex-shrink-0" />
      {children}
    </div>
    {hint && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
  </label>
);

const inputClass = 'flex-1 bg-transparent border-none outline-none py-2.5 text-sm text-white placeholder-slate-600';

const AdminAccountForm = () => {
  const { user, updateUser } = useAuthStore();
  const [username, setUsername] = useState(user?.username || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);

  const usernameChanged = username.trim().toLowerCase() !== (user?.username || '');
  const canSave = (usernameChanged || newPassword) && currentPassword && !saving;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword && newPassword.length < 6) return toast.error('New password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return toast.error('New passwords do not match.');

    setSaving(true);
    try {
      const body = { currentPassword };
      if (usernameChanged) body.username = username.trim();
      if (newPassword) body.newPassword = newPassword;
      const { data } = await axiosInstance.put('/admin/account', body);
      updateUser({ username: data.user.username });
      setUsername(data.user.username);
      setNewPassword('');
      setConfirmPassword('');
      setCurrentPassword('');
      toast.success(
        usernameChanged && newPassword ? 'Username and password updated.'
          : usernameChanged ? 'Username updated.' : 'Password updated.'
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update account.');
    } finally {
      setSaving(false);
    }
  };

  const type = showPw ? 'text' : 'password';
  const eye = (
    <button type="button" onClick={() => setShowPw((s) => !s)} className="text-slate-500 hover:text-white cursor-pointer" title={showPw ? 'Hide passwords' : 'Show passwords'}>
      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
    </button>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Username" icon={User} hint="Used to sign in. 3–30 characters: letters, numbers, . _ -">
          <input className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </Field>
        <div className="hidden md:block" />
        <Field label="New password" icon={KeyRound} hint="Leave empty to keep your current password.">
          <input className={inputClass} type={type} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" />
          {eye}
        </Field>
        <Field label="Confirm new password" icon={KeyRound}>
          <input className={inputClass} type={type} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
        </Field>
      </div>

      <div className="pt-4 border-t border-white/5 flex flex-col md:flex-row md:items-end gap-4">
        <div className="md:w-1/2">
          <Field label="Current password" icon={KeyRound} hint="Required to save any change.">
            <input className={inputClass} type={type} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
          </Field>
        </div>
        <button
          type="submit"
          disabled={!canSave}
          className="md:mb-5 px-5 py-2.5 rounded-xl bg-[#7b6ef6] hover:bg-[#6057e8] text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
};

export default AdminAccountForm;
