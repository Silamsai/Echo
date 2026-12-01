import { useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import type { User } from '../types/models';
import { Camera, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../utils/axiosInstance';
import useAuthStore from '../store/authStore';
import { getUserAvatar } from '../utils/avatar';
import Avatar from '../components/Avatar';
import PageHeader from '../components/ui/PageHeader';
import { apiMessage } from '../utils/errors';

const Profile = () => {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: user?.username || '', bio: user?.bio || '', nickname: user?.nickname || '' });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || '');
  const [isLoading, setIsLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getAvatar = () => avatarPreview || getUserAvatar(user);

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5MB.');
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const isDirty =
    !!avatarFile ||
    form.username !== (user?.username || '') ||
    form.bio !== (user?.bio || '') ||
    form.nickname !== (user?.nickname || '');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const formData = new FormData();
      if (form.username !== user?.username) formData.append('username', form.username);
      if (form.bio !== user?.bio) formData.append('bio', form.bio);
      if (form.nickname !== user?.nickname) formData.append('nickname', form.nickname);
      if (avatarFile) formData.append('avatar', avatarFile);

      const { data } = await axiosInstance.put<User>('/user/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(data);
      setAvatarFile(null);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(apiMessage(err, 'Update failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PageHeader title="Profile" description="How other people see you on Echo." />

      <div className="flex-1 overflow-y-auto">
        <form onSubmit={handleSave} className="max-w-2xl mx-auto px-4 md:px-8 py-6 space-y-6">
          {/* Photo */}
          <section className="card">
            <div className="card-body flex flex-col sm:flex-row items-center gap-5">
              <button
                type="button"
                id="change-avatar-btn"
                onClick={() => fileRef.current?.click()}
                className="relative group w-20 h-20 rounded-full overflow-hidden flex-shrink-0 cursor-pointer"
                aria-label="Change photo"
              >
                <Avatar src={getAvatar()} name={user?.nickname || user?.username} sizeClass="w-full h-full" />
                <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera size={20} className="text-white" />
                </span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />

              <div className="flex-1 text-center sm:text-left min-w-0">
                <p className="text-[16px] font-semibold text-pri truncate">{user?.nickname || user?.username}</p>
                <p className="text-[13px] text-mute truncate">{user?.email}</p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-2">
                  <span className="badge">{user?.provider === 'google' ? 'Google account' : 'Email account'}</span>
                  {user?.isAdmin && <span className="badge badge-warning">Admin</span>}
                </div>
              </div>

              <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary btn-sm">
                {avatarFile ? 'Choose another' : 'Change photo'}
              </button>
            </div>
          </section>

          {/* Details */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Personal details</h2>
            </div>
            <div className="card-body space-y-5">
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="label" htmlFor="profile-username">Username</label>
                  <input
                    id="profile-username"
                    type="text"
                    className="input"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="yourname"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="profile-nickname">Display name</label>
                  <input
                    id="profile-nickname"
                    type="text"
                    className="input"
                    value={form.nickname || ''}
                    onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                    placeholder="How your name appears"
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="profile-email">Email</label>
                <input id="profile-email" type="email" className="input" value={user?.email || ''} disabled />
                <p className="hint">Your email can't be changed.</p>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="label" htmlFor="profile-bio">Bio</label>
                  <span className="text-[12px] text-mute tabular-nums">{form.bio.length}/160</span>
                </div>
                <textarea
                  id="profile-bio"
                  className="input"
                  rows={3}
                  placeholder="Tell people a little about yourself"
                  maxLength={160}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </div>
            </div>
            <div className="px-5 py-4 hairline-t flex items-center justify-end gap-2">
              {avatarFile && <span className="text-[12.5px] text-mute mr-auto">New photo selected</span>}
              <button id="profile-save-btn" type="submit" disabled={isLoading || !isDirty} className="btn btn-primary">
                {isLoading ? <><span className="spinner" /> Saving…</> : 'Save changes'}
              </button>
            </div>
          </section>

          {/* Session */}
          <section className="card">
            <div className="row">
              <div>
                <p className="row-title">Log out</p>
                <p className="row-desc">Sign out of Echo on this device.</p>
              </div>
              <button id="profile-logout-btn" type="button" onClick={handleLogout} className="btn btn-danger btn-sm">
                <LogOut size={14} /> Log out
              </button>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
};

export default Profile;
