import { useState } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import useConfigStore from '../../store/configStore';
import { FEATURES } from './features';
import AdminAccountForm from './AdminAccountForm';

const ICONS = [
  { key: 'chats', label: 'Chats icon' },
  { key: 'search', label: 'Search icon' },
  { key: 'requests', label: 'Requests icon' },
  { key: 'profile', label: 'Profile icon' },
  { key: 'settings', label: 'Settings icon' },
];

const Section = ({ title, desc, children }) => (
  <section className="rounded-2xl bg-[#0e0e15] border border-white/5">
    <div className="px-5 py-4 border-b border-white/5">
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      {desc && <p className="text-xs text-slate-500 mt-0.5">{desc}</p>}
    </div>
    <div className="p-5">{children}</div>
  </section>
);

const Toggle = ({ on, onClick, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    onClick={onClick}
    disabled={disabled}
    className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-all cursor-pointer disabled:opacity-50 ${on ? 'bg-[#7b6ef6] justify-end' : 'bg-slate-700 justify-start'}`}
  >
    <span className="w-5 h-5 bg-white rounded-full shadow" />
  </button>
);

const UploadButton = ({ target, compact, uploading, onUpload }) => (
  <label className={`flex items-center justify-center gap-2 rounded-xl text-xs font-semibold cursor-pointer transition-all flex-shrink-0 ${
    compact
      ? 'w-8 h-8 bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
      : 'px-4 py-2 bg-[#7b6ef6] hover:bg-[#6057e8] text-white'
  } ${uploading === target ? 'opacity-50 pointer-events-none' : ''}`}>
    <Upload size={compact ? 13 : 14} />
    {!compact && (uploading === target ? 'Uploading…' : 'Upload image')}
    <input type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e, target)} />
  </label>
);

const AdminSettings = () => {
  const { config, updateConfig, uploadLogo, isLoading } = useConfigStore();
  const [uploading, setUploading] = useState(null);

  const toggleFeature = async (key) => {
    if (!config) return;
    const next = !(config.features?.[key] !== false);
    const res = await updateConfig({ features: { ...config.features, [key]: next } });
    if (res.success) toast.success(`${FEATURES.find((f) => f.key === key)?.label} ${next ? 'enabled' : 'disabled'}.`);
    else toast.error(res.message);
  };

  const handleUpload = async (e, target) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('File must be under 5MB.');
    setUploading(target);
    const res = await uploadLogo(file, target);
    setUploading(null);
    if (res.success) toast.success(target === 'logo' ? 'App logo updated.' : `${target} icon updated.`);
    else toast.error(res.message);
  };

  const uploadProps = { uploading, onUpload: handleUpload };

  return (
    <div className="space-y-6">
      <Section title="Admin account" desc="Change the username and password you use to sign in to the admin panel.">
        <AdminAccountForm />
      </Section>

      <Section title="Features" desc="Turn app features on or off for every user.">
        <div className="divide-y divide-white/5">
          {FEATURES.map((f) => (
            <div key={f.key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm text-slate-200">{f.label}</p>
                <p className="text-xs text-slate-500">{f.desc}</p>
              </div>
              <Toggle on={config?.features?.[f.key] !== false} onClick={() => toggleFeature(f.key)} disabled={!config || isLoading} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Branding" desc="Custom logo and sidebar icons (images up to 5MB).">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#14141c] border border-white/5 mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden flex-shrink-0">
              {config?.logoUrl ? <img src={config.logoUrl} alt="App logo" className="w-full h-full object-contain" /> : <ImageIcon size={22} className="text-slate-500" />}
            </div>
            <div>
              <p className="text-sm text-slate-200">App logo</p>
              <p className="text-xs text-slate-500">Replaces the default Echo mark in the navbar.</p>
            </div>
          </div>
          <UploadButton target="logo" {...uploadProps} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ICONS.map((icon) => (
            <div key={icon.key} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#14141c] border border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden">
                  {config?.sidebarIcons?.[icon.key]
                    ? <img src={config.sidebarIcons[icon.key]} alt="" className="w-full h-full object-contain" />
                    : <ImageIcon size={16} className="text-slate-500" />}
                </div>
                <p className="text-xs text-slate-300">{icon.label}</p>
              </div>
              <UploadButton target={icon.key} compact {...uploadProps} />
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
};

export default AdminSettings;
