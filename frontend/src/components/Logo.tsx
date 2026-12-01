import { useId } from 'react';

/* Echo brand mark — speech bubble with an "e" cut out. */
export const EchoMark = ({ size = 28, className = '' }: { size?: number; className?: string }) => {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="20%" y1="10%" x2="80%" y2="90%">
          <stop offset="0%" stopColor="#9d92ff" />
          <stop offset="100%" stopColor="#6a5ae8" />
        </linearGradient>
      </defs>
      <path d="M50 12C73.2 12 92 30.8 92 54C92 77.2 73.2 96 50 96C41 96 32.6 93.2 25.8 88.3C15.6 93.3 7.5 95.5 6.7 95.6C5.9 95.7 5.1 95 5.3 94.1C5.9 91.3 8.7 81.4 12.8 73.9C8.3 67.9 5.7 60.3 5.7 54C5.7 30.8 26.8 12 50 12Z" fill={`url(#${id})`} />
      <path d="M50 34C38.4 34 29 43.4 29 55C29 66.6 38.4 76 50 76C58.6 76 66 71 69.2 63.6L57.8 63.6C55.6 66.9 53 68 50 68C44.4 68 39.8 63.8 39 58L71 58C71 57 71 56 71 55C71 43.4 61.6 34 50 34ZM50 42C54 42 57.2 44.8 58.6 48.6L41.4 48.6C42.8 44.8 46 42 50 42Z" fill="#ffffff" />
    </svg>
  );
};

/* Mark + wordmark. Uses a custom uploaded logo when provided. */
interface LogoProps {
  size?: number;
  logoUrl?: string;
  showText?: boolean;
  className?: string;
}

const Logo = ({ size = 28, logoUrl, showText = true, className = '' }: LogoProps) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    {logoUrl ? (
      <img src={logoUrl} alt="Logo" style={{ width: size, height: size }} className="rounded-lg object-contain" />
    ) : (
      <EchoMark size={size} />
    )}
    {showText && (
      <span className="font-bold tracking-tight text-pri" style={{ fontSize: size * 0.68 }}>
        echo
      </span>
    )}
  </div>
);

export default Logo;
