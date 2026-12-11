import React from 'react';
import { useStore } from '../context/StoreContext.tsx';

interface MihasLogoProps {
  variant?: 'dark' | 'light';
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const MihasLogo: React.FC<MihasLogoProps> = ({
  variant = 'dark',
  showTagline = false,
  size = 'md',
  className = '',
}) => {
  const { settings } = useStore();
  const brandName = settings?.websiteName || 'MIHAS';
  const taglineText = settings?.tagline || 'HERITAGE IN EVERY THREAD';
  const customLogo = settings?.logoUrl && settings.logoUrl !== '/mihas-crest' ? settings.logoUrl : null;

  const primaryFill = variant === 'light' ? '#FBF9F4' : settings?.cms?.primaryColor || '#113224';
  const goldAccent = variant === 'light' ? '#E2C483' : settings?.cms?.accentColor || '#C5A059';
  const subText = variant === 'light' ? 'text-[#E2C483]' : 'text-[#9C7934]';
  const mainText = variant === 'light' ? 'text-[#FBF9F4]' : 'text-[#113224]';

  const dimensions = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
  const wordSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <div className={`inline-flex items-center gap-3 select-none shrink-0 ${className}`}>
      {customLogo ? (
        <img
          src={customLogo}
          alt={brandName}
          referrerPolicy="no-referrer"
          className={`${dimensions} object-contain shrink-0`}
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`${dimensions} shrink-0`}
          aria-hidden="true"
        >
          <rect
            x="3"
            y="3"
            width="58"
            height="58"
            rx="2"
            stroke={goldAccent}
            strokeWidth="2.2"
            fill={variant === 'light' ? '#0B2319' : primaryFill}
          />
          <rect
            x="8"
            y="8"
            width="48"
            height="48"
            rx="1"
            stroke={goldAccent}
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <path
            d="M16 45V19L32 34L48 19V45"
            stroke="#FBF9F4"
            strokeWidth="3.2"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          <path
            d="M23 45V28L32 37L41 28V45"
            stroke={goldAccent}
            strokeWidth="1.6"
            strokeLinecap="square"
          />
          <circle cx="32" cy="14.5" r="2" fill={goldAccent} />
        </svg>
      )}

      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-[0.22em] whitespace-nowrap ${wordSize} ${mainText}`}
          style={{ color: variant === 'dark' ? primaryFill : undefined }}
        >
          {brandName}
        </span>
        {showTagline && (
          <span className={`text-[9px] font-semibold tracking-[0.28em] mt-1 whitespace-nowrap ${subText}`}>
            {taglineText}
          </span>
        )}
      </div>
    </div>
  );
};
