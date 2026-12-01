import { useNavigate, useLocation } from 'react-router-dom';
import {
  MessageSquare, Search, Bell, User, Settings, Shield, LogOut, Building2, Video,
  PanelLeftOpen, PanelLeftClose, MoreHorizontal, X, type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import useAuthStore from '../store/authStore';
import useNotificationStore from '../store/notificationStore';
import useConfigStore from '../store/configStore';
import useChatStore from '../store/chatStore';
import useWorkspaceStore from '../store/workspaceStore';
import { getUserAvatar } from '../utils/avatar';
import Avatar from './Avatar';
import { EchoMark } from './Logo';
import type { SidebarTab } from '../store/workspaceStore';
import type { SidebarIconKey } from '../types/models';

interface NavItem {
  key: string;
  icon: LucideIcon;
  label: string;
  path?: string;
  onClick?: () => void;
  badge?: number;
  mobile?: boolean;
  railHidden?: boolean;
  customIconUrl?: string;
}

const EXPANDED_KEY = 'navExpanded';

/* Icon (lucide component or admin-uploaded image) for a nav item */
const NavIcon = ({ item, size, isActive }: { item: NavItem; size: number; isActive: boolean }) =>
  item.customIconUrl ? (
    <img
      src={item.customIconUrl}
      alt=""
      style={{ width: size, height: size, objectFit: 'contain', opacity: isActive ? 1 : 0.65 }}
    />
  ) : (
    <item.icon size={size} strokeWidth={isActive ? 2.25 : 1.9} />
  );

const LeftNavbar = () => {
  const { user, logout } = useAuthStore();
  const { unreadCount } = useNotificationStore();
  const { config } = useConfigStore();
  const { activeConversation } = useChatStore();
  const { fetchWorkspaces, sidebarTab, setSidebarTab, setActiveWorkspace } = useWorkspaceStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [expanded, setExpanded] = useState(() => localStorage.getItem(EXPANDED_KEY) === '1');
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (user) fetchWorkspaces();
  }, [user, fetchWorkspaces]);

  const toggleExpanded = () => {
    setExpanded((v) => {
      localStorage.setItem(EXPANDED_KEY, v ? '0' : '1');
      return !v;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSelectTab = (tab: SidebarTab) => {
    setSidebarTab(tab);
    // Always clear workspace when switching primary nav so DMs are not hidden
    setActiveWorkspace(null);
    useChatStore.getState().setActiveConversation(null);
    navigate('/');
  };

  const navItems: NavItem[] = [
    { key: 'chats', icon: MessageSquare, label: 'Chats', onClick: () => handleSelectTab('chats'), mobile: true },
    { key: 'workspaces', icon: Building2, label: 'Workspaces', onClick: () => handleSelectTab('workspaces'), mobile: true },
    { key: 'meet', icon: Video, path: '/meet', label: 'Meet', mobile: true },
    { key: 'search', icon: Search, path: '/search', label: 'Search' },
    { key: 'requests', icon: Bell, path: '/notifications', label: 'Requests', badge: unreadCount, mobile: true },
    { key: 'profile', icon: User, path: '/profile', label: 'Profile', railHidden: true },
    { key: 'settings', icon: Settings, path: '/settings', label: 'Settings' },
    ...(user?.isAdmin ? [{ key: 'admin', icon: Shield, path: '/admin', label: 'Admin' }] : []),
  ].map((item) => {
    const customIconUrl = config?.sidebarIcons?.[item.key as SidebarIconKey];
    return customIconUrl ? { ...item, customIconUrl } : item;
  });

  const isItemActive = (item: NavItem) =>
    location.pathname === '/'
      ? item.key === sidebarTab
      : !!item.path && (location.pathname === item.path || location.pathname.startsWith(`${item.path}/`));

  const go = (item: NavItem) => {
    setMoreOpen(false);
    if (item.onClick) item.onClick();
    else if (item.path) navigate(item.path);
  };

  const showMobileBottomBar = location.pathname !== '/' || !activeConversation;
  const mobileItems = navItems.filter((i) => i.mobile);
  const moreItems = navItems.filter((i) => !i.mobile);
  const moreActive = moreItems.some(isItemActive);

  return (
    <>
      {/* ── Desktop sidebar (collapsible) ── */}
      <nav
        className={`hidden md:flex flex-col h-full py-3 flex-shrink-0 select-none hairline-r bg-navbar relative z-30 transition-[width] duration-200 ease-out ${expanded ? 'overflow-hidden' : ''}`}
        style={{ width: expanded ? 232 : 64 }}
        aria-label="Main"
      >
        {/* Brand + toggle */}
        <div className={`flex items-center mb-3 ${expanded ? 'px-3 justify-between' : 'flex-col gap-1 px-3'}`}>
          <button
            onClick={() => handleSelectTab('chats')}
            className="h-10 flex items-center gap-2.5 rounded-lg cursor-pointer px-1"
            aria-label="Echo home"
          >
            {config?.logoUrl ? (
              <img src={config.logoUrl} alt="Logo" className="w-8 h-8 rounded-lg object-contain flex-shrink-0" />
            ) : (
              <EchoMark size={30} className="flex-shrink-0" />
            )}
            {expanded && <span className="text-[17px] font-bold tracking-tight text-pri">echo</span>}
          </button>
          <button
            onClick={toggleExpanded}
            className="has-tooltip icon-btn"
            aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-expanded={expanded}
          >
            {expanded ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
            {!expanded && <span className="tooltip">Expand</span>}
          </button>
        </div>

        {/* Items */}
        <div className={`flex-1 px-3 space-y-1 ${expanded ? 'overflow-y-auto overflow-x-hidden' : ''}`}>
          {expanded && <p className="section-label px-2.5 pt-1 pb-1.5">Menu</p>}
          {navItems.filter((i) => !i.railHidden).map((item) => {
            const active = isItemActive(item);
            return (
              <button
                key={item.key}
                onClick={() => go(item)}
                className={`has-tooltip relative w-full h-10 flex items-center gap-3 rounded-[10px] cursor-pointer transition-colors ${expanded ? 'px-3' : 'justify-center'} ${active ? 'bg-[var(--accent-soft)] text-accent' : 'text-sec hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}`}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
              >
                <span className="flex-shrink-0 flex"><NavIcon item={item} size={19} isActive={active} /></span>
                {expanded && <span className={`text-[14px] flex-1 text-left truncate ${active ? 'font-semibold' : 'font-medium'}`}>{item.label}</span>}
                {!!item.badge && item.badge > 0 && (
                  expanded ? (
                    <span className="count-badge">{item.badge > 99 ? '99+' : item.badge}</span>
                  ) : (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                      style={{ background: 'var(--danger)', boxShadow: '0 0 0 2px var(--bg-navbar)' }} />
                  )
                )}
                {!expanded && <span className="tooltip">{item.label}</span>}
              </button>
            );
          })}
        </div>

        {/* User */}
        <div className={`px-3 pt-3 flex ${expanded ? 'items-center gap-2' : 'flex-col items-center gap-2'}`}>
          <button
            onClick={() => navigate('/profile')}
            className={`has-tooltip flex items-center gap-2.5 min-w-0 rounded-[10px] cursor-pointer ${expanded ? 'flex-1 p-1.5 hover:bg-[var(--bg-hover)]' : ''}`}
            aria-label="Profile"
          >
            <Avatar
              src={getUserAvatar(user)}
              name={user?.nickname || user?.username}
              sizeClass="w-9 h-9"
              className={`rounded-full ${location.pathname === '/profile' ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-navbar)]' : ''}`}
            />
            {expanded ? (
              <span className="min-w-0 text-left">
                <span className="block text-[13.5px] font-medium text-pri truncate">{user?.nickname || user?.username}</span>
                <span className="block text-[12px] text-mute truncate">@{user?.username}</span>
              </span>
            ) : (
              <span className="tooltip">Profile</span>
            )}
          </button>
          <button
            onClick={handleLogout}
            className="has-tooltip icon-btn hover:!text-[var(--danger-text)]"
            aria-label="Log out"
          >
            <LogOut size={17} />
            <span className="tooltip">Log out</span>
          </button>
        </div>
      </nav>

      {/* ── Mobile tab bar ── */}
      {showMobileBottomBar && (
        <nav
          className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] flex items-stretch justify-around px-1 hairline-t bg-navbar select-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          aria-label="Main"
        >
          {[...mobileItems, { key: 'more', icon: MoreHorizontal, label: 'More' } as NavItem].map((item) => {
            const active = item.key === 'more' ? moreOpen || moreActive : isItemActive(item);
            return (
              <button
                key={item.key}
                onClick={() => (item.key === 'more' ? setMoreOpen((v) => !v) : go(item))}
                className="relative flex-1 flex flex-col items-center justify-center gap-1 cursor-pointer"
                style={{ color: active ? 'var(--accent-text)' : 'var(--text-muted)' }}
                aria-current={active ? 'page' : undefined}
                aria-expanded={item.key === 'more' ? moreOpen : undefined}
              >
                <NavIcon item={item} size={20} isActive={active} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
                {!!item.badge && item.badge > 0 && (
                  <span className="absolute top-2 left-1/2 ml-2 w-2 h-2 rounded-full" style={{ background: 'var(--danger)' }} />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* ── Mobile "More" sheet ── */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-black/50 animate-fade-in" />
          <div
            className="absolute bottom-0 inset-x-0 bg-surface rounded-t-2xl hairline-t p-3 fade-in"
            style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-2 pb-3 mb-2 hairline-b">
              <Avatar src={getUserAvatar(user)} name={user?.nickname || user?.username} sizeClass="w-10 h-10" />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold text-pri truncate">{user?.nickname || user?.username}</p>
                <p className="text-[12.5px] text-mute truncate">@{user?.username}</p>
              </div>
              <button className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            {navItems.filter((i) => i.key === 'profile').concat(moreItems).map((item) => {
              const active = isItemActive(item);
              return (
                <button
                  key={item.key}
                  onClick={() => go(item)}
                  className={`list-item !py-3 ${active ? 'is-active' : ''}`}
                >
                  <span className={active ? 'text-accent flex' : 'text-mute flex'}><NavIcon item={item} size={19} isActive={active} /></span>
                  <span className="text-[14.5px] text-pri">{item.label}</span>
                </button>
              );
            })}
            <div className="menu-sep !my-2" />
            <button onClick={handleLogout} className="list-item !py-3" style={{ color: 'var(--danger-text)' }}>
              <LogOut size={19} />
              <span className="text-[14.5px]">Log out</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default LeftNavbar;
