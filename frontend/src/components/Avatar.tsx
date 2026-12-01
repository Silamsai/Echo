import { useState } from 'react';
import { avatarColors, avatarInitial } from '../utils/avatar';

interface AvatarProps {
  /** The person's (or group's) photo; when empty or broken, the first letter of `name` is shown. */
  src?: string | null;
  name?: string;
  sizeClass?: string;
  borderRadiusClass?: string;
  isOnline?: boolean;
  onClick?: () => void;
  className?: string;
}

const Avatar = ({
  src,
  name,
  sizeClass = 'w-9 h-9',
  borderRadiusClass = 'rounded-full',
  isOnline,
  onClick,
  className = '',
}: AvatarProps) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const photo = src && String(src).trim() ? String(src).trim() : '';
  const showPhoto = !!photo && failedSrc !== photo;

  return (
    <div
      className={`relative flex-shrink-0 ${sizeClass} ${onClick ? 'cursor-pointer' : ''} ${className}`}
      onClick={onClick}
    >
      {showPhoto ? (
        <img
          src={photo}
          alt={name || 'Avatar'}
          className={`w-full h-full ${borderRadiusClass} object-cover bg-panel`}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(photo)}
        />
      ) : (
        <svg
          viewBox="0 0 40 40"
          className={`w-full h-full ${borderRadiusClass} overflow-hidden`}
          role="img"
          aria-label={name || 'Avatar'}
        >
          <rect width="40" height="40" fill={avatarColors(name).background} />
          <text
            x="20"
            y="21"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="17"
            fontWeight="600"
            fill={avatarColors(name).color}
            fontFamily="inherit"
          >
            {avatarInitial(name)}
          </text>
        </svg>
      )}
      {isOnline && (
        <span
          className="absolute bottom-0 right-0 w-[30%] h-[30%] min-w-2.5 min-h-2.5 max-w-3 max-h-3 rounded-full"
          style={{ background: 'var(--online)', boxShadow: '0 0 0 2px var(--bg-sidebar)' }}
          aria-label="Online"
        />
      )}
    </div>
  );
};

export default Avatar;
