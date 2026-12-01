import { useState, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Shield, Palette, Moon, Sun, Check, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import {
  getBooleanPreference,
  preferenceKeys,
  requestDesktopNotificationPermission,
  setBooleanPreference,
} from '../utils/userPreferences';
import { getUserAvatar } from '../utils/avatar';
import Avatar from '../components/Avatar';
import PageHeader from '../components/ui/PageHeader';
import Toggle from '../components/ui/Toggle';

const TABS: { key: SettingsTab; label: string; icon: typeof Bell }[] = [
  { key: 'general', label: 'Appearance', icon: Palette },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'account', label: 'Account', icon: Shield },
];

// Keys match the .chat-theme-* classes in index.css
const CHAT_COLORS = [
  { key: 'midnight', label: 'Violet', color: '#7c6dfa' },
  { key: 'indigo', label: 'Indigo', color: '#4f46e5' },
  { key: 'emerald', label: 'Emerald', color: '#059669' },
  { key: 'sunset', label: 'Rose', color: '#e11d48' },
  { key: 'amber', label: 'Amber', color: '#d97706' },
  { key: 'charcoal', label: 'Graphite', color: '#3f3f4b' },
];

type Theme = 'dark' | 'light';
type SettingsTab = 'general' | 'notifications' | 'account';

const applyChatTheme = (key: string) => {
  document.documentElement.dataset.chatTheme = key;
};

/* Mini window preview used on the theme cards */
const ThemePreview = ({ light }: { light: boolean }) => (
  <div
    className="w-full h-24 rounded-lg overflow-hidden flex border"
    style={{ background: light ? '#f7f7f9' : '#0b0b0f', borderColor: light ? '#e7e7ec' : 'rgba(255,255,255,0.08)' }}
  >
    <div className="w-1/3 p-2 space-y-1.5" style={{ background: light ? '#ffffff' : '#111116' }}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-2 rounded" style={{ background: light ? '#ececf1' : 'rgba(255,255,255,0.08)', width: `${90 - i * 15}%` }} />
      ))}
    </div>
    <div className="flex-1 p-2 flex flex-col justify-end gap-1.5">
      <div className="h-3 w-1/2 rounded-md" style={{ background: light ? '#ffffff' : '#1c1c24', border: light ? '1px solid #e7e7ec' : 'none' }} />
      <div className="h-3 w-2/5 rounded-md self-end" style={{ background: '#7c6dfa' }} />
    </div>
  </div>
);

const SettingRow = ({ title, description, children }: { title: string; description?: string; children: ReactNode }) => (
  <div className="row">
    <div className="min-w-0">
      <p className="row-title">{title}</p>
      {description && <p className="row-desc">{description}</p>}
    </div>
    {children}
  </div>
);

const Settings = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');

  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') === 'light' ? 'light' : 'dark'));
  const [chatTheme, setChatTheme] = useState(() => localStorage.getItem('chatTheme') || 'midnight');
  const [soundEnabled, setSoundEnabled] = useState(() => getBooleanPreference(preferenceKeys.sound, true));
  const [desktopNotif, setDesktopNotif] = useState(() => getBooleanPreference(preferenceKeys.desktopNotifications, true));
  const [showTyping, setShowTyping] = useState(() => getBooleanPreference(preferenceKeys.showTyping, true));

  // Toggles both 'light' and 'dark' classes on <html>
  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.toggle('light', newTheme === 'light');
    document.documentElement.classList.toggle('dark', newTheme !== 'light');
  };

  const handleChatThemeChange = (key: string) => {
    setChatTheme(key);
    localStorage.setItem('chatTheme', key);
    applyChatTheme(key);
  };

  useEffect(() => { setBooleanPreference(preferenceKeys.sound, soundEnabled); }, [soundEnabled]);
  useEffect(() => { setBooleanPreference(preferenceKeys.desktopNotifications, desktopNotif); }, [desktopNotif]);
  useEffect(() => { setBooleanPreference(preferenceKeys.showTyping, showTyping); }, [showTyping]);

  const handleDesktopNotifToggle = async () => {
    const nextValue = !desktopNotif;
    setDesktopNotif(nextValue);
    if (!nextValue) return;

    const result = await requestDesktopNotificationPermission();
    if (!result.supported) {
      toast.error('Desktop notifications are not supported in this browser.');
      setDesktopNotif(false);
      return;
    }
    if (!result.granted) {
      toast.error('Browser notification permission is blocked.');
      setDesktopNotif(false);
      return;
    }
    toast.success('Desktop notifications enabled');
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <PageHeader title="Settings" />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-6 md:flex md:gap-8">
          {/* Section nav */}
          <nav className="md:w-48 flex-shrink-0 mb-6 md:mb-0">
            <div className="flex flex-col gap-0.5 sticky top-0">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`list-item !py-2 text-[13.5px] ${activeTab === t.key ? 'is-active text-pri font-medium' : 'text-sec'}`}
                >
                  <t.icon size={16} className={activeTab === t.key ? 'text-accent' : 'text-mute'} />
                  {t.label}
                </button>
              ))}
            </div>
          </nav>

          <div className="flex-1 min-w-0 space-y-6">
            {activeTab === 'general' && (
              <>
                <section className="card">
                  <div className="card-header">
                    <h2 className="card-title">Theme</h2>
                    <p className="card-desc">Choose how Echo looks on this device.</p>
                  </div>
                  <div className="card-body grid grid-cols-2 gap-4">
                    {([
                      { key: 'dark', label: 'Dark', icon: Moon },
                      { key: 'light', label: 'Light', icon: Sun },
                    ] as const).map((opt) => {
                      const selected = theme === opt.key;
                      return (
                        <button
                          key={opt.key}
                          onClick={() => handleThemeChange(opt.key)}
                          className="text-left rounded-xl p-2 border-2 transition-colors cursor-pointer"
                          style={{ borderColor: selected ? 'var(--accent)' : 'var(--border-primary)' }}
                          aria-pressed={selected}
                        >
                          <ThemePreview light={opt.key === 'light'} />
                          <div className="flex items-center justify-between mt-2.5 px-1">
                            <span className="flex items-center gap-2 text-[13.5px] font-medium text-pri">
                              <opt.icon size={15} className="text-mute" /> {opt.label}
                            </span>
                            {selected && (
                              <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: 'var(--accent)' }}>
                                <Check size={12} className="text-white" strokeWidth={3} />
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="card">
                  <div className="card-header">
                    <h2 className="card-title">Message colour</h2>
                    <p className="card-desc">The colour of the messages you send.</p>
                  </div>
                  <div className="card-body flex flex-wrap gap-3">
                    {CHAT_COLORS.map((c) => {
                      const selected = chatTheme === c.key;
                      return (
                        <button
                          key={c.key}
                          onClick={() => handleChatThemeChange(c.key)}
                          className="flex flex-col items-center gap-1.5 cursor-pointer w-14"
                          aria-pressed={selected}
                          aria-label={c.label}
                        >
                          <span
                            className="w-10 h-10 rounded-full flex items-center justify-center transition-shadow"
                            style={{
                              background: c.color,
                              boxShadow: selected ? `0 0 0 2px var(--bg-surface), 0 0 0 4px ${c.color}` : 'none',
                            }}
                          >
                            {selected && <Check size={16} className="text-white" strokeWidth={3} />}
                          </span>
                          <span className={`text-[12px] ${selected ? 'text-pri font-medium' : 'text-mute'}`}>{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {activeTab === 'notifications' && (
              <section className="card row-list">
                <SettingRow
                  title="Desktop notifications"
                  description="Show a system notification for new messages and requests while Echo is in the background."
                >
                  <Toggle on={desktopNotif} onClick={handleDesktopNotifToggle} label="Desktop notifications" />
                </SettingRow>
                <SettingRow title="Sounds" description="Play a short sound for new messages and requests.">
                  <Toggle on={soundEnabled} onClick={() => setSoundEnabled(!soundEnabled)} label="Sounds" />
                </SettingRow>
                <SettingRow title="Typing indicator" description="Let others see when you're typing.">
                  <Toggle on={showTyping} onClick={() => setShowTyping(!showTyping)} label="Typing indicator" />
                </SettingRow>
              </section>
            )}

            {activeTab === 'account' && (
              <>
                <section className="card">
                  <button
                    type="button"
                    onClick={() => navigate('/profile')}
                    className="w-full flex items-center gap-4 p-5 text-left cursor-pointer rounded-[var(--radius-lg)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <Avatar src={getUserAvatar(user)} name={user?.nickname || user?.username} sizeClass="w-14 h-14" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[15px] font-semibold text-pri truncate">{user?.nickname || user?.username}</p>
                        <span className={`badge ${user?.isAdmin ? 'badge-warning' : ''}`}>{user?.isAdmin ? 'Admin' : 'Member'}</span>
                      </div>
                      <p className="text-[13px] text-mute truncate">@{user?.username}</p>
                    </div>
                    <span className="hidden sm:flex items-center gap-1 text-[13px] text-sec">
                      Edit profile <ChevronRight size={15} />
                    </span>
                  </button>
                </section>

                <section className="card row-list">
                  <SettingRow title="Email">
                    <span className="text-[13.5px] text-sec truncate">{user?.email}</span>
                  </SettingRow>
                  <SettingRow title="Sign-in method">
                    <span className="text-[13.5px] text-sec">{user?.provider === 'google' ? 'Google' : 'Email & password'}</span>
                  </SettingRow>
                  {user?.createdAt && (
                    <SettingRow title="Member since">
                      <span className="text-[13.5px] text-sec">
                        {new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                      </span>
                    </SettingRow>
                  )}
                  <SettingRow title="Typing visibility">
                    <span className="text-[13.5px] text-sec">{showTyping ? 'Shared' : 'Hidden'}</span>
                  </SettingRow>
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
