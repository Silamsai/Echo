import { useEffect, useState } from 'react';
import { Search, Star, Ban, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../utils/axiosInstance';
import { formatRelativeTime } from '../../utils/formatTime';
import { getUserAvatar } from '../../utils/avatar';
import useAuthStore from '../../store/authStore';

const PAGE_SIZE = 50;

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

const Badge = ({ children, tone }) => {
  const tones = {
    admin: 'bg-amber-500/15 text-amber-300',
    banned: 'bg-red-500/15 text-red-300',
    online: 'bg-green-500/15 text-green-300',
    google: 'bg-sky-500/15 text-sky-300',
  };
  return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${tones[tone]}`}>{children}</span>;
};

const AdminUsers = () => {
  const { user: me } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loadingId, setLoadingId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      axiosInstance
        .get('/admin/users', { params: { page, limit: PAGE_SIZE, search } })
        .then(({ data }) => { setUsers(data.users || []); setTotal(data.total || 0); })
        .catch(() => toast.error('Failed to load users.'));
    }, 250);
    return () => clearTimeout(t);
  }, [page, search]);

  const run = async (userId, fn) => {
    setLoadingId(userId);
    try { await fn(); } catch (err) { toast.error(err.response?.data?.message || 'Action failed.'); }
    setLoadingId(null);
  };

  const handleBan = (u) => run(u._id, async () => {
    await axiosInstance.put(`/admin/user/${u._id}/ban`);
    setUsers((list) => list.map((x) => (x._id === u._id ? { ...x, isBanned: !x.isBanned } : x)));
    toast.success(u.isBanned ? `@${u.username} unbanned.` : `@${u.username} banned.`);
  });

  const handleMakeAdmin = (u) => {
    if (!window.confirm(`Give @${u.username} full admin access?`)) return;
    run(u._id, async () => {
      await axiosInstance.put(`/admin/user/${u._id}/make-admin`);
      setUsers((list) => list.map((x) => (x._id === u._id ? { ...x, isAdmin: true } : x)));
      toast.success(`@${u.username} is now an admin.`);
    });
  };

  const handleDelete = (u) => {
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
    <div className="rounded-2xl bg-[#0e0e15] border border-white/5 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between px-5 py-4 border-b border-white/5">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search by username or email…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full bg-[#14141c] border border-white/5 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-[#7b6ef6]/40"
          />
        </div>
        <span className="text-xs text-slate-500">{total} users</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-white/5">
              <th className="px-5 py-3 font-medium">User</th>
              <th className="px-5 py-3 font-medium hidden md:table-cell">Status</th>
              <th className="px-5 py-3 font-medium hidden md:table-cell">Sign-in</th>
              <th className="px-5 py-3 font-medium hidden lg:table-cell">Joined</th>
              <th className="px-5 py-3 font-medium hidden lg:table-cell">Last seen</th>
              <th className="px-5 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {users.map((u) => {
              const isMe = u._id === me?._id;
              const busy = loadingId === u._id;
              return (
                <tr key={u._id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={getUserAvatar(u)} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" referrerPolicy="no-referrer" />
                      <div className="min-w-0">
                        <p className="text-white truncate">
                          {u.nickname || u.username}
                          {isMe && <span className="text-slate-500"> (you)</span>}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">@{u.username} · {u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 hidden md:table-cell">
                    <div className="flex flex-wrap gap-1.5">
                      {u.isAdmin && <Badge tone="admin">Admin</Badge>}
                      {u.isBanned && <Badge tone="banned">Banned</Badge>}
                      {u.isOnline && <Badge tone="online">Online</Badge>}
                      {!u.isAdmin && !u.isBanned && !u.isOnline && <span className="text-[11px] text-slate-500">Active</span>}
                    </div>
                  </td>
                  <td className="px-5 py-3 hidden md:table-cell">
                    {u.provider === 'google' ? <Badge tone="google">Google</Badge> : <span className="text-xs text-slate-400">Email</span>}
                  </td>
                  <td className="px-5 py-3 hidden lg:table-cell">
                    <p className="text-xs text-slate-300">{formatDate(u.createdAt)}</p>
                    <p className="text-[11px] text-slate-500">{formatRelativeTime(u.createdAt)}</p>
                  </td>
                  <td className="px-5 py-3 hidden lg:table-cell text-xs">
                    {u.isOnline
                      ? <span className="text-green-400">Online now</span>
                      : <span className="text-slate-400">{u.lastSeen ? formatRelativeTime(u.lastSeen) : 'Never'}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      {!u.isAdmin && (
                        <button onClick={() => handleMakeAdmin(u)} disabled={busy} title="Make admin"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-400 hover:bg-amber-500/10 disabled:opacity-40 cursor-pointer">
                          <Star size={14} />
                        </button>
                      )}
                      <button onClick={() => handleBan(u)} disabled={busy || u.isAdmin} title={u.isBanned ? 'Unban' : 'Ban'}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-30 cursor-pointer ${u.isBanned ? 'text-green-400 hover:bg-green-500/10' : 'text-orange-400 hover:bg-orange-500/10'}`}>
                        <Ban size={14} />
                      </button>
                      <button onClick={() => handleDelete(u)} disabled={busy || u.isAdmin} title="Delete"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-500/10 disabled:opacity-30 cursor-pointer">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between px-5 py-3 border-t border-white/5">
        <span className="text-xs text-slate-500">Page {page} of {pages}</span>
        <div className="flex gap-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            className="px-3 py-1.5 rounded-lg text-xs text-slate-300 bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center gap-1 cursor-pointer">
            <ChevronLeft size={13} /> Prev
          </button>
          <button onClick={() => setPage((p) => p + 1)} disabled={page >= pages}
            className="px-3 py-1.5 rounded-lg text-xs text-slate-300 bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center gap-1 cursor-pointer">
            Next <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
