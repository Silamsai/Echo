import { useEffect, useState, type ReactNode } from 'react';
import { Users, Activity, UserPlus, ShieldCheck, Ban, ArrowRight, CheckCircle2, XCircle, type LucideIcon } from 'lucide-react';
import type { User } from '../../types/models';

interface AdminStats {
  totalUsers: number;
  onlineNow: number;
  newLast30Days: number;
  admins: number;
  banned: number;
  googleUsers: number;
  emailUsers: number;
}

export interface AdminSectionProps {
  onNavigate: (section: string) => void;
}
import axiosInstance from '../../utils/axiosInstance';
import { formatRelativeTime } from '../../utils/formatTime';
import { getUserAvatar } from '../../utils/avatar';
import Avatar from '../Avatar';
import useConfigStore from '../../store/configStore';
import { FEATURES } from './features';

const StatCard = ({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value?: number }) => (
  <div className="card p-5">
    <div className="flex items-center justify-between mb-3">
      <span className="text-[13px] text-sec">{label}</span>
      <Icon size={16} className="text-mute" />
    </div>
    <p className="text-[28px] font-semibold text-pri tabular-nums leading-none">{value ?? '—'}</p>
  </div>
);

interface PanelProps {
  title: string;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
}

const Panel = ({ title, action, onAction, children }: PanelProps) => (
  <div className="card overflow-hidden">
    <div className="flex items-center justify-between px-5 h-14 hairline-b">
      <h2 className="card-title">{title}</h2>
      {action && (
        <button onClick={onAction} className="btn btn-ghost btn-sm -mr-2">
          {action} <ArrowRight size={14} />
        </button>
      )}
    </div>
    {children}
  </div>
);

const formatDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

const AdminOverview = ({ onNavigate }: AdminSectionProps) => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentUsers, setRecentUsers] = useState<User[]>([]);
  const { config } = useConfigStore();

  useEffect(() => {
    axiosInstance.get<AdminStats>('/admin/stats').then(({ data }) => setStats(data)).catch(() => {});
    axiosInstance.get<{ users?: User[] }>('/admin/users', { params: { page: 1, limit: 6 } })
      .then(({ data }) => setRecentUsers(data.users || []))
      .catch(() => {});
  }, []);

  const total = stats?.totalUsers || 0;
  const breakdown = [
    { label: 'Google', value: stats?.googleUsers },
    { label: 'Email & password', value: stats?.emailUsers },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={Users} label="Total users" value={stats?.totalUsers} />
        <StatCard icon={Activity} label="Online now" value={stats?.onlineNow} />
        <StatCard icon={UserPlus} label="New (30 days)" value={stats?.newLast30Days} />
        <StatCard icon={ShieldCheck} label="Admins" value={stats?.admins} />
        <StatCard icon={Ban} label="Banned" value={stats?.banned} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Panel title="Newest users" action="All users" onAction={() => onNavigate('users')}>
            {recentUsers.length === 0 ? (
              <p className="px-5 py-10 text-center text-[13px] text-mute">No users yet.</p>
            ) : (
              <ul className="row-list">
                {recentUsers.map((u) => (
                  <li key={u._id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar src={getUserAvatar(u)} name={u.nickname || u.username} sizeClass="w-9 h-9" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium text-pri truncate">@{u.username}</p>
                      <p className="text-[12.5px] text-mute truncate">{u.email}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[12.5px] text-sec">{formatDate(u.createdAt)}</p>
                      <p className="text-[12px] text-mute">{formatRelativeTime(u.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Sign-in methods">
          <div className="p-5 space-y-5">
            {breakdown.map((b) => {
              const pct = total ? Math.round(((b.value || 0) / total) * 100) : 0;
              return (
                <div key={b.label}>
                  <div className="flex items-center justify-between text-[13px] mb-2">
                    <span className="text-pri">{b.label}</span>
                    <span className="text-sec tabular-nums">{b.value ?? '—'} <span className="text-mute">· {pct}%</span></span>
                  </div>
                  <div className="h-1.5 rounded-full bg-panel overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--accent)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Features" action="Manage" onAction={() => onNavigate('settings')}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-5">
          {FEATURES.map((f) => {
            const on = config?.features?.[f.key] !== false;
            return (
              <div key={f.key} className="flex items-center gap-2 text-[13px]">
                {on
                  ? <CheckCircle2 size={15} style={{ color: 'var(--success-text)' }} />
                  : <XCircle size={15} className="text-mute" />}
                <span className={on ? 'text-pri' : 'text-mute'}>{f.label}</span>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
};

export default AdminOverview;
