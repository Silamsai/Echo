import { useState, type ChangeEvent, type ReactNode } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import useConfigStore from '../../store/configStore';
import { FEATURES } from './features';
import AdminAccountForm from './AdminAccountForm';
import Toggle from '../ui/Toggle';
import type { UploadTarget } from '../../store/configStore';
import type { FeatureKey, SidebarIconKey } from '../../types/models';

const ICONS: { key: SidebarIconKey; label: string }[] = [
  { key: 'chats', label: 'Chats icon' },
  { key: 'search', label: 'Search icon' },
  { key: 'requests', label: 'Requests icon' },
  { key: 'profile', label: 'Profile icon' },
  { key: 'settings', label: 'Settings icon' },
];

interface SectionProps {
  title: string;
  desc?: string;
  children: ReactNode;
  flush?: boolean;
}

const Section = ({ title, desc, children, flush }: SectionProps) => (
  <section className="card">
    <div className="card-header">
      <h2 className="card-title">{title}</h2>
      {desc && <p className="card-desc">{desc}</p>}
    </div>
    <div className={flush ? '' : 'card-body'}>{children}</div>
  </section>
);

interface UploadButtonProps {
  target: UploadTarget;
  compact?: boolean;
  uploading: UploadTarget | null;
  onUpload: (e: ChangeEvent<HTMLInputElement>, target: UploadTarget) => void;
}

const UploadButton = ({ target, compact, uploading, onUpload }: UploadButtonProps) => (
  <label
    className={`btn ${compact ? 'btn-ghost btn-sm !px-2' : 'btn-secondary btn-sm'} ${uploading === target ? 'opacity-50 pointer-events-none' : ''}`}
    title="Upload image"
  >
    <Upload size={14} />
    {!compact && (uploading === target ? 'Uploading…' : 'Upload')}
    <input type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e, target)} />
  </label>
);

const Thumb = ({ src, size = 'w-10 h-10' }: { src?: string; size?: string }) => (
  <div className={`${size} rounded-lg bg-panel border border-pri flex items-center justify-center overflow-hidden flex-shrink-0`}>
    {src ? <img src={src} alt="" className="w-full h-full object-contain" /> : <ImageIcon size={16} className="text-mute" />}
  </div>
);

const AdminSettings = () => {
  const { config, updateConfig, uploadLogo, isLoading } = useConfigStore();
  const [uploading, setUploading] = useState<UploadTarget | null>(null);

  const toggleFeature = async (key: FeatureKey) => {
    if (!config) return;
    const next = !(config.features?.[key] !== false);
    const res = await updateConfig({ features: { ...config.features, [key]: next } });
    if (res.success) toast.success(`${FEATURES.find((f) => f.key === key)?.label} ${next ? 'enabled' : 'disabled'}.`);
    else toast.error(res.message);
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>, target: UploadTarget) => {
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
    <div className="space-y-6 max-w-4xl">
      <Section title="Admin account" desc="Change the username and password you use to sign in.">
        <AdminAccountForm />
      </Section>

      <Section title="Features" desc="Turn app features on or off for every user." flush>
        <div className="row-list">
          {FEATURES.map((f) => (
            <div key={f.key} className="row">
              <div>
                <p className="row-title">{f.label}</p>
                <p className="row-desc">{f.desc}</p>
              </div>
              <Toggle
                on={config?.features?.[f.key] !== false}
                onClick={() => toggleFeature(f.key)}
                disabled={!config || isLoading}
                label={f.label}
              />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Branding" desc="Custom logo and navigation icons (images up to 5MB).">
        <div className="flex items-center justify-between gap-4 pb-5 mb-5 hairline-b">
          <div className="flex items-center gap-4 min-w-0">
            <Thumb src={config?.logoUrl} size="w-14 h-14" />
            <div className="min-w-0">
              <p className="row-title">App logo</p>
              <p className="row-desc">Replaces the Echo mark in the navigation.</p>
            </div>
          </div>
          <UploadButton target="logo" {...uploadProps} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ICONS.map((icon) => (
            <div key={icon.key} className="flex items-center justify-between gap-3 p-3 rounded-[var(--radius-md)] border border-pri">
              <div className="flex items-center gap-3 min-w-0">
                <Thumb src={config?.sidebarIcons?.[icon.key]} />
                <p className="text-[13px] text-pri truncate">{icon.label}</p>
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
