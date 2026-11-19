import { useState } from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Settings, Shield,
  LogOut, MessageCircle, Menu, X,
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import { getUserAvatar } from '../utils/avatar';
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

  const go = (key) => {
    navigate(key === 'overview' ? '/admin' : `/admin/${key}`);
    setMobileNavOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <aside className="w-64 h-full flex flex-col bg-[#0b0b11] border-r border-white/5">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-white/5 flex-shrink-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#7b6ef6] to-[#5956e9] shadow-lg shadow-[#7b6ef6]/20">
          <Shield size={18} className="text-white" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-black text-white tracking-tight">echo admin</p>
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Control panel</p>
        </div>
        <button
          onClick={() => setMobileNavOpen(false)}
          className="ml-auto md:hidden text-slate-500 hover:text-white cursor-pointer"
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-2 text-[10px] font-mono uppercase tracking-wider text-slate-600">Menu</p>
        {SECTIONS.map(({ key, label, icon: Icon }) => {
          const isActive = key === active.key;
          return (
            <button
              key={key}
              onClick={() => go(key)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#7b6ef6]/15 text-white border border-[#7b6ef6]/30'
                  : 'text-slate-400 border border-transparent hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={17} className={isActive ? 'text-[#9d93ff]' : ''} />
              {label}
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/5">
          <p className="px-3 pb-2 text-[10px] font-mono uppercase tracking-wider text-slate-600">App</p>
          <button
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
          >
            <MessageCircle size={17} />
            Open chat app
          </button>
        </div>
      </nav>

      {/* Signed-in admin */}
      <div className="p-3 border-t border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3 px-2 py-2">
          <img
            src={getUserAvatar(user)}
            alt=""
            className="w-9 h-9 rounded-xl object-cover border border-white/10"
            referrerPolicy="no-referrer"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user?.nickname || user?.username}</p>
            <p className="text-[11px] text-slate-500 truncate">@{user?.username} · Admin</p>
          </div>
          <button
            onClick={handleLogout}
            title="Log out"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="h-screen flex overflow-hidden bg-[#07070c] text-slate-200">
      {/* Desktop sidebar */}
      <div className="hidden md:flex flex-shrink-0">{sidebar}</div>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 h-full">{sidebar}</div>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 md:px-8 flex items-center gap-3 border-b border-white/5 bg-[#0b0b11]/60 backdrop-blur flex-shrink-0">
          <button
            onClick={() => setMobileNavOpen(true)}
            className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">{active.label}</h1>
            <p className="text-xs text-slate-500">{active.desc}</p>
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
