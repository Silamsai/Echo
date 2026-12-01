import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { EchoMark } from './Logo';

/* Readable document layout for Terms and Privacy pages. */
interface LegalLayoutProps {
  title: string;
  updated?: string;
  children: ReactNode;
}

const LegalLayout = ({ title, updated, children }: LegalLayoutProps) => {
  const navigate = useNavigate();

  return (
    <div className="h-[100dvh] overflow-y-auto bg-app">
      <header className="sticky top-0 z-10 hairline-b bg-surface">
        <div className="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <EchoMark size={24} />
            <span className="text-[15px] font-bold tracking-tight text-pri">echo</span>
          </div>
          <button onClick={() => navigate(-1)} className="btn btn-ghost btn-sm">
            <ArrowLeft size={15} /> Back
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 py-10 md:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-pri">{title}</h1>
        {updated && <p className="text-[13px] text-mute mt-2">Last updated {updated}</p>}
        <div className="legal-body mt-8 space-y-8 text-[14.5px] leading-7 text-sec select-text">
          {children}
        </div>
      </main>

      <style>{`
        .legal-body h2 { font-size: 16px; font-weight: 600; color: var(--text-primary); margin-bottom: 8px; }
        .legal-body ul { list-style: disc; padding-left: 20px; margin-top: 8px; }
        .legal-body li + li { margin-top: 4px; }
        .legal-body p + p { margin-top: 8px; }
      `}</style>
    </div>
  );
};

export default LegalLayout;
