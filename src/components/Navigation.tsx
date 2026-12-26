import {
  CalendarCheck2,
  Coins,
  Gamepad2,
  Gem,
  HelpCircle,
  Home,
  Moon,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Sun,
  Swords,
  User,
  Users,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { NotificationCenter } from './NotificationCenter';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';
import type { NavTab } from '../types/app';

const BASE_RAIL_LINKS: Array<{ id: NavTab; labelKey: string; icon: typeof Home }> = [
  { id: 'home', labelKey: 'navHome', icon: Home },
  { id: 'games', labelKey: 'navGames', icon: Gamepad2 },
  { id: 'daily', labelKey: 'navDaily', icon: CalendarCheck2 },
  { id: 'friends', labelKey: 'navFriends', icon: Users },
  { id: 'arena', labelKey: 'navArena', icon: Swords },
  { id: 'shop', labelKey: 'navShop', icon: ShoppingBag },
  { id: 'profile', labelKey: 'navProfile', icon: User },
];

/**
 * 2027 Desktop Left Command Rail — replaces the 2026 top horizontal header on lg+ viewports
 */
export function DesktopCommandRail() {
  const {
    activeTab,
    setActiveTab,
    user,
    isAdmin,
    effectiveTier,
    friendships,
    incomingFrostGifts,
    toggleColorMode,
    openTutorial,
    t,
  } = useApp();

  const pendingFriendsBadge =
    friendships.filter((f) => f.status === 'pending' && f.recipientUid === user.uid).length +
    incomingFrostGifts.filter((g) => g.status === 'pending').length;

  const links = isAdmin
    ? [...BASE_RAIL_LINKS, { id: 'admin' as NavTab, labelKey: 'navAdmin', icon: ShieldCheck }]
    : BASE_RAIL_LINKS;

  const level = Math.floor(user.xp / 250) + 1;

  return (
    <aside
      aria-label="Primary Navigation"
      className="bm-rail hidden lg:flex lg:flex-col lg:w-[232px] lg:shrink-0 sticky top-0 h-screen z-30 backdrop-blur-md"
    >
      {/* Brand Header */}
      <div className="px-5 h-16 flex items-center justify-between gap-2 border-b bm-border-hairline shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          aria-label="Brighter Mind 2027 Home"
          className="whitespace-nowrap shrink-0 cursor-pointer transition hover:opacity-90"
        >
          <BrandLogo compact />
        </button>
        <NotificationCenter />
      </div>

      {/* Vertical Command Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {links.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showFriendsCount = item.id === 'friends' && pendingFriendsBadge > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full relative flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-[13px] transition cursor-pointer ${
                active ? 'font-bold' : 'font-medium opacity-70 hover:opacity-100'
              }`}
              style={
                active
                  ? {
                      backgroundColor: 'color-mix(in srgb, var(--bm-accent) 13%, transparent)',
                      color: 'var(--bm-text)',
                    }
                  : { color: 'var(--bm-text)' }
              }
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon
                  className="w-4 h-4 shrink-0"
                  style={active ? { color: 'var(--bm-accent)' } : undefined}
                />
                <span className="truncate">{t(item.labelKey)}</span>
              </span>
              {showFriendsCount ? (
                <span
                  className="min-w-[18px] h-[18px] px-1 rounded-sm text-[10px] font-mono-num font-extrabold inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--bm-accent)', color: 'var(--bm-accent-fg)' }}
                >
                  {pendingFriendsBadge > 9 ? '9+' : pendingFriendsBadge}
                </span>
              ) : active ? (
                <span
                  className="w-1.5 h-4 rounded-sm shrink-0"
                  style={{ backgroundColor: 'var(--bm-accent)' }}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Bottom Dock: Wallet Readout + Utilities + Account */}
      <div className="px-4 py-4 border-t bm-border-hairline space-y-3 shrink-0">
        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-num font-bold">
          <div className="bm-well px-2 py-1.5 flex items-center justify-center gap-1" title="Coins">
            <Coins className="w-3 h-3 shrink-0" style={{ color: 'var(--bm-coin-color)' }} />
            <span className="truncate">{user.coins >= 10000 ? `${Math.floor(user.coins / 1000)}k` : user.coins}</span>
          </div>
          <div className="bm-well px-2 py-1.5 flex items-center justify-center gap-1" title="Gems">
            <Gem className="w-3 h-3 shrink-0" style={{ color: 'var(--bm-gem-color)' }} />
            <span className="truncate">{user.gems}</span>
          </div>
          <div className="bm-well px-2 py-1.5 flex items-center justify-center gap-1" title="Frost Coins">
            <Snowflake className="w-3 h-3 shrink-0" style={{ color: 'var(--bm-frost-color)' }} />
            <span className="truncate">{user.frostCoins ?? 0}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleColorMode(user.colorMode === 'light' ? 'dark' : 'light')}
            className="bm-control flex-1 h-9 px-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            aria-label="Toggle Light or Dark Mode"
          >
            {user.colorMode === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={openTutorial}
            className="bm-control h-9 w-9 inline-flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Open Tutorial"
            title="Tutorial"
          >
            <HelpCircle className="w-3.5 h-3.5" style={{ color: 'var(--bm-accent)' }} />
          </button>
        </div>

        {user.authProvider === 'guest' ? (
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'login' ? 'signup' : 'login')}
            className="bm-btn-accent w-full h-10 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {activeTab === 'login' ? t('signUp') : t('logIn')}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="bm-control w-full px-2.5 py-2 flex items-center gap-2.5 text-left cursor-pointer"
          >
            <PlayerAvatar
              profilePicture={user.profilePicture}
              displayName={user.displayName}
              size="xs"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold truncate leading-tight">{user.displayName}</span>
              <span className="block text-[11px] opacity-65 font-mono-num leading-tight">
                Lv.{level} · {effectiveTier}
              </span>
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}

/**
 * Slim Mobile/Tablet Header (< lg) — compact 52px bar preserving <=15% sticky budget
 */
export function TopHeader() {
  const { activeTab, setActiveTab, user, t } = useApp();

  return (
    <header className="bm-header lg:hidden sticky top-0 z-30 border-b backdrop-blur-md">
      <div className="px-3 sm:px-5 h-[52px] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          aria-label="Brighter Mind 2027 Home"
          className="whitespace-nowrap shrink-0 cursor-pointer transition hover:opacity-95"
        >
          <BrandLogo compact />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <NotificationCenter />
          {user.authProvider === 'guest' ? (
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'login' ? 'signup' : 'login')}
              className="bm-btn-accent px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
            >
              {activeTab === 'login' ? t('signUp') : t('logIn')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="bm-control px-2 py-1 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] max-w-[132px] inline-flex items-center gap-1.5"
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
      className="bm-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(3.4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t backdrop-blur-md grid grid-cols-7 items-center"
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
            {active && (
              <span
                className="absolute top-0 inset-x-3 h-[2px]"
                style={{ backgroundColor: 'var(--bm-accent)' }}
                aria-hidden="true"
              />
            )}
            <span className="relative">
              <Icon className="w-[17px] h-[17px]" />
              {showFriendsCount && (
                <span
                  className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-sm text-[9px] font-mono-num font-extrabold flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bm-accent)', color: 'var(--bm-accent-fg)' }}
                >
                  {pendingFriendsBadge > 9 ? '9+' : pendingFriendsBadge}
                </span>
              )}
            </span>
            <span className="text-[9.5px] font-semibold tracking-tight truncate max-w-full">
              {t(tab.labelKey)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
