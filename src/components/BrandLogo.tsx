import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  showYear?: boolean;
  className?: string;
}

export function BrandLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bm27-shield" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="52%" stopColor="#0d2b6b" />
          <stop offset="100%" stopColor="#06132b" />
        </linearGradient>
        <linearGradient id="bm27-gold" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#f5c451" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="bm27-rim" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#f5c451" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#1e40af" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      {/* Rounded sapphire badge with crisp metallic rim */}
      <rect x="3" y="3" width="58" height="58" rx="16" fill="url(#bm27-shield)" stroke="url(#bm27-rim)" strokeWidth="2.5" />
      {/* Inner subtle geometric orbit arc */}
      <path d="M16 42 A19 19 0 0 1 46 18" stroke="#60a5fa" strokeOpacity="0.38" strokeWidth="1.6" strokeLinecap="round" />
      {/* Unique 4-point faceted mind-spark prism crest */}
      <path
        d="M32 11 L39.5 24.5 L53 32 L39.5 39.5 L32 53 L24.5 39.5 L11 32 L24.5 24.5 Z"
        fill="url(#bm27-gold)"
      />
      {/* Left/Right shadow facets for sharp 3D jewel clarity */}
      <path d="M32 11 L32 53 L24.5 39.5 L11 32 L24.5 24.5 Z" fill="#fef3c7" fillOpacity="0.24" />
      <path d="M32 21 L38 32 L32 43 L26 32 Z" fill="#06132b" />
      <circle cx="32" cy="32" r="3.4" fill="#60a5fa" />
      {/* Small horizon star dot */}
      <circle cx="46.5" cy="17.5" r="2.2" fill="#fde68a" />
    </svg>
  );
}

export function BrandLogo({ compact = false, showYear = true, className = '' }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <BrandLogoMark className={compact ? 'w-7 h-7 shrink-0' : 'w-8 h-8 sm:w-9 sm:h-9 shrink-0'} />
      <span className="inline-flex items-baseline gap-1.5 leading-none">
        <span
          className={`font-display font-extrabold tracking-tight ${compact ? 'text-base' : 'text-lg sm:text-xl'}`}
          style={{ color: 'var(--bm-text)' }}
        >
          Brighter Mind
        </span>
        {showYear && (
          <span
            className="font-mono-num text-[11px] sm:text-xs font-extrabold tracking-wider"
            style={{ color: 'var(--bm-accent)' }}
          >
            2027
          </span>
        )}
      </span>
    </span>
  );
}
