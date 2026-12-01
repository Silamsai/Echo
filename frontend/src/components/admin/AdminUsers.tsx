import { useEffect, useState } from 'react';
import { Search, Star, Ban, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../utils/axiosInstance';
import { formatRelativeTime } from '../../utils/formatTime';
import { getUserAvatar } from '../../utils/avatar';
import Avatar from '../Avatar';
import useAuthStore from '../../store/authStore';
import type { Id, User } from '../../types/models';
import { apiMessage } from '../../utils/errors';

const PAGE_SIZE = 50;

const formatDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

const AdminUsers = () => {
  const { user: me } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      axiosInstance
        .get<{ users?: User[]; total?: number }>('/admin/users', { params: { page, limit: PAGE_SIZE, search } })
        .then(({ data }) => { setUsers(data.users || []); setTotal(data.total || 0); })
        .catch(() => toast.error('Failed to load users.'));
    }, 250);
    return () => clearTimeout(t);
  }, [page, search]);

  const run = async (userId: Id, fn: () => Promise<void>) => {
    setLoadingId(userId);
    try { await fn(); } catch (err) { toast.error(apiMessage(err, 'Action failed.')); }
    setLoadingId(null);
  };

  const handleBan = (u: User) => run(u._id, async () => {
    await axiosInstance.put(`/admin/user/${u._id}/ban`);
    setUsers((list) => list.map((x) => (x._id === u._id ? { ...x, isBanned: !x.isBanned } : x)));
    toast.success(u.isBanned ? `@${u.username} unbanned.` : `@${u.username} banned.`);
  });

  const handleMakeAdmin = (u: User) => {
    if (!window.confirm(`Give @${u.username} full admin access?`)) return;
    run(u._id, async () => {
      await axiosInstance.put(`/admin/user/${u._id}/make-admin`);
      setUsers((list) => list.map((x) => (x._id === u._id ? { ...x, isAdmin: true } : x)));
      toast.success(`@${u.username} is now an admin.`);
    });
  };

  const handleDelete = (u: User) => {
    if (!window.confirm(`Delete @${u.username}? This cannot be undone.`)) return;
    run(u._id, async () => {
      await axiosInstance.delete(`/admin/user/${u._id}`);
      setUsers((list) => list.filter((x) => x._id !== u._id));
      setTotal((t) => t - 1);
      toast.success(`@${u.username} deleted.`);
    });
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between px-5 py-4 hairline-b">
        <div className="input-group h-9 w-full sm:w-80">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search by username or email"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <span className="text-[13px] text-mute">{total} users</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[12px] text-mute hairline-b">
              <th className="px-5 py-2.5 font-medium">User</th>
              <th className="px-5 py-2.5 font-medium hidden md:table-cell">Status</th>
              <th className="px-5 py-2.5 font-medium hidden md:table-cell">Sign-in</th>
              <th className="px-5 py-2.5 font-medium hidden lg:table-cell">Joined</th>
              <th className="px-5 py-2.5 font-medium hidden lg:table-cell">Last seen</th>
              <th className="px-5 py-2.5 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-primary)]">
            {users.map((u) => {
              const isMe = u._id === me?._id;
              const busy = loadingId === u._id;
              return (
                <tr key={u._id} className="hover:bg-[var(--bg-hover)]">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={getUserAvatar(u)} name={u.nickname || u.username} sizeClass="w-8 h-8" />
                      <div className="min-w-0">
                        <p className="font-medium text-pri truncate">
                          {u.nickname || u.username}
                          {isMe && <span className="text-mute font-normal"> (you)</span>}
                        </p>
                        <p className="text-[12px] text-mute truncate">@{u.username} · {u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 hidden md:table-cell">
                    <div className="flex flex-wrap gap-1.5">
                      {u.isAdmin && <span className="badge badge-warning">Admin</span>}
                      {u.isBanned && <span className="badge badge-danger">Banned</span>}
                      {u.isOnline && <span className="badge badge-success">Online</span>}
                      {!u.isAdmin && !u.isBanned && !u.isOnline && <span className="text-[12px] text-mute">Active</span>}
                    </div>
                  </td>
                  <td className="px-5 py-3 hidden md:table-cell text-sec">
                    {u.provider === 'google' ? 'Google' : 'Email'}
                  </td>
                  <td className="px-5 py-3 hidden lg:table-cell">
                    <p className="text-sec">{formatDate(u.createdAt)}</p>
                    <p className="text-[12px] text-mute">{formatRelativeTime(u.createdAt)}</p>
                  </td>
                  <td className="px-5 py-3 hidden lg:table-cell">
                    {u.isOnline
                      ? <span style={{ color: 'var(--success-text)' }}>Online now</span>
                      : <span className="text-sec">{u.lastSeen ? formatRelativeTime(u.lastSeen) : 'Never'}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-0.5">
                      {!u.isAdmin && (
                        <button onClick={() => handleMakeAdmin(u)} disabled={busy} title="Make admin" aria-label="Make admin" className="icon-btn icon-btn-sm">
                          <Star size={15} />
                        </button>
                      )}
                      <button
                        onClick={() => handleBan(u)}
                        disabled={busy || u.isAdmin}
                        title={u.isBanned ? 'Unban' : 'Ban'}
                        aria-label={u.isBanned ? 'Unban' : 'Ban'}
                        className={`icon-btn icon-btn-sm ${u.isBanned ? 'is-active' : ''}`}
                      >
                        <Ban size={15} />
                      </button>
                      <button
                        onClick={() => handleDelete(u)}
                        disabled={busy || u.isAdmin}
                        title="Delete"
                        aria-label="Delete"
                        className="icon-btn icon-btn-sm hover:!text-[var(--danger-text)] hover:!bg-[var(--danger-soft)]"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-[13px] text-mute">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between px-5 py-3 hairline-t">
        <span className="text-[12.5px] text-mute">Page {page} of {pages}</span>
        <div className="flex gap-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn btn-secondary btn-sm">
            <ChevronLeft size={14} /> Prev
          </button>
          <button onClick={() => setPage((p) => p + 1)} disabled={page >= pages} className="btn btn-secondary btn-sm">
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
