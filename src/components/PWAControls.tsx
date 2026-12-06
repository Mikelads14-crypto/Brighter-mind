import { Download, Share, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`bm-control inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3.5 py-2 text-xs' : 'min-h-[48px] px-4 py-3 text-sm'
        }`}
      >
        {isIOS ? <Share className="w-4 h-4" /> : <Download className="w-4 h-4" />}
        <span>{isIOS ? 'Install on iOS' : 'Download Offline App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install BrightMind for offline play"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="bm-card-solid w-full max-w-sm rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold">
                {isIOS ? 'Install on iPhone / iPad' : 'Install for Offline Play'}
              </h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="bm-control min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-sm opacity-85 leading-relaxed">
                1. Tap the <strong>Share</strong> button in your Safari toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                3. Launch BrightMind anytime to play all solo games offline.
              </p>
            ) : (
              <p className="text-sm opacity-85 leading-relaxed">
                Open your browser menu (⋮ or address bar install icon) and select{' '}
                <strong>Install BrightMind</strong> or <strong>Add to Home screen</strong>. Once downloaded, all 10 solo 1,000-level games run offline; online multiplayer and cloud sync resume when reconnected.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="bm-btn-accent w-full min-h-[44px] rounded-xl text-sm font-bold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bm-card-solid fixed bottom-16 md:bottom-4 left-4 right-4 md:right-auto z-50 flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-xl"
    >
      <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
      <span>
        Offline Mode · Solo 1,000-level games & shop themes work offline; Arena and cloud sync pause until reconnected.
      </span>
    </div>
  );
}
