import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Mail, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useApp } from '../context/AppContext';

export function AuthPages({ mode }: { mode: 'login' | 'signup' }) {
  const {
    signUpWithBackend,
    logInWithBackend,
    logInWithGoogle,
    isOnline,
    authBusy,
    cloudSyncing,
    authError,
    syncCloudProfile,
    clearAuthError,
    setActiveTab,
    user,
  } = useApp();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const isSignUp = mode === 'signup';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSignUp) {
      await signUpWithBackend(displayName, email, password);
    } else {
      await logInWithBackend(email, password);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
      <div className="lg:col-span-5 bm-card rounded-3xl p-5 sm:p-9 flex flex-col justify-between space-y-6">
        <div className="space-y-4">
          <BrandLogo className="mb-1" />
          <p className="text-xs font-medium tracking-wide opacity-80">
            {isSignUp ? 'Create Account · Free Starter Bonus' : 'Welcome Back · Sync Progress'}
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-extrabold leading-tight"
            style={{ textWrap: 'balance' }}
          >
            {isSignUp
              ? 'Save every puzzle streak, coin, and gem.'
              : 'Pick up right where your brain left off.'}
          </h1>
          <p className="text-sm sm:text-base leading-relaxed opacity-85">
            Sign in with Google or email to sync your progress, coins, gems, and themes across devices on both the preview and live web app.
          </p>
        </div>

        <ul className="space-y-3 text-sm opacity-90 pt-4 border-t bm-border-hairline">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--bm-accent)' }} />
            <span>Start with 200 Coins and 20 Gems to unlock custom themes and backgrounds</span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--bm-accent)' }} />
            <span>Track daily challenge streaks and climb the live community leaderboard</span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--bm-accent)' }} />
            <span>Play real-time 2-player word and math duels online with friends</span>
          </li>
        </ul>
      </div>

      <div className="lg:col-span-7 bm-card-solid rounded-3xl p-5 sm:p-9 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="font-display text-2xl font-bold">
            {isSignUp ? 'Sign Up' : 'Log In'}
          </h2>
          <div className="bm-well flex items-center gap-1 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setActiveTab('login');
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                !isSignUp ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setActiveTab('signup');
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                isSignUp ? 'bm-btn-accent' : 'opacity-75 hover:opacity-100'
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        {!isOnline && (
          <div className="bm-well rounded-xl px-4 py-3 text-xs font-medium">
            Offline Mode — Signing in or creating an online account requires an internet connection. Solo games remain playable offline.
          </div>
        )}

        <button
          type="button"
          disabled={authBusy || !isOnline}
          onClick={() => logInWithGoogle()}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white text-slate-900 border border-slate-200 font-semibold text-sm flex items-center justify-center gap-3 hover:bg-slate-100 active:scale-[0.99] transition cursor-pointer disabled:opacity-50 shadow-sm whitespace-nowrap"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>{authBusy ? 'Signing in...' : 'Continue with Google'}</span>
        </button>

        <div className="flex items-center gap-3 text-xs opacity-65">
          <div className="h-px flex-1" style={{ backgroundColor: 'var(--bm-hairline)' }} />
          <span>or with email</span>
          <div className="h-px flex-1" style={{ backgroundColor: 'var(--bm-hairline)' }} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium opacity-85">Display Name</span>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="bm-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
                />
              </div>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium opacity-85">Email Address</span>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="bm-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium opacity-85">Password</span>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="password"
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="bm-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
              />
            </div>
          </label>

          {authError && (
            <div role="alert" className="bm-error-box rounded-xl px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
              <span>{authError}</span>
              {isOnline && (
                <button
                  type="button"
                  disabled={cloudSyncing}
                  onClick={() => {
                    syncCloudProfile();
                  }}
                  className="bm-control px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {cloudSyncing ? 'Syncing...' : 'Retry Sync'}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={authBusy || !isOnline}
            className="bm-btn-accent w-full min-h-[48px] px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.99] transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <span>{authBusy ? 'Please wait...' : isSignUp ? 'Create Account' : 'Log In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {user.authProvider !== 'guest' && (
          <div className="pt-2 border-t bm-border-hairline flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs opacity-85">
              Signed in as <strong>{user.displayName}</strong>
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="bm-control min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Open Your Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
