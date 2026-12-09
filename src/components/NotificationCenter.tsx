import {
  Bell,
  CheckCheck,
  Crown,
  Gift,
  MessageSquare,
  Snowflake,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { NotificationType, UserNotification } from '../types/app';

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'arena_invite':
      return Swords;
    case 'tier':
      return Crown;
    case 'milestone':
      return Sparkles;
    case 'reward':
      return Gift;
    case 'friend_request':
      return Users;
    case 'friend_message':
      return MessageSquare;
    case 'frost_gift':
      return Snowflake;
    default:
      return Bell;
  }
}

export function NotificationCenter() {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    dismissNotification,
    setActiveTab,
  } = useApp();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleJoinRoom = (item: UserNotification) => {
    if (item.roomCode) {
      try {
        sessionStorage.setItem('brightmind_pending_room', item.roomCode);
      } catch {
        // Ignore storage errors
      }
    }
    if (!item.read) {
      void markNotificationAsRead(item.id);
    }
    setOpen(false);
    setActiveTab('arena');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadNotificationCount > 0
            ? `Notifications (${unreadNotificationCount} unread)`
            : 'Notifications'
        }
        aria-expanded={open}
        className="bm-control relative min-h-[40px] min-w-[40px] px-2.5 rounded-xl inline-flex items-center justify-center cursor-pointer transition hover:opacity-95"
      >
        <Bell className="w-4 h-4" />
        {unreadNotificationCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-num font-extrabold flex items-center justify-center shadow-sm"
            style={{
              backgroundColor: 'var(--bm-accent)',
              color: '#0f0a1a',
            }}
          >
            {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="bm-card-solid fixed sm:absolute right-3 sm:right-0 top-16 sm:top-12 w-[calc(100vw-1.5rem)] sm:w-96 max-h-[75vh] rounded-2xl shadow-2xl border bm-border-hairline flex flex-col overflow-hidden z-50"
        >
          <div className="px-4 py-3 border-b bm-border-hairline flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
              <h2 className="font-display text-sm font-bold">Notifications</h2>
              {unreadNotificationCount > 0 && (
                <span className="text-[11px] font-mono-num opacity-75">
                  ({unreadNotificationCount} unread)
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsAsRead()}
                  className="bm-control min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="bm-control min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto divide-y bm-border-hairline flex-1">
            {notifications.length === 0 ? (
              <div className="px-5 py-8 text-center space-y-1.5">
                <Bell className="w-6 h-6 mx-auto opacity-45" />
                <p className="text-xs font-semibold opacity-80">No notifications yet</p>
                <p className="text-[11px] opacity-60">
                  Rewards, level-ups, tier upgrades, and Arena invites appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const Icon = getNotificationIcon(item.type);
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!item.read) void markNotificationAsRead(item.id);
                      if (
                        item.type === 'friend_request' ||
                        item.type === 'friend_message' ||
                        item.type === 'frost_gift'
                      ) {
                        setOpen(false);
                        setActiveTab('friends');
                      }
                    }}
                    className={`px-4 py-3 flex items-start gap-3 transition cursor-pointer ${
                      item.read ? 'opacity-75' : 'bg-white/5'
                    }`}
                  >
                    <div className="bm-well w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" style={{ color: 'var(--bm-accent)' }} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold leading-snug">{item.title}</p>
                        <span className="text-[10px] font-mono-num opacity-65 shrink-0">
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-85 leading-relaxed">{item.body}</p>
                      <div className="flex items-center gap-2 pt-0.5">
                        {item.roomCode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJoinRoom(item);
                            }}
                            className="bm-btn-accent min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Join Room {item.roomCode}
                          </button>
                        )}
                        {!item.read && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void markNotificationAsRead(item.id);
                            }}
                            className="text-[10px] font-semibold underline underline-offset-2 opacity-80 hover:opacity-100 cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void dismissNotification(item.id);
                      }}
                      aria-label={`Dismiss ${item.title}`}
                      className="min-h-[28px] min-w-[28px] rounded-lg inline-flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
