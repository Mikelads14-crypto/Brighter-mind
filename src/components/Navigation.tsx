import {
  CalendarCheck2,
  Gamepad2,
  Home,
  ShieldCheck,
  ShoppingBag,
  Swords,
  User,
} from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';
import type { NavTab } from '../types/app';

const BASE_DESKTOP_LINKS: Array<{ id: NavTab; labelKey: string }> = [
  { id: 'home', labelKey: 'navHome' },
  { id: 'games', labelKey: 'navGames' },
  { id: 'daily', labelKey: 'navDaily' },
  { id: 'arena', labelKey: 'navArena' },
  { id: 'shop', labelKey: 'navShop' },
];

export function TopHeader() {
  const { activeTab, setActiveTab, user, isAdmin, t } = useApp();

  const links = isAdmin
    ? [...BASE_DESKTOP_LINKS, { id: 'admin' as NavTab, labelKey: 'navAdmin' }]
    : BASE_DESKTOP_LINKS;

  return (
    <header className="bm-header sticky top-0 z-30 border-b backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          style={{ color: 'var(--bm-text)' }}
        >
          {t('brand')}
        </button>

        {/* Zone 2: Concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {links.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition cursor-pointer ${
                  active
                    ? 'underline decoration-2 underline-offset-8 font-bold'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{
                  color: 'var(--bm-text)',
                  ...(active ? { textDecorationColor: 'var(--bm-accent)' } : {}),
                }}
              >
                {t(item.labelKey)}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Notifications + Primary Account Action */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationCenter />
          {user.authProvider === 'guest' ? (
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'login' ? 'signup' : 'login')}
              className="bm-btn-accent px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              {activeTab === 'login' ? t('signUp') : t('logIn')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="bm-btn-accent px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] max-w-[140px] sm:max-w-[175px] inline-flex items-center gap-2"
            >
              <PlayerAvatar
                profilePicture={user.profilePicture}
                displayName={user.displayName}
                size="xs"
              />
              <span className="truncate">{user.displayName}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function MobileBottomNav() {
  const { activeTab, setActiveTab, isAdmin, t } = useApp();
  const tabs: Array<{ id: NavTab; labelKey: string; icon: typeof Home }> = isAdmin
    ? [
        { id: 'home', labelKey: 'navHome', icon: Home },
        { id: 'games', labelKey: 'navGames', icon: Gamepad2 },
        { id: 'arena', labelKey: 'navArena', icon: Swords },
        { id: 'shop', labelKey: 'navShop', icon: ShoppingBag },
        { id: 'profile', labelKey: 'navProfile', icon: User },
        { id: 'admin', labelKey: 'navAdmin', icon: ShieldCheck },
      ]
    : [
        { id: 'home', labelKey: 'navHome', icon: Home },
        { id: 'games', labelKey: 'navGames', icon: Gamepad2 },
        { id: 'daily', labelKey: 'navDaily', icon: CalendarCheck2 },
        { id: 'arena', labelKey: 'navArena', icon: Swords },
        { id: 'shop', labelKey: 'navShop', icon: ShoppingBag },
        { id: 'profile', labelKey: 'navProfile', icon: User },
      ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="bm-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t backdrop-blur-md grid grid-cols-6 items-center"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className="h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            style={active ? { color: 'var(--bm-accent)' } : { color: 'var(--bm-muted)' }}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-medium tracking-tight">{t(tab.labelKey)}</span>
          </button>
        );
      })}
    </nav>
  );
}
