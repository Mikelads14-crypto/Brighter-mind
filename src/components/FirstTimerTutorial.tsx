import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Footprints,
  Gamepad2,
  MapPin,
  Palette,
  Snowflake,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { BACKGROUND_OPTIONS, THEME_OPTIONS } from '../data/themes';

interface TutorialSlide {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  highlights: string[];
  icon: typeof Compass;
  ctaLabel?: string;
  ctaTab?: 'games' | 'shop' | 'friends' | 'daily';
  ctaGame?: 'word-swipe' | 'runner' | 'vocabulary';
}

const TUTORIAL_SLIDES: TutorialSlide[] = [
  {
    id: 'welcome',
    eyebrow: 'Step 1 of 6 · Welcome to BrightMind',
    title: 'Your Daily Mind-Training & 3D Game World',
    summary:
      'Play offline or online across 15 solo brain modes, live Arena duels, and collectible world scenery — with progress automatically saved locally and synced to your Google account.',
    highlights: [
      'Works smoothly on phones, tablets, and desktops even without internet.',
      'Light & Dark mode toggle right on the Home header for daytime or night sessions.',
      'Reopen this tour anytime from Home, Profile, or any game screen.',
    ],
    icon: Sparkles,
  },
  {
    id: 'word-math-vocab',
    eyebrow: 'Step 2 of 6 · Word, Math, Science & Vocabulary',
    title: 'Huge Question Banks & 1,200 Word Swipe Levels',
    summary:
      'Explore massive 6,000+ question decks built for marathon play — never repeat the same drill twice.',
    highlights: [
      'Word Swipe: Scales from 5×5 grids up to 15×15 Tetraficult (Lv. 1200) with a Flip Board toggle.',
      'Vocabulary Builder: 6,200 unique word, root, synonym, antonym & topic-scope questions.',
      'Math Sprint & Science Lab: 6,000+ STEM challenges plus dynamic Color Check stroop puzzles.',
    ],
    icon: Gamepad2,
    ctaLabel: 'Try Word Swipe',
    ctaTab: 'games',
    ctaGame: 'word-swipe',
  },
  {
    id: 'arcade-3d',
    eyebrow: 'Step 3 of 6 · 3D Runner & Board Classics',
    title: 'BrightRun Dash 3D, Chess 3D, Scrabble & Water Sort',
    summary:
      'Jump straight into realistic 3D running through neon-lit avenues or challenge smart AI and friends on interactive 3D boards.',
    highlights: [
      'BrightRun Dash 3D: Realistic endless track with 2 hearts, Magnet & Shield pickups, and mid-run auto-resume.',
      'Chess 3D, Scrabble 3D, Ludo & Monopoly 3D: Play solo vs bots or locally in pass-and-play.',
      'Water Sort 1000: Realistic pouring flasks across 1,000 levels from Easy to Trifficult.',
    ],
    icon: Footprints,
    ctaLabel: 'Open Game Arcade',
    ctaTab: 'games',
    ctaGame: 'runner',
  },
  {
    id: 'currencies',
    eyebrow: 'Step 4 of 6 · Coins, Gems & Frost Coins',
    title: 'Earn Rewards & Daily Tier Stipends',
    summary:
      'Every finished round awards common Coins, rarer Gems, and coveted Frost Coins reserved for special milestones and rare drops.',
    highlights: [
      'Coins unlock everyday themes, hints, and starter board styles.',
      'Gems & rare Frost Coins unlock premier 3D Runners and cosmic skylines.',
      'Daily Frost Coins: Ultra gets 50/day, Pro gets 25/day, and Plus gets 10/day.',
    ],
    icon: Snowflake,
    ctaLabel: 'Check Daily Quests',
    ctaTab: 'daily',
  },
  {
    id: 'attractions-themes',
    eyebrow: 'Step 5 of 6 · New Year 2027, Kampala & Landmarks',
    title: `Explore ${BACKGROUND_OPTIONS.length} Attractions & ${THEME_OPTIONS.length} Dynamic Themes`,
    summary:
      'Personalize the entire app backdrop with New Year 2027 blue-and-gold fireworks plus Kampala, Victoria Falls, Taj Mahal, Pyramids of Giza, Venice, and Northern Lights.',
    highlights: [
      'New Year 2027 · Blue & Gold and Kampala, Uganda are unlocked FREE from day one.',
      'Tap Preview on any landmark card in Shop or Profile to test it live before equipping.',
      'Mix any scenic attraction with 42 Dark/Light dynamic themes cleanly.',
    ],
    icon: MapPin,
    ctaLabel: 'Explore Kampala & Scenes',
    ctaTab: 'shop',
  },
  {
    id: 'friends-sync',
    eyebrow: 'Step 6 of 6 · Friends, Safe Chat & Cloud Sync',
    title: 'Connect with Friends & Keep Your Progress Safe',
    summary:
      'Add fellow explorers, send safe encouragement messages or Frost Coin gifts, and compete in real-time Arena matches.',
    highlights: [
      'Clean chat filter protects every player automatically in friend messages.',
      'Sign in with Google or email/password on Profile to sync across devices.',
      'Offline completions automatically queue and merge when you reconnect.',
    ],
    icon: Users,
    ctaLabel: 'Open Friends Hub',
    ctaTab: 'friends',
  },
];

export function FirstTimerTutorial() {
  const { tutorialOpen, closeTutorial, setActiveTab, launchGame } = useApp();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!tutorialOpen) return;
    setStepIndex(0);
  }, [tutorialOpen]);

  useEffect(() => {
    if (!tutorialOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTutorial();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((idx) => Math.min(TUTORIAL_SLIDES.length - 1, idx + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((idx) => Math.max(0, idx - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tutorialOpen, closeTutorial]);

  if (!tutorialOpen) return null;

  const slide = TUTORIAL_SLIDES[stepIndex];
  const Icon = slide.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_SLIDES.length - 1;

  const handleActionJump = () => {
    closeTutorial();
    if (slide.ctaGame) {
      launchGame(slide.ctaGame);
    } else if (slide.ctaTab) {
      setActiveTab(slide.ctaTab);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bm-tutorial-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
    >
      <div className="bm-card-solid w-full max-w-2xl rounded-3xl p-5 sm:p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bm-control w-12 h-12 rounded-2xl flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" style={{ color: 'var(--bm-accent)' }} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider opacity-75">
                {slide.eyebrow}
              </p>
              <h2 id="bm-tutorial-title" className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                {slide.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={closeTutorial}
            aria-label="Close first-timer tutorial"
            className="bm-control min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm sm:text-base opacity-90 leading-relaxed">{slide.summary}</p>

        <ul className="space-y-2.5">
          {slide.highlights.map((line, i) => (
            <li
              key={`${slide.id}-hl-${i}`}
              className="bm-well rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed flex items-start gap-2.5"
            >
              <Palette className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--bm-accent)' }} />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 pt-1">
          {TUTORIAL_SLIDES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Jump to tutorial step ${idx + 1}`}
              className={`h-2.5 rounded-full transition-all cursor-pointer ${
                idx === stepIndex ? 'w-8 bm-btn-accent' : 'w-2.5 bm-control opacity-60 hover:opacity-100'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t bm-border-hairline">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeTutorial}
              className="bm-control min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Skip Tour
            </button>
            {slide.ctaLabel && (
              <button
                type="button"
                onClick={handleActionJump}
                className="bm-control min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--bm-accent)' }}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{slide.ctaLabel}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="bm-control min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}
            {isLast ? (
              <button
                type="button"
                onClick={closeTutorial}
                className="bm-btn-accent min-h-[44px] px-6 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Done Exploring</span>
                <Sparkles className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(TUTORIAL_SLIDES.length - 1, i + 1))}
                className="bm-btn-accent min-h-[44px] px-5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next Tip</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
