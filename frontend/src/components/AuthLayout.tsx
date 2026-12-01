import type { ClipboardEvent, KeyboardEvent, ReactNode, RefObject } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Paperclip, Video } from 'lucide-react';
import { EchoMark } from './Logo';

/* Shared shell for sign-in, register, OTP and password reset screens. */
interface AuthLayoutProps {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  icon?: ReactNode;
}

/* Logo that floats gently with echo rings spreading out behind it */
const AnimatedLogo = ({ size }: { size: number }) => (
  <div className="auth-logo" style={{ width: size, height: size }}>
    <span className="auth-logo-ring" />
    <span className="auth-logo-ring" style={{ animationDelay: '1.4s' }} />
    <div className="auth-logo-mark"><EchoMark size={size} /></div>
  </div>
);

const FEATURES = [
  { icon: MessageSquare, text: 'Real-time chats, groups and channels' },
  { icon: Video, text: 'Voice, video calls and Echo Meet' },
  { icon: Paperclip, text: 'Share photos, files and voice notes' },
];

const AuthLayout = ({ title, subtitle, children, footer, icon }: AuthLayoutProps) => (
  <div className="h-[100dvh] w-full bg-app flex items-center justify-center p-4 md:p-6 overflow-hidden">
    <div className="auth-card w-full max-w-[880px] max-h-full flex overflow-hidden fade-in">
      {/* Left: brand panel (desktop) */}
      <aside className="auth-brand hidden md:flex w-[42%] flex-shrink-0 flex-col justify-between p-9">
        <div aria-hidden="true" />

        <div className="flex flex-col items-start gap-6">
          <Link to="/login" className="flex items-center gap-4 w-fit" aria-label="Echo home">
            <AnimatedLogo size={72} />
            <span className="text-[30px] font-bold tracking-tight text-pri">echo</span>
          </Link>
          <div>
            <h2 className="text-[26px] font-bold tracking-tight text-pri leading-tight">
              Stay in sync,<br /><span className="text-accent">in real time.</span>
            </h2>
            <p className="text-[13.5px] text-sec mt-2 leading-relaxed">
              Chat, call and meet with your team and friends in one place.
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-[13px] text-sec">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-[var(--accent-soft)] text-accent">
                  <Icon size={15} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="text-xs text-mute">
          <Link to="/terms" className="hover:text-[var(--text-primary)]">Terms</Link>
          <span className="mx-2">·</span>
          <Link to="/privacy" className="hover:text-[var(--text-primary)]">Privacy</Link>
        </div>
      </aside>

      {/* Right: form */}
      <main className="flex-1 min-w-0 overflow-y-auto px-6 py-8 sm:px-10 md:px-12 flex flex-col justify-center">
        <div className="w-full max-w-[380px] mx-auto">
          <div className="mb-6 text-center">
            <div className="md:hidden flex justify-center mb-5">
              {icon ? null : <AnimatedLogo size={52} />}
            </div>
            {icon && (
              <div className="mx-auto mb-4 w-11 h-11 rounded-xl flex items-center justify-center bg-panel border border-pri text-accent">
                {icon}
              </div>
            )}
            <h1 className="text-[22px] font-bold tracking-tight text-pri">{title}</h1>
            {subtitle && <p className="text-sm text-sec mt-1.5 leading-relaxed">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-[13px] text-sec">{footer}</div>}

          <div className="md:hidden mt-6 text-center text-xs text-mute">
            <Link to="/terms" className="hover:text-[var(--text-primary)]">Terms</Link>
            <span className="mx-2">·</span>
            <Link to="/privacy" className="hover:text-[var(--text-primary)]">Privacy</Link>
          </div>
        </div>
      </main>
    </div>
  </div>
);

export const GoogleButton = ({ href }: { href: string }) => (
  <a href={href} className="btn btn-secondary btn-block btn-lg">
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
    Continue with Google
  </a>
);

export const Divider = ({ label = 'or' }: { label?: string }) => (
  <div className="flex items-center gap-3 my-5">
    <div className="flex-1 h-px" style={{ background: 'var(--border-primary)' }} />
    <span className="text-xs text-mute">{label}</span>
    <div className="flex-1 h-px" style={{ background: 'var(--border-primary)' }} />
  </div>
);

/* 6-digit code input used by OTP verification and password reset. */
interface CodeInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  inputsRef: RefObject<(HTMLInputElement | null)[]>;
  idPrefix?: string;
}

export const CodeInput = ({ value, onChange, inputsRef, idPrefix = 'code' }: CodeInputProps) => {
  const handleChange = (index: number, val: string) => {
    const v = val.replace(/\D/g, '').slice(-1);
    const next = [...value];
    next[index] = v;
    onChange(next);
    if (v && index < 5) inputsRef.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      e.preventDefault();
      onChange(pasted.split(''));
      inputsRef.current[5]?.focus();
    }
  };

  return (
    <div className="flex gap-2 justify-center" onPaste={handlePaste}>
      {value.map((digit, i) => (
        <input
          key={i}
          ref={(el) => { inputsRef.current[i] = el; }}
          id={`${idPrefix}-${i}`}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          className={`code-box ${digit ? 'is-filled' : ''}`}
          aria-label={`Digit ${i + 1}`}
        />
      ))}
    </div>
  );
};

export default AuthLayout;
