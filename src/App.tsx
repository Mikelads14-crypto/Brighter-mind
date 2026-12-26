import { Coins, Eye, LogOut, ShieldAlert, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthPages } from './components/AuthPages';
import { ArenaView } from './components/ArenaView';
import { BackgroundLayer } from './components/BackgroundLayer';
import { DailyPage } from './components/DailyPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirstTimerTutorial } from './components/FirstTimerTutorial';
import { FriendsPage } from './components/FriendsPage';
import { HomePage } from './components/HomePage';
import { MobileBottomNav, TopHeader } from './components/Navigation';
import { OfflineIndicator } from './components/PWAControls';
import { ProfilePage } from './components/ProfilePage';
import { ShopPage } from './components/ShopPage';
import { SoloGamesView } from './components/SoloGamesView';
import { AppProvider, useApp } from './context/AppContext';
import { BACKGROUND_OPTIONS } from './data/themes';

function AppShell() {
  const {
    user,
    activeTab,
    setActiveTab,
    isGameFullscreen,
    previewBackgroundId,
    setPreviewBackgroundId,
    selectOrUnlockBackground,
    isSuperAdmin,
    adminDailyClaimNotice,
    dismissAdminDailyNotice,
    logOut,
  } = useApp();

  if (user.accountStopped) {
    return (
      <div className="min-h-screen flex flex-col relative isolate overflow-x-clip">
        <BackgroundLayer />
        <main className="relative z-10 flex-1 flex items-center justify-center px-3 sm:px-4 py-10 sm:py-12">
          <div className="bm-card-solid w-full max-w-md rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bm-well flex items-center justify-center">
              <ShieldAlert className="w-7 h-7" style={{ color: 'var(--bm-danger-color)' }} />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-extrabold">Account Stopped</h1>
              <p className="text-sm opacity-80 leading-relaxed">
                This BrightMind account ({user.email || user.displayName}) has been stopped by an administrator. Gameplay, cloud saves, and shop actions are disabled while stopped.
              </p>
            </div>
            <button
              type="button"
              onClick={logOut}
              className="bm-btn-accent w-full min-h-[48px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </div>
        </main>
        <OfflineIndicator />
      </div>
    );
  }

  if (isGameFullscreen) {
    return (
      <div className="min-h-[100dvh] h-[100dvh] w-full relative isolate overflow-hidden">
        <BackgroundLayer lightweight />
        <SoloGamesView />
        <FirstTimerTutorial />
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative isolate overflow-x-clip">
      <BackgroundLayer />
      <TopHeader />

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-10 overflow-x-clip">
        {adminDailyClaimNotice && (
          <div
            role="status"
            className="bm-card-solid mb-6 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <Coins className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
              <span>{adminDailyClaimNotice}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss daily admin notice"
              onClick={dismissAdminDailyNotice}
              className="bm-control min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'home' && <HomePage />}
        {activeTab === 'games' && <SoloGamesView />}
        {activeTab === 'daily' && <DailyPage />}
        {activeTab === 'friends' && <FriendsPage />}
        {activeTab === 'arena' && <ArenaView />}
        {activeTab === 'shop' && <ShopPage />}
        {activeTab === 'profile' && <ProfilePage />}
        {activeTab === 'login' && <AuthPages mode="login" />}
        {activeTab === 'signup' && <AuthPages mode="signup" />}
        {activeTab === 'admin' && <AdminDashboard />}
      </main>

      <footer className="relative z-10 border-t bm-border-hairline py-5 px-4 sm:px-6 pb-24 md:pb-6 text-xs opacity-80">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span>BrightMind</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold">Endorsed by Frost Studios</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('signup')}
              className="min-h-[36px] py-1 hover:opacity-100 underline underline-offset-4 cursor-pointer"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className="min-h-[36px] py-1 hover:opacity-100 underline underline-offset-4 cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="min-h-[36px] py-1 hover:opacity-100 underline underline-offset-4 cursor-pointer"
            >
              Shop Themes, Scenes & 3D Runners
            </button>
          </div>
        </div>
      </footer>

      {previewBackgroundId && (() => {
        const previewBg = BACKGROUND_OPTIONS.find((b) => b.id === previewBackgroundId);
        if (!previewBg) return null;
        const isFree =
          previewBg.priceCoins <= 0 && previewBg.priceGems <= 0 && previewBg.priceFrostCoins <= 0;
        const unlocked =
          isSuperAdmin || isFree || user.unlockedBackgrounds.includes(previewBg.id);
        return (
          <div
            role="region"
            aria-label="Live background scene preview"
            className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-xl bm-card-solid rounded-2xl px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Eye className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
              <div className="min-w-0 text-xs">
                <p className="font-bold truncate">Previewing: {previewBg.name}</p>
                <p className="opacity-75 truncate">
                  {unlocked
                    ? 'Ready to equip anytime'
                    : `Unlock for ${previewBg.priceCoins} Coins · ${previewBg.priceGems} Gems · ${previewBg.priceFrostCoins} Frost`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {unlocked ? (
                <button
                  type="button"
                  onClick={() => void selectOrUnlockBackground(previewBg.id, 'coins')}
                  className="bm-btn-accent min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Equip Scene
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewBackgroundId(null);
                    setActiveTab('shop');
                  }}
                  className="bm-btn-accent min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Open in Shop
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewBackgroundId(null)}
                className="bm-control min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Exit Preview
              </button>
            </div>
          </div>
        );
      })()}

      <FirstTimerTutorial />
      <MobileBottomNav />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
