import { useState } from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Settings,
  LogOut, MessageSquare, Menu, X,
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import { getUserAvatar } from '../utils/avatar';
import Avatar from '../components/Avatar';
import { EchoMark } from '../components/Logo';
import AdminOverview from '../components/admin/AdminOverview';
import AdminUsers from '../components/admin/AdminUsers';
import AdminSettings from '../components/admin/AdminSettings';

const SECTIONS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, desc: 'Platform activity at a glance', component: AdminOverview },
  { key: 'users', label: 'Users', icon: Users, desc: 'Manage accounts, roles and bans', component: AdminUsers },
  { key: 'settings', label: 'Settings', icon: Settings, desc: 'Feature toggles and branding', component: AdminSettings },
];

const Admin = () => {
  const { section = 'overview' } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const active = SECTIONS.find((s) => s.key === section);
  if (!active) return <Navigate to="/admin" replace />;
  const ActiveSection = active.component;

  const go = (key: string) => {
    navigate(key === 'overview' ? '/admin' : `/admin/${key}`);
    setMobileNavOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <aside className="w-60 h-full flex flex-col bg-sidebar hairline-r">
      <div className="h-16 px-4 flex items-center gap-2.5 flex-shrink-0">
        <EchoMark size={26} />
        <span className="text-[15px] font-bold tracking-tight text-pri">echo</span>
        <span className="badge">Admin</span>
        <button
          onClick={() => setMobileNavOpen(false)}
          className="icon-btn icon-btn-sm ml-auto md:hidden"
          aria-label="Close menu"
        >
          <X size={17} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {SECTIONS.map(({ key, label, icon: Icon }) => {
          const isActive = key === active.key;
          return (
            <button
              key={key}
              onClick={() => go(key)}
              className={`list-item !py-2 text-[13.5px] ${isActive ? 'is-active text-pri font-medium' : 'text-sec'}`}
            >
              <Icon size={17} className={isActive ? 'text-accent' : 'text-mute'} />
              {label}
            </button>
          );
        })}

        <div className="pt-3 mt-3 hairline-t">
          <button onClick={() => navigate('/')} className="list-item !py-2 text-[13.5px] text-sec">
            <MessageSquare size={17} className="text-mute" />
            Open chat app
          </button>
        </div>
      </nav>

      <div className="p-3 hairline-t flex-shrink-0">
        <div className="flex items-center gap-3 px-1.5">
          <Avatar src={getUserAvatar(user)} name={user?.nickname || user?.username} sizeClass="w-8 h-8" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-pri truncate">{user?.nickname || user?.username}</p>
            <p className="text-[12px] text-mute truncate">@{user?.username}</p>
          </div>
          <button onClick={handleLogout} title="Log out" aria-label="Log out" className="icon-btn icon-btn-sm hover:!text-[var(--danger-text)]">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="h-[100dvh] flex overflow-hidden bg-app text-pri">
      <div className="hidden md:flex flex-shrink-0">{sidebar}</div>

      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 h-full animate-slide-in-right">{sidebar}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 md:px-8 flex items-center gap-3 hairline-b bg-surface flex-shrink-0">
          <button onClick={() => setMobileNavOpen(true)} className="icon-btn md:hidden -ml-1" aria-label="Open menu">
            <Menu size={19} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[17px] font-semibold text-pri leading-tight">{active.label}</h1>
            <p className="text-[13px] text-mute truncate">{active.desc}</p>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto">
            <ActiveSection onNavigate={go} />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Admin;
