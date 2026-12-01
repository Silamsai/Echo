import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../utils/axiosInstance';
import useAuthStore from '../../store/authStore';
import { apiMessage } from '../../utils/errors';

interface FieldProps {
  label: string;
  hint?: string;
  id: string;
  children: ReactNode;
}

const Field = ({ label, hint, id, children }: FieldProps) => (
  <div>
    <label className="label" htmlFor={id}>{label}</label>
    {children}
    {hint && <p className="hint">{hint}</p>}
  </div>
);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword && newPassword.length < 6) return toast.error('New password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return toast.error('New passwords do not match.');

    setSaving(true);
    try {
      const body: { currentPassword: string; username?: string; newPassword?: string } = { currentPassword };
      if (usernameChanged) body.username = username.trim();
      if (newPassword) body.newPassword = newPassword;
      const { data } = await axiosInstance.put<{ user: { username: string } }>('/admin/account', body);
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
      toast.error(apiMessage(err, 'Failed to update account.'));
    } finally {
      setSaving(false);
    }
  };

  const type = showPw ? 'text' : 'password';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field id="admin-username" label="Username" hint="3–30 characters: letters, numbers, . _ -">
          <input id="admin-username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </Field>
        <div className="hidden md:block" />
        <Field id="admin-new-pw" label="New password" hint="Leave empty to keep your current password.">
          <div className="input-group">
            <input id="admin-new-pw" type={type} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" />
            <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide passwords' : 'Show passwords'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
        <Field id="admin-confirm-pw" label="Confirm new password">
          <input id="admin-confirm-pw" className="input" type={type} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
        </Field>
      </div>

      <div className="pt-5 hairline-t flex flex-col md:flex-row md:items-start gap-4">
        <div className="md:w-1/2">
          <Field id="admin-current-pw" label="Current password" hint="Required to save any change.">
            <input id="admin-current-pw" className="input" type={type} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
          </Field>
        </div>
        <button type="submit" disabled={!canSave} className="btn btn-primary md:mt-[26px]">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
};

export default AdminAccountForm;
