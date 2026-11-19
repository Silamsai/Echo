import { useEffect, useState } from 'react';
import { Users, Activity, UserPlus, ShieldCheck, Ban, ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import axiosInstance from '../../utils/axiosInstance';
import { formatRelativeTime } from '../../utils/formatTime';
import { getUserAvatar } from '../../utils/avatar';
import useConfigStore from '../../store/configStore';
import { FEATURES } from './features';

const StatCard = ({ icon: Icon, label, value, accent }) => (
  <div className="rounded-2xl p-5 bg-[#0e0e15] border border-white/5">
    <div className="flex items-center justify-between mb-4">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${accent}22`, color: accent }}>
        <Icon size={16} />
      </div>
    </div>
    <p className="text-3xl font-bold text-white tabular-nums">{value ?? '—'}</p>
  </div>
);

const Panel = ({ title, action, onAction, children }) => (
  <div className="rounded-2xl bg-[#0e0e15] border border-white/5 overflow-hidden">
    <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      {action && (
        <button onClick={onAction} className="text-xs text-[#9d93ff] hover:text-white flex items-center gap-1 cursor-pointer">
          {action} <ArrowRight size={12} />
        </button>
      )}
    </div>
    {children}
  </div>
);

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

const AdminOverview = ({ onNavigate }) => {
  const [stats, setStats] = useState(null);
  const [recentUsers, setRecentUsers] = useState([]);
  const { config } = useConfigStore();

  useEffect(() => {
    axiosInstance.get('/admin/stats').then(({ data }) => setStats(data)).catch(() => {});
    axiosInstance.get('/admin/users', { params: { page: 1, limit: 6 } })
      .then(({ data }) => setRecentUsers(data.users || []))
      .catch(() => {});
  }, []);

  const total = stats?.totalUsers || 0;
  const breakdown = [
    { label: 'Google sign-in', value: stats?.googleUsers, color: '#3b82f6' },
    { label: 'Email & password', value: stats?.emailUsers, color: '#7b6ef6' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={Users} label="Total users" value={stats?.totalUsers} accent="#7b6ef6" />
        <StatCard icon={Activity} label="Online now" value={stats?.onlineNow} accent="#22c55e" />
        <StatCard icon={UserPlus} label="Joined last 30 days" value={stats?.newLast30Days} accent="#06b6d4" />
        <StatCard icon={ShieldCheck} label="Admins" value={stats?.admins} accent="#f59e0b" />
        <StatCard icon={Ban} label="Banned" value={stats?.banned} accent="#ef4444" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Panel title="Newest users" action="All users" onAction={() => onNavigate('users')}>
            {recentUsers.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">No users yet.</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {recentUsers.map((u) => (
                  <li key={u._id} className="flex items-center gap-3 px-5 py-3">
                    <img src={getUserAvatar(u)} alt="" className="w-9 h-9 rounded-full object-cover" referrerPolicy="no-referrer" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">@{u.username}</p>
                      <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs text-slate-300">{formatDate(u.createdAt)}</p>
                      <p className="text-[11px] text-slate-500">{formatRelativeTime(u.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="How users sign in">
          <div className="p-5 space-y-5">
            {breakdown.map((b) => {
              const pct = total ? Math.round(((b.value || 0) / total) * 100) : 0;
              return (
                <div key={b.label}>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-slate-300">{b.label}</span>
                    <span className="text-slate-400 tabular-nums">{b.value ?? '—'} <span className="text-slate-600">· {pct}%</span></span>
                  </div>
                  <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: b.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Feature status" action="Manage" onAction={() => onNavigate('settings')}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-5">
          {FEATURES.map((f) => {
            const on = config?.features?.[f.key] !== false;
            return (
              <div key={f.key} className="flex items-center gap-2 text-sm">
                {on ? <CheckCircle2 size={15} className="text-green-400" /> : <XCircle size={15} className="text-slate-600" />}
                <span className={on ? 'text-slate-200' : 'text-slate-500'}>{f.label}</span>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
};

export default AdminOverview;
