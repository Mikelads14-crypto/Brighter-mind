import { Coins, LogOut, ShieldAlert, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthPages } from './components/AuthPages';
import { ArenaView } from './components/ArenaView';
import { BackgroundLayer } from './components/BackgroundLayer';
import { DailyPage } from './components/DailyPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FriendsPage } from './components/FriendsPage';
import { HomePage } from './components/HomePage';
import { MobileBottomNav, TopHeader } from './components/Navigation';
import { OfflineIndicator } from './components/PWAControls';
import { ProfilePage } from './components/ProfilePage';
import { ShopPage } from './components/ShopPage';
import { SoloGamesView } from './components/SoloGamesView';
import { AppProvider, useApp } from './context/AppContext';

function AppShell() {
  const {
    user,
    activeTab,
    setActiveTab,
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
