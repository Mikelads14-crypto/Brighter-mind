import { useEffect, useMemo, useState } from 'react';
import { BACKGROUND_OPTIONS } from '../data/themes';
import { useApp } from '../context/AppContext';
import { ScenicArtwork } from './ScenicArtwork';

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

const STARS = [
  { left: '12%', top: '14%', size: 3 },
  { left: '24%', top: '8%', size: 2 },
  { left: '38%', top: '18%', size: 3 },
  { left: '51%', top: '11%', size: 2 },
  { left: '64%', top: '16%', size: 3 },
  { left: '78%', top: '9%', size: 2 },
  { left: '88%', top: '21%', size: 3 },
  { left: '17%', top: '34%', size: 2 },
  { left: '83%', top: '38%', size: 2 },
];

export function BackgroundLayer({ lightweight = false }: { lightweight?: boolean }) {
  const { user, previewBackgroundId, visualResolutionTier, isSuperAdmin } = useApp();
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const [slideOffset, setSlideOffset] = useState(0);

  const unlockedBgList = useMemo(() => {
    if (isSuperAdmin) return BACKGROUND_OPTIONS.map((b) => b.id);
    return user.unlockedBackgrounds.length > 0 ? user.unlockedBackgrounds : [user.activeBackground];
  }, [isSuperAdmin, user.activeBackground, user.unlockedBackgrounds]);

  useEffect(() => {
    if (!user.slideshowEnabled || unlockedBgList.length <= 1) {
      setSlideOffset(0);
      return;
    }
    const intervalMs = Math.max(5, Number(user.slideshowIntervalSec) || 20) * 1000;
    const handle = setInterval(() => {
      setSlideOffset((n) => n + 1);
    }, intervalMs);
    return () => clearInterval(handle);
  }, [unlockedBgList.length, user.slideshowEnabled, user.slideshowIntervalSec]);

  const effectiveBgId = useMemo(() => {
    if (previewBackgroundId) return previewBackgroundId;
    if (!user.slideshowEnabled || unlockedBgList.length <= 1) {
      return user.activeBackground;
    }
    const baseIdx = Math.max(0, unlockedBgList.indexOf(user.activeBackground));
    return unlockedBgList[(baseIdx + slideOffset) % unlockedBgList.length];
  }, [previewBackgroundId, slideOffset, unlockedBgList, user.activeBackground, user.slideshowEnabled]);

  const bgOption =
    BACKGROUND_OPTIONS.find((b) => b.id === effectiveBgId) || BACKGROUND_OPTIONS[0];
  useEffect(() => {
    setFailedPath(null);
  }, [bgOption.imagePath]);
  const showImage = Boolean(bgOption.imagePath && failedPath !== bgOption.imagePath);
  const isLight = user.colorMode === 'light';

  const backdropClass =
    visualResolutionTier === '5K'
      ? 'bm-5k-backdrop opacity-100'
      : visualResolutionTier === '4K'
        ? 'bm-4k-backdrop opacity-100'
        : visualResolutionTier === '1K'
          ? 'bm-1k-backdrop opacity-95'
          : 'opacity-95';

  const scrimVar =
    visualResolutionTier === '5K'
      ? 'var(--bm-scrim-ultra)'
      : visualResolutionTier === '4K'
        ? 'var(--bm-scrim-pro)'
        : visualResolutionTier === '1K'
          ? 'var(--bm-scrim-1k)'
          : 'var(--bm-scrim)';

  const isDefaultPurpleBackdrop = bgOption.id === 'purple-gold-geo';
  const isCleanGradient = bgOption.id === 'clean-surface';
  const useThemeGradientWash =
    isDefaultPurpleBackdrop && user.activeTheme !== 'purple-gold' && user.activeTheme !== 'blue-gold';
  const hasScenicScene = !isDefaultPurpleBackdrop && !isCleanGradient;

  if (lightweight) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{ background: 'var(--bm-gradient)' }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none transition-all duration-500"
      style={{
        background:
          isCleanGradient || useThemeGradientWash
            ? 'var(--bm-gradient)'
            : bgOption.fallbackGradient,
      }}
    >
      {showImage && bgOption.imagePath ? (
        <img
          src={bgOption.imagePath}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedPath(bgOption.imagePath)}
          className={`w-full h-full object-cover transition-all duration-700 ${backdropClass}`}
          style={
            useThemeGradientWash
              ? { opacity: isLight ? 0.14 : 0.24 }
              : undefined
          }
        />
      ) : hasScenicScene ? (
        <div className={`w-full h-full transition-all duration-700 ${backdropClass}`}>
          <ScenicArtwork bgId={bgOption.id} />
        </div>
      ) : null}

      {/* Active Theme Atmospheric Color-Grade — visibly transforms every photo backdrop to match the chosen theme */}
      {!isCleanGradient && (
        <>
          <div
            className="absolute inset-0 transition-all duration-500"
            style={{
              background: 'var(--bm-gradient)',
              opacity: useThemeGradientWash
                ? 0.86
                : showImage
                  ? isLight
                    ? 0.34
                    : 0.30
                  : hasScenicScene
                    ? isLight
                      ? 0.28
                      : 0.26
                    : 0.82,
            }}
          />
          {showImage && (
            <div
              className="absolute inset-0 transition-all duration-500"
              style={{
                background: 'var(--bm-gradient)',
                mixBlendMode: 'soft-light',
                opacity: isLight ? 0.58 : 0.72,
              }}
            />
          )}
        </>
      )}

      {/* Directional Skylight & Dynamic Theme Ambient Depth (accent + secondary) */}
      <div
        className="absolute inset-0 transition-all duration-500"
        style={{
          background: isLight
            ? 'radial-gradient(ellipse at 18% 12%, rgba(255,255,255,0.48) 0%, transparent 48%), radial-gradient(circle at 12% 18%, color-mix(in srgb, var(--bm-accent) 28%, transparent) 0%, transparent 48%), radial-gradient(circle at 86% 82%, color-mix(in srgb, var(--bm-secondary) 24%, transparent) 0%, transparent 50%)'
            : 'radial-gradient(ellipse at 20% 0%, rgba(255,255,255,0.08) 0%, transparent 42%), radial-gradient(circle at 14% 16%, color-mix(in srgb, var(--bm-accent) 34%, transparent) 0%, transparent 46%), radial-gradient(circle at 86% 78%, color-mix(in srgb, var(--bm-secondary) 28%, transparent) 0%, transparent 48%)',
          opacity: showImage ? (isLight ? 0.56 : 0.58) : hasScenicScene ? (isLight ? 0.52 : 0.56) : isLight ? 0.78 : 0.92,
        }}
      />

      {/* Subtle Photographic Micro-Grain (zero-network inline SVG data URI) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
          backgroundRepeat: 'repeat',
          opacity: isLight ? 0.025 : 0.032,
          mixBlendMode: isLight ? 'multiply' : 'overlay',
        }}
      />

      {/* Adaptive Scrim — crystal clarity for 1K Plus, 4K Pro & 5K Ultra accounts */}
      <div
        className="absolute inset-0 transition-all duration-500"
        style={{ background: scrimVar }}
      />

      {/* Optical Vignette & HDR Rim for 4K Pro & 5K Ultra */}
      {(visualResolutionTier === '4K' || visualResolutionTier === '5K') && (
        <div
          className="absolute inset-0"
          style={{
            background:
              visualResolutionTier === '5K'
                ? isLight
                  ? 'radial-gradient(ellipse at 50% 42%, transparent 68%, rgba(15, 23, 42, 0.08) 100%)'
                  : 'radial-gradient(ellipse at 50% 42%, rgba(255, 255, 255, 0.03) 0%, transparent 64%, rgba(4, 6, 16, 0.20) 100%)'
                : isLight
                  ? 'radial-gradient(ellipse at 50% 42%, transparent 62%, rgba(15, 23, 42, 0.12) 100%)'
                  : 'radial-gradient(ellipse at 50% 42%, transparent 58%, rgba(4, 6, 16, 0.28) 100%)',
          }}
        />
      )}

      {bgOption.hasStarEffect &&
        STARS.map((st, idx) => (
          <span
            key={`star-${idx}`}
            className="absolute rounded-full bg-white/80 animate-pulse"
            style={{
              left: st.left,
              top: st.top,
              width: `${st.size}px`,
              height: `${st.size}px`,
            }}
          />
        ))}

      {(bgOption.hasSnowEffect ||
        user.activeTheme === 'christmas' ||
        user.activeTheme === 'frost' ||
        user.activeTheme === 'glacier-cyan' ||
        user.activeTheme === 'arctic-mint') &&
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
