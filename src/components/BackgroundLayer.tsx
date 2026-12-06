import { useState } from 'react';
import { BACKGROUND_OPTIONS } from '../data/themes';
import { useApp } from '../context/AppContext';

const SNOWFLAKES = [
  { left: '8%', size: 6, duration: 9, delay: 0 },
  { left: '19%', size: 4, duration: 12, delay: 1.5 },
  { left: '31%', size: 7, duration: 10, delay: 0.6 },
  { left: '44%', size: 5, duration: 13, delay: 2.2 },
  { left: '57%', size: 6, duration: 9.5, delay: 0.9 },
  { left: '68%', size: 4, duration: 11.5, delay: 3.1 },
  { left: '79%', size: 7, duration: 10.5, delay: 1.1 },
  { left: '91%', size: 5, duration: 12.5, delay: 2.7 },
];

export function BackgroundLayer() {
  const { user, isAdmin } = useApp();
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const bgOption =
    BACKGROUND_OPTIONS.find((b) => b.id === user.activeBackground) || BACKGROUND_OPTIONS[0];
  const showImage = Boolean(bgOption.imagePath && failedPath !== bgOption.imagePath);
  const isProVisual = Boolean(user.isPro || isAdmin);
  const isLight = user.colorMode === 'light';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none"
      style={{ background: bgOption.fallbackGradient }}
    >
      {showImage && bgOption.imagePath && (
        <img
          src={bgOption.imagePath}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailedPath(bgOption.imagePath)}
          className={`w-full h-full object-cover transition-all duration-500 ${
            isProVisual ? 'bm-4k-backdrop opacity-100' : 'opacity-90'
          }`}
        />
      )}

      {/* Adaptive Scrim — lighter & crystal-clear for Pro 4K accounts */}
      <div
        className="absolute inset-0 transition-all duration-300"
        style={{
          background: isProVisual ? 'var(--bm-scrim-pro)' : 'var(--bm-scrim)',
        }}
      />

      {/* Subtle 4K Optical Vignette & Specular Rim for Pro Accounts */}
      {isProVisual && (
        <div
          className="absolute inset-0"
          style={{
            background: isLight
              ? 'radial-gradient(ellipse at 50% 42%, transparent 60%, rgba(15, 23, 42, 0.14) 100%)'
              : 'radial-gradient(ellipse at 50% 42%, transparent 56%, rgba(4, 6, 16, 0.34) 100%)',
          }}
        />
      )}

      {(bgOption.hasSnowEffect ||
        user.activeTheme === 'christmas' ||
        user.activeTheme === 'frost') &&
        SNOWFLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="snowflake absolute top-0 rounded-full bg-white/85 shadow-sm"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
            }}
          />
        ))}
    </div>
  );
}
