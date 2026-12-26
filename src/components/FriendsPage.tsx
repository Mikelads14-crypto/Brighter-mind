import {
  ArrowLeft,
  Check,
  Gift,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Snowflake,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from './PlayerAvatar';
import { useApp } from '../context/AppContext';
import { checkMessageModeration } from '../data/moderation';
import { fetchDiscoverablePlayers, subscribeToFriendMessages } from '../firebase';
import type { FriendMessage, LeaderboardEntry } from '../types/app';

function formatMessageTime(ts?: number): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString();
}

const QUICK_STARTER_CHIPS = ['Good game!', 'Want to play Arena?', 'Happy New Year 2027!'];

export function FriendsPage() {
  const {
    user,
    isOnline,
    isAdmin,
    onlinePlayers,
    friendships,
    incomingFrostGifts,
    sentFrostGifts,
    sendFriendRequestAction,
    respondFriendRequestAction,
    removeFriendshipAction,
    sendFriendMessageAction,
    sendFrostGiftAction,
    claimFrostGiftAction,
    setActiveTab,
    logInWithGoogle,
  } = useApp();

  const [discoverablePlayers, setDiscoverablePlayers] = useState<LeaderboardEntry[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPairId, setSelectedPairId] = useState<string | null>(null);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [messages, setMessages] = useState<FriendMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  const [giftAmount, setGiftAmount] = useState(2);
  const [giftNote, setGiftNote] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [claimingGiftId, setClaimingGiftId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const isCloudAccount = user.authProvider !== 'guest';

  const loadPlayers = useCallback(async () => {
    if (!isOnline || !isCloudAccount) return;
    setLoadingPlayers(true);
    try {
      const list = await fetchDiscoverablePlayers();
      setDiscoverablePlayers(list);
    } finally {
      setLoadingPlayers(false);
    }
  }, [isCloudAccount, isOnline]);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  const acceptedFriends = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships],
  );
  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.recipientUid === user.uid),
    [friendships, user.uid],
  );
  const outgoingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.requesterUid === user.uid),
    [friendships, user.uid],
  );

  const onlineUids = useMemo(
    () => new Set(onlinePlayers.map((p) => p.uid)),
    [onlinePlayers],
  );

  const friendHelperMap = useMemo(() => {
    const map = new Map<string, (typeof acceptedFriends)[number]>();
    for (const f of acceptedFriends) {
      map.set(f.pairId, f);
    }
    return map;
  }, [acceptedFriends]);

  useEffect(() => {
    if (acceptedFriends.length === 0) {
      setSelectedPairId(null);
      return;
    }
    if (!selectedPairId || !friendHelperMap.has(selectedPairId)) {
      setSelectedPairId(acceptedFriends[0].pairId);
    }
  }, [acceptedFriends, friendHelperMap, selectedPairId]);

  const activeFriendship = selectedPairId ? friendHelperMap.get(selectedPairId) || null : null;
  const activeFriend = useMemo(() => {
    if (!activeFriendship) return null;
    const isReq = activeFriendship.requesterUid === user.uid;
    return {
      pairId: activeFriendship.pairId,
      uid: isReq ? activeFriendship.recipientUid : activeFriendship.requesterUid,
      displayName: isReq ? activeFriendship.recipientName : activeFriendship.requesterName,
      profilePicture: isReq
        ? activeFriendship.recipientPicture
        : activeFriendship.requesterPicture,
    };
  }, [activeFriendship, user.uid]);

  useEffect(() => {
    if (!activeFriendship || !isOnline || !isCloudAccount) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToFriendMessages(activeFriendship.pairId, (items) => {
      setMessages(items);
    });
    return () => unsub();
  }, [activeFriendship, isCloudAccount, isOnline]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, selectedPairId]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  // Merge onlinePlayers and discoverablePlayers into searchable candidate directory
  const directoryPlayers = useMemo(() => {
    const merged = new Map<
      string,
      { uid: string; displayName: string; profilePicture?: string; xp: number; tier?: string; online: boolean }
    >();
    for (const op of onlinePlayers) {
      if (op.uid === user.uid) continue;
      merged.set(op.uid, {
        uid: op.uid,
        displayName: op.displayName,
        profilePicture: op.profilePicture,
        xp: op.xp,
        tier: op.tier,
        online: true,
      });
    }
    for (const dp of discoverablePlayers) {
      if (dp.uid === user.uid) continue;
      const existing = merged.get(dp.uid);
      merged.set(dp.uid, {
        uid: dp.uid,
        displayName: existing?.displayName || dp.displayName,
        profilePicture: existing?.profilePicture || dp.profilePicture,
        xp: Math.max(existing?.xp || 0, dp.xp),
        tier: existing?.tier || dp.tier,
        online: Boolean(existing?.online),
      });
    }
    const q = searchQuery.trim().toLowerCase();
    return Array.from(merged.values())
      .filter((p) => !q || p.displayName.toLowerCase().includes(q))
      .sort((a, b) => Number(b.online) - Number(a.online) || b.xp - a.xp);
  }, [discoverablePlayers, onlinePlayers, searchQuery, user.uid]);

  const getRelationshipWith = (targetUid: string) => {
    return friendships.find(
      (f) => f.memberUids.includes(targetUid) && f.status !== 'declined',
    );
  };

  const pendingIncomingGifts = useMemo(
    () => incomingFrostGifts.filter((g) => g.status === 'pending'),
    [incomingFrostGifts],
  );

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriend || chatBusy) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;

    const localCheck = checkMessageModeration(trimmed);
    if (!localCheck.ok && localCheck.reason === 'emoji') {
      showNotice('err', 'Emojis and symbols are not allowed in friend chat. Use text only.');
      return;
    }

    setChatBusy(true);
    try {
      const res = await sendFriendMessageAction(activeFriend.pairId, activeFriend.uid, trimmed);
      if (!res.ok) {
        showNotice('err', res.error || 'Could not send message.');
      } else {
        setChatInput('');
      }
    } finally {
      setChatBusy(false);
    }
  };

  const handleSendFrostGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriend || giftBusy) return;
    const cleanAmt = Math.max(1, Math.min(100, Math.floor(giftAmount)));
    if (user.frostCoins < cleanAmt) {
      showNotice('err', `You need at least ${cleanAmt} Frost Coins.`);
      return;
    }
    setGiftBusy(true);
    try {
      const res = await sendFrostGiftAction(
        { uid: activeFriend.uid, displayName: activeFriend.displayName },
        cleanAmt,
        giftNote.trim() || undefined,
      );
      if (res.ok) {
        setGiftNote('');
        showNotice('ok', `Sent +${cleanAmt} Frost Coins to ${activeFriend.displayName}!`);
      } else {
        showNotice('err', res.error || 'Failed to send Frost Coins.');
      }
    } finally {
      setGiftBusy(false);
    }
  };

  const handleClaimGift = async (transferId: string) => {
    if (claimingGiftId) return;
    setClaimingGiftId(transferId);
    try {
      const res = await claimFrostGiftAction(transferId);
      if (res.ok) {
        showNotice('ok', `Claimed +${res.amount} Frost Coins from ${res.fromName}!`);
      } else {
        showNotice('err', res.error || 'Could not claim Frost Coins.');
      }
    } finally {
      setClaimingGiftId(null);
    }
  };

  if (!isCloudAccount) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <div className="bm-card rounded-3xl p-6 sm:p-8 text-center space-y-5">
          <div className="bm-well w-14 h-14 mx-auto rounded-2xl flex items-center justify-center">
            <Users className="w-7 h-7" style={{ color: 'var(--bm-accent)' }} />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Friends & Frost Gifting</h1>
            <p className="text-sm opacity-80 leading-relaxed">
              Sign in with Google or a BrightMind account to add friends, chat in real time, and send or receive Frost Coins.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => void logInWithGoogle()}
              className="bm-btn-accent min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              Continue with Google
            </button>
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => setActiveTab('login')}
              className="bm-control min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              Email Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <section className="bm-card rounded-3xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="w-6 h-6" style={{ color: 'var(--bm-accent)' }} />
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Friends & Frost Gifts
            </h1>
          </div>
          <p className="text-xs sm:text-sm opacity-80">
            Add players, chat in text-only rooms, and send or claim Frost Coins. Explicit language automatically freezes accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bm-well px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs font-mono-num font-bold">
            <Snowflake className="w-4 h-4" style={{ color: 'var(--bm-frost-color)' }} />
            <span>{user.frostCoins ?? 0} Frost Coins</span>
          </div>
          <div className="bm-well px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs font-mono-num font-bold">
            <UserCheck className="w-4 h-4" style={{ color: 'var(--bm-success-color)' }} />
            <span>{acceptedFriends.length} Friends</span>
          </div>
        </div>
      </section>

      {!isOnline && (
        <div className="bm-card-solid rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: 'var(--bm-accent)' }} />
          <span>You are currently offline. Reconnect to sync friend requests, live chat, and Frost Coin gifts.</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold ${
            feedback.type === 'err' ? 'bm-error-box' : 'bm-card-solid'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Pending Incoming Frost Coin Gifts */}
      {pendingIncomingGifts.length > 0 && (
        <section className="bm-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5" style={{ color: 'var(--bm-frost-color)' }} />
            <h2 className="font-display text-lg font-bold">
              Incoming Frost Coin Gifts ({pendingIncomingGifts.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingIncomingGifts.map((gift) => (
              <div
                key={gift.transferId}
                className="bm-well rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold truncate">+{gift.amount} Frost Coins</p>
                  <p className="text-xs opacity-80 truncate">From {gift.fromName}</p>
                  {gift.note && <p className="text-[11px] opacity-70 italic truncate">"{gift.note}"</p>}
                </div>
                <button
                  type="button"
                  disabled={!isOnline || claimingGiftId === gift.transferId}
                  onClick={() => void handleClaimGift(gift.transferId)}
                  className="bm-btn-accent min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {claimingGiftId === gift.transferId ? 'Claiming...' : 'Claim'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pending Friend Requests */}
      {(incomingRequests.length > 0 || outgoingRequests.length > 0) && (
        <section className="bm-card rounded-3xl p-5 space-y-4">
          {incomingRequests.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="font-display text-base font-bold">
                Incoming Friend Requests ({incomingRequests.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {incomingRequests.map((req) => (
                  <div
                    key={req.pairId}
                    className="bm-well rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        profilePicture={req.requesterPicture}
                        displayName={req.requesterName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{req.requesterName}</p>
                        <p className="text-[11px] opacity-70">Wants to connect</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={async () => {
                          const res = await respondFriendRequestAction(req.pairId, true);
                          if (res.ok) showNotice('ok', `You are now friends with ${req.requesterName}!`);
                          else showNotice('err', res.error || 'Could not accept request.');
                        }}
                        className="bm-btn-accent min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={async () => {
                          const res = await respondFriendRequestAction(req.pairId, false);
                          if (!res.ok) showNotice('err', res.error || 'Could not decline request.');
                        }}
                        aria-label={`Decline ${req.requesterName}`}
                        className="bm-control min-h-[42px] min-w-[42px] rounded-xl inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {outgoingRequests.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
                Sent Requests ({outgoingRequests.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {outgoingRequests.map((req) => (
                  <div
                    key={req.pairId}
                    className="bm-well px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs"
                  >
                    <span className="font-semibold">{req.recipientName}</span>
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => void removeFriendshipAction(req.pairId)}
                      className="underline opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Split Workspace — Responsive list ↔ chat switcher on phones */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: My Friends + Discover Players */}
        <div className={`lg:col-span-5 space-y-6 ${mobileChatOpen && activeFriend ? 'hidden lg:block' : 'block'}`}>
          {/* My Friends */}
          <div className="bm-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">My Friends ({acceptedFriends.length})</h2>
            </div>

            {acceptedFriends.length === 0 ? (
              <div className="bm-well rounded-2xl p-4 text-xs opacity-80 leading-relaxed">
                No friends yet. Add players from the directory below to start chatting and sending Frost Coins.
              </div>
            ) : (
              <div className="space-y-2.5">
                {acceptedFriends.map((f) => {
                  const isReq = f.requesterUid === user.uid;
                  const friendUid = isReq ? f.recipientUid : f.requesterUid;
                  const friendName = isReq ? f.recipientName : f.requesterName;
                  const friendPic = isReq ? f.recipientPicture : f.requesterPicture;
                  const isFriendOnline = onlineUids.has(friendUid);
                  const selected = selectedPairId === f.pairId;
                  return (
                    <div
                      key={f.pairId}
                      className={`rounded-2xl p-3 flex items-center justify-between gap-2 transition ${
                        selected ? 'bm-card-solid ring-1 ring-[var(--bm-accent)]' : 'bm-well'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPairId(f.pairId);
                          setMobileChatOpen(true);
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer min-h-[44px]"
                      >
                        <PlayerAvatar
                          profilePicture={friendPic}
                          displayName={friendName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: isFriendOnline
                                  ? 'var(--bm-success-color)'
                                  : 'rgba(148,163,184,0.55)',
                              }}
                            />
                            <span className="truncate">{friendName}</span>
                          </p>
                          <p className="text-[11px] opacity-70">
                            {isFriendOnline ? 'Online now' : 'Offline · tap to chat or gift'}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${friendName}`}
                        onClick={async () => {
                          const res = await removeFriendshipAction(f.pairId);
                          if (res.ok) showNotice('ok', `Removed ${friendName} from friends.`);
                          else showNotice('err', res.error || 'Could not remove friend.');
                        }}
                        className="bm-control min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Discover & Add Players */}
          <div className="bm-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">Find & Add Players</h2>
              <button
                type="button"
                onClick={() => void loadPlayers()}
                disabled={loadingPlayers || !isOnline}
                aria-label="Refresh player directory"
                className="bm-control min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingPlayers ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 opacity-60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player name..."
                className="bm-input w-full min-h-[44px] pl-10 pr-4 rounded-xl text-sm focus:outline-none"
              />
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {directoryPlayers.length === 0 ? (
                <p className="text-xs opacity-75 py-4 text-center">
                  No matching players found right now. Try refreshing!
                </p>
              ) : (
                directoryPlayers.map((p) => {
                  const rel = getRelationshipWith(p.uid);
                  return (
                    <div
                      key={p.uid}
                      className="bm-well rounded-2xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          profilePicture={p.profilePicture}
                          displayName={p.displayName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate flex items-center gap-1.5">
                            {p.online && (
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--bm-success-color)' }}
                              />
                            )}
                            <span className="truncate">{p.displayName}</span>
                          </p>
                          <p className="text-[11px] font-mono-num opacity-75">
                            {p.xp.toLocaleString()} XP{p.online ? ' · Online' : ''}
                          </p>
                        </div>
                      </div>

                      {rel?.status === 'accepted' ? (
                        <button
                          type="button"
                          onClick={() => setSelectedPairId(rel.pairId)}
                          className="bm-control min-h-[40px] px-3 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Friends
                        </button>
                      ) : rel?.status === 'pending' ? (
                        <span className="bm-well px-3 py-2 rounded-xl text-[11px] font-semibold opacity-75 shrink-0">
                          Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={async () => {
                            const res = await sendFriendRequestAction({
                              uid: p.uid,
                              displayName: p.displayName,
                              profilePicture: p.profilePicture,
                            });
                            if (res.ok) showNotice('ok', `Friend request sent to ${p.displayName}!`);
                            else showNotice('err', res.error || 'Could not send request.');
                          }}
                          className="bm-btn-accent min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Chat & Send Frost Coins */}
        <div className={`lg:col-span-7 space-y-6 ${!mobileChatOpen && activeFriend ? 'hidden lg:block' : 'block'}`}>
          {!activeFriend ? (
            <div className="bm-card rounded-3xl p-8 text-center space-y-3">
              <MessageSquare className="w-8 h-8 mx-auto opacity-50" />
              <h2 className="font-display text-xl font-bold">Select a Friend</h2>
              <p className="text-xs sm:text-sm opacity-75 max-w-md mx-auto">
                Accept a friend request or pick a friend from the left panel to chat in real time and send Frost Coins.
              </p>
            </div>
          ) : (
            <>
              {/* Live 1-on-1 Friend Chat */}
              <div className="bm-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-3 pb-3 border-b bm-border-hairline">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      aria-label="Back to friends list"
                      className="lg:hidden bm-control min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <PlayerAvatar
                      profilePicture={activeFriend.profilePicture}
                      displayName={activeFriend.displayName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <h2 className="font-display text-base sm:text-lg font-bold truncate">
                        {activeFriend.displayName}
                      </h2>
                      <p className="text-[11px] opacity-75 truncate">
                        {onlineUids.has(activeFriend.uid) ? 'Online now · ' : ''}Text-only safe chat
                        {isAdmin ? ' (Admin Safe)' : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bm-well rounded-2xl p-3.5 h-72 overflow-y-auto space-y-2.5 bm-scroll-touch">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-xs opacity-70 text-center px-4 gap-3">
                      <p>Start the conversation with {activeFriend.displayName} — send a quick hello!</p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const mine = msg.senderUid === user.uid;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed ${
                              mine ? 'bm-btn-accent' : 'bm-card-solid'
                            }`}
                          >
                            {!mine && (
                              <p className="text-[10px] font-bold opacity-75 mb-0.5">
                                {msg.senderName}
                              </p>
                            )}
                            <p className="break-words">{msg.text}</p>
                          </div>
                          {msg.timestamp && (
                            <span className="text-[10px] font-mono-num opacity-55 mt-0.5 px-1">
                              {formatMessageTime(msg.timestamp)}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Safe Text-Only Quick Starter Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_STARTER_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={!isOnline || chatBusy}
                      onClick={() => setChatInput(chip)}
                      className="bm-control min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                    >
                      {chip}
                    </button>
                  ))}
                  <span className="ml-auto text-[10px] font-mono-num opacity-60">
                    {chatInput.length}/280
                  </span>
                </div>

                <form onSubmit={handleSendChat} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    maxLength={280}
                    placeholder={`Message ${activeFriend.displayName} (text only)...`}
                    disabled={!isOnline || chatBusy}
                    className="bm-input flex-1 min-h-[46px] px-4 rounded-xl text-sm focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!isOnline || chatBusy || !chatInput.trim()}
                    className="bm-btn-accent min-h-[46px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              {/* Send & Receive Frost Coins */}
              <div className="bm-card rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Snowflake className="w-5 h-5" style={{ color: 'var(--bm-frost-color)' }} />
                    <h2 className="font-display text-lg font-bold">
                      Gift Frost Coins to {activeFriend.displayName}
                    </h2>
                  </div>
                  <span className="font-mono-num text-xs font-bold opacity-85">
                    Your Balance: {user.frostCoins ?? 0} Frost Coins
                  </span>
                </div>

                <form onSubmit={handleSendFrostGift} className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 5, 10, 25].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setGiftAmount(amt)}
                        className={`min-h-[40px] px-3.5 rounded-xl font-mono-num text-xs font-bold cursor-pointer transition ${
                          giftAmount === amt ? 'bm-btn-accent' : 'bm-control'
                        }`}
                      >
                        {amt} Frost
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, Math.min(100, user.frostCoins || 1))}
                      value={giftAmount}
                      onChange={(e) => setGiftAmount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                      aria-label="Custom Frost Coin amount"
                      className="bm-input w-24 min-h-[40px] px-3 rounded-xl font-mono-num text-xs font-bold text-center focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      maxLength={120}
                      placeholder="Optional text gift note..."
                      className="bm-input flex-1 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!isOnline || giftBusy || (user.frostCoins ?? 0) < giftAmount}
                      className="bm-btn-accent min-h-[44px] px-5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{giftBusy ? 'Sending...' : `Send ${giftAmount} Frost`}</span>
                    </button>
                  </div>
                </form>

                {(incomingFrostGifts.length > 0 || sentFrostGifts.length > 0) && (
                  <div className="pt-3 border-t bm-border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <p className="font-bold opacity-80">Recent Received Gifts</p>
                      {incomingFrostGifts.slice(0, 4).map((g) => (
                        <div key={g.transferId} className="bm-well px-3 py-2 rounded-xl flex items-center justify-between gap-2">
                          <span className="truncate">
                            +{g.amount} Frost from {g.fromName}
                          </span>
                          <span className="opacity-75 font-mono-num shrink-0">
                            {g.status === 'claimed' ? 'Claimed' : 'Pending'}
                          </span>
                        </div>
                      ))}
                      {incomingFrostGifts.length === 0 && (
                        <p className="opacity-60">None received yet.</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold opacity-80">Recent Sent Gifts</p>
                      {sentFrostGifts.slice(0, 4).map((g) => (
                        <div key={g.transferId} className="bm-well px-3 py-2 rounded-xl flex items-center justify-between gap-2">
                          <span className="truncate">
                            {g.amount} Frost to {g.toName}
                          </span>
                          <span className="opacity-75 font-mono-num shrink-0">
                            {g.status === 'claimed' ? 'Claimed' : 'Pending'}
                          </span>
                        </div>
                      ))}
                      {sentFrostGifts.length === 0 && (
                        <p className="opacity-60">None sent yet.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
