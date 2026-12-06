import { useState } from 'react';

export interface AvatarPreset {
  id: string;
  label: string;
  bg: string;
  accent: string;
  symbol: 'owl' | 'jack' | 'tower' | 'sun' | 'mountain' | 'crown' | 'fox' | 'whale' | 'dragon' | 'santa';
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'avatar:frost-owl', label: 'Frost Owl', bg: '#0284c7', accent: '#e0f2fe', symbol: 'owl' },
  { id: 'avatar:halloween-jack', label: 'Pumpkin Jack', bg: '#ea580c', accent: '#fef08a', symbol: 'jack' },
  { id: 'avatar:paris-traveler', label: 'Paris Spark', bg: '#4f46e5', accent: '#fde047', symbol: 'tower' },
  { id: 'avatar:santorini-sun', label: 'Aegean Sun', bg: '#0369a1', accent: '#bae6fd', symbol: 'sun' },
  { id: 'avatar:machu-condor', label: 'Andean Peak', bg: '#047857', accent: '#a7f3d0', symbol: 'mountain' },
  { id: 'avatar:crown-gold', label: 'Royal Crown', bg: '#6d28d9', accent: '#facc15', symbol: 'crown' },
  { id: 'avatar:cyber-fox', label: 'Clever Fox', bg: '#be185d', accent: '#fbcfe8', symbol: 'fox' },
  { id: 'avatar:ocean-whale', label: 'Ocean Wave', bg: '#0f766e', accent: '#99f6e4', symbol: 'whale' },
  { id: 'avatar:emerald-dragon', label: 'Aurora Gem', bg: '#065f46', accent: '#6ee7b7', symbol: 'dragon' },
  { id: 'avatar:santa-hat', label: 'Holiday Star', bg: '#b91c1c', accent: '#fef08a', symbol: 'santa' },
];

export function isSafeAvatarUrl(src?: string | null): boolean {
  if (!src || typeof src !== 'string') return false;
  if (/^\/api\/avatars\/[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(src)) return true;
  if (src.startsWith('https://')) return true;
  return false;
}

function PresetGraphic({ preset }: { preset: AvatarPreset }) {
  const { bg, accent, symbol } = preset;
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
      <rect width="64" height="64" fill={bg} />
      <circle cx="32" cy="32" r="24" fill="rgba(255,255,255,0.12)" />
      {symbol === 'owl' && (
        <g fill={accent}>
          <ellipse cx="32" cy="36" rx="14" ry="15" />
          <circle cx="26" cy="29" r="5.5" fill={bg} />
          <circle cx="38" cy="29" r="5.5" fill={bg} />
          <circle cx="26" cy="29" r="2.2" fill={accent} />
          <circle cx="38" cy="29" r="2.2" fill={accent} />
          <polygon points="32,33 29,38 35,38" fill="#f59e0b" />
        </g>
      )}
      {symbol === 'jack' && (
        <g>
          <path d="M30 14h4v7h-4z" fill="#65a30d" />
          <ellipse cx="32" cy="36" rx="17" ry="14" fill={accent} />
          <polygon points="24,33 28,28 30,33" fill={bg} />
          <polygon points="34,33 36,28 40,33" fill={bg} />
          <path d="M23 41q9 6 18 0" stroke={bg} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {symbol === 'tower' && (
        <g fill={accent}>
          <polygon points="32,10 36,26 42,50 36,50 34,42 30,42 28,50 22,50 28,26" />
          <rect x="25" y="31" width="14" height="2.5" rx="1" />
        </g>
      )}
      {symbol === 'sun' && (
        <g fill={accent}>
          <circle cx="32" cy="32" r="10" />
          <path d="M32 12v6M32 46v6M12 32h6M46 32h6M18 18l4 4M42 42l4 4M46 18l-4 4M22 42l-4 4" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {symbol === 'mountain' && (
        <g fill={accent}>
          <polygon points="12,48 28,20 44,48" />
          <polygon points="28,48 40,26 52,48" fillOpacity="0.8" />
          <polygon points="28,20 23,29 28,27 33,29" fill="#ffffff" />
        </g>
      )}
      {symbol === 'crown' && (
        <g fill={accent}>
          <polygon points="14,44 18,22 28,32 32,18 36,32 46,22 50,44" />
          <rect x="14" y="45" width="36" height="4" rx="2" />
        </g>
      )}
      {symbol === 'fox' && (
        <g fill={accent}>
          <polygon points="16,18 27,26 20,38" />
          <polygon points="48,18 37,26 44,38" />
          <polygon points="19,28 45,28 32,48" />
          <circle cx="27" cy="33" r="2" fill={bg} />
          <circle cx="37" cy="33" r="2" fill={bg} />
        </g>
      )}
      {symbol === 'whale' && (
        <g fill={accent}>
          <path d="M14 38c4-11 22-14 32-6 4 3 6-4 8-7-1 8-4 14-10 17-10 4-24 3-30-4z" />
          <circle cx="24" cy="34" r="2" fill={bg} />
        </g>
      )}
      {symbol === 'dragon' && (
        <g fill={accent}>
          <polygon points="32,12 48,32 32,52 16,32" />
          <polygon points="32,20 41,32 32,44 23,32" fill={bg} fillOpacity="0.35" />
        </g>
      )}
      {symbol === 'santa' && (
        <g fill={accent}>
          <polygon points="32,12 37,25 51,25 40,33 44,47 32,39 20,47 24,33 13,25 27,25" />
        </g>
      )}
    </svg>
  );
}

export function PlayerAvatar({
  profilePicture,
  displayName,
  size = 'md',
  className = '',
}: {
  profilePicture?: string;
  displayName: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'xs'
      ? 'w-6 h-6 text-[10px]'
      : size === 'sm'
        ? 'w-8 h-8 text-xs'
        : size === 'md'
          ? 'w-10 h-10 text-sm'
          : size === 'lg'
            ? 'w-14 h-14 text-lg'
            : 'w-20 h-20 text-2xl';

  const preset = profilePicture?.startsWith('avatar:')
    ? AVATAR_PRESETS.find((p) => p.id === profilePicture)
    : undefined;

  const canRenderImg = !preset && !imgFailed && isSafeAvatarUrl(profilePicture);
  const initials = (displayName || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'P';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 font-display font-bold border bm-border-hairline select-none ${dims} ${className}`}
      style={!preset && !canRenderImg ? { backgroundColor: 'var(--bm-accent)', color: 'var(--bm-accent-fg)' } : undefined}
    >
      {preset ? (
        <PresetGraphic preset={preset} />
      ) : canRenderImg && profilePicture ? (
        <img
          src={profilePicture}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  );
}
