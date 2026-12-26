import {
  CalendarCheck2,
  Gamepad2,
  Home,
  ShieldCheck,
  ShoppingBag,
  Swords,
  User,
  Users,
} from 'lucide-react';
import { NotificationCenter } from './NotificationCenter';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';
import type { NavTab } from '../types/app';

const BASE_DESKTOP_LINKS: Array<{ id: NavTab; labelKey: string }> = [
  { id: 'home', labelKey: 'navHome' },
  { id: 'games', labelKey: 'navGames' },
  { id: 'daily', labelKey: 'navDaily' },
  { id: 'friends', labelKey: 'navFriends' },
  { id: 'arena', labelKey: 'navArena' },
  { id: 'shop', labelKey: 'navShop' },
];

export function TopHeader() {
  const { activeTab, setActiveTab, user, isAdmin, friendships, incomingFrostGifts, t } = useApp();

  const pendingFriendsBadge =
    friendships.filter((f) => f.status === 'pending' && f.recipientUid === user.uid).length +
    incomingFrostGifts.filter((g) => g.status === 'pending').length;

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
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {links.map((item) => {
            const active = activeTab === item.id;
            const showFriendsCount = item.id === 'friends' && pendingFriendsBadge > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'underline decoration-2 underline-offset-8 font-bold'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{
                  color: 'var(--bm-text)',
                  ...(active ? { textDecorationColor: 'var(--bm-accent)' } : {}),
                }}
              >
                <span>{t(item.labelKey)}</span>
                {showFriendsCount && (
                  <span
                    className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-num font-extrabold inline-flex items-center justify-center"
                    style={{ backgroundColor: 'var(--bm-accent)', color: 'var(--bm-accent-fg)' }}
                  >
                    {pendingFriendsBadge > 9 ? '9+' : pendingFriendsBadge}
                  </span>
                )}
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
  const { activeTab, setActiveTab, isAdmin, user, friendships, incomingFrostGifts, t } = useApp();
  const pendingFriendsBadge =
    friendships.filter((f) => f.status === 'pending' && f.recipientUid === user.uid).length +
    incomingFrostGifts.filter((g) => g.status === 'pending').length;

  const tabs: Array<{ id: NavTab; labelKey: string; icon: typeof Home }> = isAdmin
    ? [
        { id: 'home', labelKey: 'navHome', icon: Home },
        { id: 'games', labelKey: 'navGames', icon: Gamepad2 },
        { id: 'friends', labelKey: 'navFriends', icon: Users },
        { id: 'arena', labelKey: 'navArena', icon: Swords },
        { id: 'shop', labelKey: 'navShop', icon: ShoppingBag },
        { id: 'profile', labelKey: 'navProfile', icon: User },
        { id: 'admin', labelKey: 'navAdmin', icon: ShieldCheck },
      ]
    : [
        { id: 'home', labelKey: 'navHome', icon: Home },
        { id: 'games', labelKey: 'navGames', icon: Gamepad2 },
        { id: 'daily', labelKey: 'navDaily', icon: CalendarCheck2 },
        { id: 'friends', labelKey: 'navFriends', icon: Users },
        { id: 'arena', labelKey: 'navArena', icon: Swords },
        { id: 'shop', labelKey: 'navShop', icon: ShoppingBag },
        { id: 'profile', labelKey: 'navProfile', icon: User },
      ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="bm-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t backdrop-blur-md grid grid-cols-7 items-center"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        const showFriendsCount = tab.id === 'friends' && pendingFriendsBadge > 0;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className="h-full relative flex flex-col items-center justify-center gap-0.5 cursor-pointer px-0.5"
            style={active ? { color: 'var(--bm-accent)' } : { color: 'var(--bm-muted)' }}
          >
            <span className="relative">
              <Icon className="w-[18px] h-[18px]" />
              {showFriendsCount && (
                <span
                  className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full text-[9px] font-mono-num font-extrabold flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bm-accent)', color: 'var(--bm-accent-fg)' }}
                >
                  {pendingFriendsBadge > 9 ? '9+' : pendingFriendsBadge}
                </span>
              )}
            </span>
            <span className="text-[9.5px] font-medium tracking-tight truncate max-w-full">
              {t(tab.labelKey)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
