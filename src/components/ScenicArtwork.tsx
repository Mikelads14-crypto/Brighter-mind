import { useId } from 'react';
import type { BackgroundId } from '../types/app';

export function ScenicArtwork({ bgId, className = '' }: { bgId: BackgroundId; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  switch (bgId) {
    case 'new-year-2027-gold-blue':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ny27-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#030a1c" />
              <stop offset="50%" stopColor="#0b2a66" />
              <stop offset="82%" stopColor="#144496" />
              <stop offset="100%" stopColor="#081b40" />
            </linearGradient>
            <radialGradient id={`${uid}-ny27-glow`} cx="50%" cy="42%" r="45%">
              <stop offset="0%" stopColor="#f5c451" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#3b82f6" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#030a1c" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-ny27-burst`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#f5c451" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#f5c451" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-ny27-sky)`} />
          <rect width="1200" height="700" fill={`url(#${uid}-ny27-glow)`} />
          {/* Golden Fireworks Bursts */}
          <g opacity="0.88">
            <circle cx="230" cy="185" r="95" fill={`url(#${uid}-ny27-burst)`} />
            <circle cx="965" cy="165" r="108" fill={`url(#${uid}-ny27-burst)`} />
            <circle cx="600" cy="120" r="68" fill={`url(#${uid}-ny27-burst)`} />
          </g>
          {[
            [230, 185, 76, '#fde68a'],
            [965, 165, 88, '#f5c451'],
            [600, 120, 52, '#93c5fd'],
          ].map(([cx, cy, r, col], bIdx) => (
            <g key={bIdx} stroke={String(col)} strokeWidth="2.2" strokeLinecap="round" opacity="0.72">
              {Array.from({ length: 12 }, (_, k) => {
                const a = (k / 12) * Math.PI * 2;
                const x1 = Number(cx) + Math.cos(a) * (Number(r) * 0.25);
                const y1 = Number(cy) + Math.sin(a) * (Number(r) * 0.25);
                const x2 = Number(cx) + Math.cos(a) * Number(r);
                const y2 = Number(cy) + Math.sin(a) * Number(r);
                return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} />;
              })}
            </g>
          ))}
          {/* Subtle Architectural 2027 Horizon Mark */}
          <text
            x="600"
            y="340"
            textAnchor="middle"
            fill="#f5c451"
            opacity="0.14"
            fontFamily="'Bricolage Grotesque', sans-serif"
            fontWeight="800"
            fontSize="210"
            letterSpacing="18"
          >
            2027
          </text>
          {/* Sleek Blue & Gold Modern Skyline */}
          <g fill="#061634">
            <rect x="40" y="380" width="75" height="175" />
            <rect x="130" y="320" width="90" height="235" />
            <rect x="240" y="405" width="70" height="150" />
            <rect x="330" y="295" width="84" height="260" />
            <rect x="440" y="355" width="96" height="200" />
            <rect x="556" y="250" width="88" height="305" />
            <polygon points="600,175 612,250 588,250" fill="#f5c451" opacity="0.65" />
            <rect x="666" y="340" width="92" height="215" />
            <rect x="780" y="285" width="86" height="270" />
            <rect x="886" y="370" width="98" height="185" />
            <rect x="1006" y="310" width="82" height="245" />
            <rect x="1105" y="390" width="65" height="165" />
          </g>
          {/* Gold & Ice-Blue Window Accents */}
          <g fill="#f5c451" opacity="0.45">
            <rect x="155" y="345" width="10" height="14" />
            <rect x="180" y="375" width="10" height="14" />
            <rect x="355" y="320" width="10" height="16" />
            <rect x="382" y="360" width="10" height="16" />
            <rect x="578" y="285" width="12" height="18" />
            <rect x="606" y="325" width="12" height="18" />
            <rect x="806" y="315" width="10" height="16" />
            <rect x="1028" y="340" width="10" height="14" />
          </g>
          {/* Waterfront Reflections */}
          <rect x="0" y="548" width="1200" height="152" fill="#041028" opacity="0.96" />
          <line x1="0" y1="548" x2="1200" y2="548" stroke="#f5c451" strokeWidth="2" opacity="0.32" />
          <ellipse cx="600" cy="592" rx="340" ry="11" fill="#f5c451" opacity="0.24" />
          <ellipse cx="240" cy="624" rx="190" ry="8" fill="#60a5fa" opacity="0.22" />
          <ellipse cx="960" cy="618" rx="220" ry="9" fill="#f5c451" opacity="0.20" />
        </svg>
      );
    case 'new-year-fireworks-harbor':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-nyh-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#020817" />
              <stop offset="56%" stopColor="#0e3170" />
              <stop offset="100%" stopColor="#1e40af" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-nyh-sky)`} />
          {[
            [290, 175, 110, '#f5c451'],
            [640, 145, 125, '#fde047'],
            [930, 210, 95, '#60a5fa'],
            [470, 260, 68, '#fef08a'],
          ].map(([cx, cy, r, col], idx) => (
            <g key={idx}>
              <circle cx={Number(cx)} cy={Number(cy)} r={Number(r) * 0.65} fill={String(col)} opacity="0.16" />
              {Array.from({ length: 16 }, (_, k) => {
                const a = (k / 16) * Math.PI * 2;
                return (
                  <line
                    key={k}
                    x1={Number(cx) + Math.cos(a) * 14}
                    y1={Number(cy) + Math.sin(a) * 14}
                    x2={Number(cx) + Math.cos(a) * Number(r)}
                    y2={Number(cy) + Math.sin(a) * Number(r)}
                    stroke={String(col)}
                    strokeWidth="2.4"
                    strokeDasharray="6 8"
                    strokeLinecap="round"
                    opacity="0.78"
                  />
                );
              })}
            </g>
          ))}
          {/* Illuminated Harbor Arch Bridge */}
          <path d="M-20 480 Q600 260 1220 480" fill="none" stroke="#93c5fd" strokeWidth="8" opacity="0.52" />
          <line x1="0" y1="482" x2="1200" y2="482" stroke="#f5c451" strokeWidth="5" opacity="0.75" />
          <rect x="0" y="485" width="1200" height="215" fill="#04122b" />
          <ellipse cx="640" cy="555" rx="310" ry="14" fill="#f5c451" opacity="0.28" />
          <ellipse cx="290" cy="605" rx="180" ry="10" fill="#fde047" opacity="0.22" />
          <ellipse cx="930" cy="585" rx="190" ry="9" fill="#60a5fa" opacity="0.28" />
        </svg>
      );
    case 'midnight-countdown-2027':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-nyc-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#040b1d" />
              <stop offset="55%" stopColor="#0f2f6b" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-nyc-sky)`} />
          {/* Radiant Countdown Clock Halo */}
          <circle cx="600" cy="280" r="215" fill="#f5c451" opacity="0.09" />
          <circle cx="600" cy="280" r="158" fill="none" stroke="#f5c451" strokeWidth="4" opacity="0.55" strokeDasharray="10 14" />
          <circle cx="600" cy="280" r="126" fill="#071a3b" stroke="#f5c451" strokeWidth="6" opacity="0.92" />
          <line x1="600" y1="280" x2="600" y2="188" stroke="#fef08a" strokeWidth="8" strokeLinecap="round" />
          <line x1="600" y1="280" x2="600" y2="205" stroke="#f5c451" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
          <circle cx="600" cy="280" r="10" fill="#f5c451" />
          {/* Rising Gold Confetti Sparks */}
          {[
            [180, 140], [320, 260], [410, 110], [790, 130], [880, 240], [1030, 160],
            [250, 410], [950, 390], [150, 310], [1060, 320],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={idx % 2 === 0 ? 5 : 3.5} fill={idx % 3 === 0 ? '#93c5fd' : '#f5c451'} opacity="0.72" />
          ))}
          <rect x="0" y="535" width="1200" height="165" fill="#030b1c" />
        </svg>
      );
    case 'aurora-new-year-2027':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-nya-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#02091c" />
              <stop offset="60%" stopColor="#0b285e" />
              <stop offset="100%" stopColor="#173d7c" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-nya-sky)`} />
          <path d="M-60 280 Q280 95 620 225 T1260 115 L1260 320 Q880 245 580 355 T-60 390 Z" fill="#3b82f6" opacity="0.34" />
          <path d="M-40 215 Q340 70 720 190 T1240 125 L1240 250 Q860 205 560 295 T-40 310 Z" fill="#f5c451" opacity="0.22" />
          <polygon points="0,505 240,285 470,505" fill="#071936" />
          <polygon points="330,505 640,220 930,505" fill="#0a234c" />
          <polygon points="720,505 1010,275 1260,505" fill="#061630" />
          <polygon points="640,220 715,295 565,295" fill="#dbeafe" opacity="0.72" />
          <rect x="0" y="505" width="1200" height="195" fill="#030d21" />
          <ellipse cx="640" cy="590" rx="340" ry="12" fill="#f5c451" opacity="0.18" />
        </svg>
      );
    case 'kampala-uganda':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-kmp-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="52%" stopColor="#9d174d" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-kmp-sky)`} />
          <circle cx="880" cy="240" r="88" fill="#fef08a" opacity="0.88" />
          {/* Kampala's lush rolling seven hills */}
          <path d="M0 430 Q180 315 390 390 Q620 290 860 380 Q1050 310 1200 375 L1200 700 L0 700 Z" fill="#14532d" opacity="0.92" />
          <path d="M0 495 Q260 400 540 465 Q820 385 1200 475 L1200 700 L0 700 Z" fill="#064e3b" />
          {/* Skyline & Gaddafi National Mosque / Independence Monument silhouette */}
          <rect x="275" y="345" width="44" height="145" fill="#1e293b" />
          <rect x="330" y="315" width="52" height="175" fill="#0f172a" />
          <path d="M510 470 L535 280 L560 470 Z" fill="#fef3c7" opacity="0.88" />
          <circle cx="535" cy="268" r="14" fill="#fde047" />
          <rect x="700" y="355" width="130" height="90" fill="#1e293b" />
          <path d="M715 355 Q765 295 815 355 Z" fill="#f59e0b" opacity="0.88" />
          <rect x="855" y="295" width="22" height="150" fill="#0f172a" />
          {/* Lake Victoria shimmering shoreline */}
          <rect x="0" y="555" width="1200" height="145" fill="#0c4a6e" opacity="0.92" />
          <ellipse cx="880" cy="605" rx="180" ry="12" fill="#fde68a" opacity="0.45" />
          <ellipse cx="420" cy="638" rx="140" ry="8" fill="#38bdf8" opacity="0.32" />
        </svg>
      );
    case 'victoria-falls':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-vf-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#082f49" />
              <stop offset="55%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#bae6fd" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-vf-sky)`} />
          {/* Basalt gorge cliff */}
          <path d="M0 240 L1200 260 L1200 700 L0 700 Z" fill="#1e293b" />
          {/* Lush rainforest rim */}
          <path d="M0 205 Q200 175 420 215 Q700 170 960 210 Q1100 185 1200 205 L1200 275 L0 275 Z" fill="#14532d" />
          {/* Roaring waterfalls */}
          <rect x="130" y="265" width="170" height="315" fill="#e0f2fe" opacity="0.88" />
          <rect x="340" y="265" width="240" height="325" fill="#f0f9ff" opacity="0.94" />
          <rect x="640" y="265" width="190" height="315" fill="#bae6fd" opacity="0.85" />
          <rect x="880" y="265" width="160" height="315" fill="#e0f2fe" opacity="0.86" />
          {/* Rainbow mist */}
          <path d="M260 545 Q600 320 940 545" fill="none" stroke="#f472b6" strokeWidth="14" opacity="0.45" />
          <path d="M275 555 Q600 340 925 555" fill="none" stroke="#fde047" strokeWidth="12" opacity="0.48" />
          <path d="M290 565 Q600 360 910 565" fill="none" stroke="#34d399" strokeWidth="12" opacity="0.42" />
          {/* Smoke mist clouds at base */}
          <ellipse cx="320" cy="590" rx="220" ry="65" fill="#f8fafc" opacity="0.65" />
          <ellipse cx="680" cy="600" rx="260" ry="70" fill="#e0f2fe" opacity="0.6" />
          <ellipse cx="980" cy="585" rx="190" ry="55" fill="#f8fafc" opacity="0.58" />
        </svg>
      );
    case 'sydney-opera':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-syd-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="55%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#fb923c" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-syd-sky)`} />
          {/* Harbour Bridge arch in background */}
          <path d="M40 430 Q260 220 480 430" fill="none" stroke="#334155" strokeWidth="14" opacity="0.72" />
          <line x1="20" y1="430" x2="520" y2="430" stroke="#1e293b" strokeWidth="12" opacity="0.85" />
          {/* Opera House podium & iconic shells */}
          <rect x="440" y="420" width="540" height="45" fill="#1e293b" />
          <path d="M470 422 Q515 245 585 422 Z" fill="#f8fafc" />
          <path d="M555 422 Q610 215 690 422 Z" fill="#f1f5f9" />
          <path d="M660 422 Q720 265 785 422 Z" fill="#e2e8f0" />
          <path d="M775 422 Q835 280 895 422 Z" fill="#f8fafc" />
          {/* Sparkling Harbour Water */}
          <rect x="0" y="465" width="1200" height="235" fill="#0c4a6e" />
          <ellipse cx="640" cy="545" rx="340" ry="12" fill="#fde68a" opacity="0.32" />
          <ellipse cx="320" cy="605" rx="220" ry="9" fill="#7dd3fc" opacity="0.28" />
        </svg>
      );
    case 'great-wall-china':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gw-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="52%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-gw-sky)`} />
          <circle cx="910" cy="185" r="72" fill="#fef3c7" opacity="0.82" />
          {/* Mountain peaks */}
          <polygon points="0,480 230,220 490,480" fill="#1e293b" opacity="0.86" />
          <polygon points="340,490 670,190 980,490" fill="#0f172a" opacity="0.9" />
          <polygon points="750,520 1030,255 1260,520" fill="#1e293b" opacity="0.92" />
          {/* Winding Stone Wall along ridges */}
          <path d="M0 540 L235 375 L480 420 L670 305 L940 440 L1200 390" fill="none" stroke="#d97706" strokeWidth="26" strokeLinejoin="round" />
          <path d="M0 540 L235 375 L480 420 L670 305 L940 440 L1200 390" fill="none" stroke="#fef3c7" strokeWidth="6" strokeDasharray="16 14" opacity="0.65" />
          {/* Watchtowers */}
          <rect x="212" y="325" width="46" height="58" fill="#78350f" />
          <rect x="644" y="252" width="54" height="65" fill="#92400e" />
          <rect x="918" y="388" width="46" height="58" fill="#78350f" />
          <path d="M0 550 Q380 490 760 540 T1200 510 L1200 700 L0 700 Z" fill="#064e3b" opacity="0.88" />
        </svg>
      );
    case 'grand-canyon':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gc-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e102f" />
              <stop offset="48%" stopColor="#9a3412" />
              <stop offset="100%" stopColor="#fdba74" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-gc-sky)`} />
          <circle cx="880" cy="190" r="84" fill="#fde68a" opacity="0.82" />
          <path d="M0 430 L170 310 L360 325 L480 410 L700 350 L920 270 L1080 285 L1200 375 L1200 700 L0 700 Z" fill="#7c2d12" opacity="0.88" />
          <path d="M0 510 L140 440 L310 475 L460 385 L680 420 L840 500 L1040 425 L1200 480 L1200 700 L0 700 Z" fill="#431407" opacity="0.92" />
          <path d="M0 580 Q320 550 580 615 T1200 570 L1200 700 L0 700 Z" fill="#270c04" />
        </svg>
      );
    case 'venice-canals':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-vn-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="60%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-vn-sky)`} />
          <rect x="60" y="230" width="180" height="230" rx="6" fill="#7c2d12" opacity="0.88" />
          <rect x="255" y="190" width="150" height="270" rx="6" fill="#9a3412" opacity="0.85" />
          <path d="M510 120 L550 120 L542 460 L518 460 Z" fill="#b45309" />
          <polygon points="530,75 556,122 504,122" fill="#f59e0b" />
          <rect x="780" y="210" width="190" height="250" rx="6" fill="#581c87" opacity="0.82" />
          <rect x="990" y="250" width="160" height="210" rx="6" fill="#7c2d12" opacity="0.85" />
          <path d="M350 470 Q600 390 850 470 L850 495 Q600 430 350 495 Z" fill="#1e293b" />
          <rect x="0" y="460" width="1200" height="240" fill="#0f294a" opacity="0.85" />
          <ellipse cx="320" cy="540" rx="140" ry="6" fill="#fbbf24" opacity="0.4" />
          <ellipse cx="640" cy="585" rx="180" ry="7" fill="#fbbf24" opacity="0.32" />
          <ellipse cx="930" cy="530" rx="120" ry="5" fill="#fde68a" opacity="0.36" />
        </svg>
      );
    case 'london-big-ben':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#0c1b33" />
          <circle cx="880" cy="180" r="65" fill="#fef08a" opacity="0.22" />
          <rect x="690" y="190" width="95" height="310" fill="#1e293b" />
          <polygon points="737,70 785,190 690,190" fill="#0f172a" />
          <circle cx="737" cy="245" r="28" fill="#fef08a" opacity="0.92" />
          <rect x="380" y="340" width="320" height="160" fill="#162136" />
          <rect x="0" y="500" width="1200" height="200" fill="#071324" />
          <rect x="722" y="520" width="30" height="120" fill="#fde047" opacity="0.32" />
        </svg>
      );
    case 'new-york-skyline':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#0b1026" />
          <rect x="110" y="250" width="95" height="260" fill="#1e293b" />
          <rect x="230" y="170" width="110" height="340" fill="#1e1b4b" />
          <rect x="430" y="120" width="105" height="390" fill="#312e81" />
          <polygon points="482,45 494,120 470,120" fill="#fde047" />
          <rect x="640" y="190" width="120" height="320" fill="#1e293b" />
          <rect x="820" y="145" width="95" height="365" fill="#172554" />
          <rect x="960" y="240" width="125" height="270" fill="#0f172a" />
          <g fill="#fde68a" opacity="0.72">
            <rect x="255" y="210" width="12" height="18" />
            <rect x="285" y="210" width="12" height="18" />
            <rect x="455" y="160" width="12" height="22" />
            <rect x="495" y="200" width="12" height="22" />
            <rect x="670" y="235" width="14" height="18" />
            <rect x="850" y="195" width="12" height="20" />
          </g>
          <rect x="0" y="510" width="1200" height="190" fill="#060d1f" />
        </svg>
      );
    case 'pyramids-giza':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-gz-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e103d" />
              <stop offset="55%" stopColor="#7c2d12" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-gz-sky)`} />
          <circle cx="840" cy="185" r="56" fill="#fde68a" opacity="0.88" />
          <polygon points="410,220 670,515 150,515" fill="#92400e" />
          <polygon points="410,220 670,515 430,515" fill="#b45309" />
          <polygon points="780,275 1010,515 550,515" fill="#78350f" />
          <polygon points="780,275 1010,515 795,515" fill="#92400e" />
          <polygon points="1030,360 1165,515 895,515" fill="#451a03" />
          <path d="M0 510 Q320 485 650 520 T1200 500 L1200 700 L0 700 Z" fill="#451a03" />
        </svg>
      );
    case 'northern-lights-iceland':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#031421" />
          <path d="M-50 260 Q250 110 540 210 T1220 140 L1220 340 Q880 270 540 350 T-50 380 Z" fill="#10b981" opacity="0.34" />
          <path d="M0 200 Q340 80 680 185 T1200 110 L1200 280 Q860 220 520 300 T0 310 Z" fill="#a78bfa" opacity="0.28" />
          <polygon points="0,480 220,290 420,480" fill="#0f2942" />
          <polygon points="280,480 560,255 820,480" fill="#163b57" />
          <polygon points="690,480 940,305 1200,480" fill="#0c2438" />
          <rect x="0" y="480" width="1200" height="220" fill="#062133" />
        </svg>
      );
    case 'banff-emerald-lake':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bf-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="55%" stopColor="#0e7490" />
              <stop offset="100%" stopColor="#a7f3d0" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-bf-sky)`} />
          <polygon points="0,420 260,150 510,420" fill="#334155" />
          <polygon points="260,150 345,250 175,250" fill="#e2e8f0" opacity="0.9" />
          <polygon points="360,420 690,120 990,420" fill="#1e293b" />
          <polygon points="690,120 795,240 585,240" fill="#f8fafc" opacity="0.92" />
          <polygon points="820,420 1060,190 1240,420" fill="#334155" />
          <rect x="0" y="420" width="1200" height="280" fill="#0d9488" opacity="0.88" />
          <ellipse cx="600" cy="540" rx="460" ry="38" fill="#5eead4" opacity="0.22" />
        </svg>
      );
    case 'amalfi-coast':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-am-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="65%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-am-sky)`} />
          <circle cx="920" cy="150" r="68" fill="#fef08a" opacity="0.92" />
          <path d="M0 240 L260 280 L430 430 L0 460 Z" fill="#166534" />
          <rect x="85" y="310" width="75" height="55" fill="#fef3c7" />
          <rect x="175" y="340" width="65" height="50" fill="#fecdd3" />
          <rect x="260" y="365" width="58" height="45" fill="#fde68a" />
          <rect x="0" y="430" width="1200" height="270" fill="#0369a1" />
        </svg>
      );
    case 'petra-rose-city':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#4c0519" />
          <rect x="0" y="0" width="290" height="700" fill="#2e0713" />
          <rect x="910" y="0" width="290" height="700" fill="#2e0713" />
          <rect x="410" y="210" width="380" height="370" fill="#9f1239" />
          <polygon points="400,210 600,140 800,210" fill="#be185d" />
          <rect x="455" y="235" width="30" height="310" fill="#fb7185" opacity="0.72" />
          <rect x="540" y="235" width="30" height="310" fill="#fb7185" opacity="0.72" />
          <rect x="630" y="235" width="30" height="310" fill="#fb7185" opacity="0.72" />
          <rect x="715" y="235" width="30" height="310" fill="#fb7185" opacity="0.72" />
          <rect x="565" y="390" width="70" height="165" fill="#1f050c" />
        </svg>
      );
    case 'mount-fuji-dawn':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-fj-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="55%" stopColor="#be185d" />
              <stop offset="100%" stopColor="#fbcfe8" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-fj-sky)`} />
          <circle cx="860" cy="210" r="70" fill="#fde68a" opacity="0.86" />
          <polygon points="180,520 530,210 670,210 1020,520" fill="#312e81" />
          <polygon points="530,210 670,210 755,305 645,285 600,320 545,285 445,305" fill="#f8fafc" />
          <rect x="0" y="520" width="1200" height="180" fill="#1e1b4b" opacity="0.88" />
        </svg>
      );
    case 'great-barrier-reef':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#063b47" />
          <polygon points="220,0 440,0 590,700 120,700" fill="#67e8f9" opacity="0.16" />
          <polygon points="590,0 820,0 1020,700 490,700" fill="#22d3ee" opacity="0.14" />
          <path d="M0 540 Q180 460 360 545 T760 530 T1200 540 L1200 700 L0 700 Z" fill="#0f766e" />
          <ellipse cx="280" cy="600" rx="140" ry="50" fill="#fb7185" opacity="0.55" />
          <ellipse cx="890" cy="610" rx="160" ry="55" fill="#fbbf24" opacity="0.45" />
        </svg>
      );
    case 'serengeti-savanna':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-sv-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#31102f" />
              <stop offset="55%" stopColor="#c2410c" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-sv-sky)`} />
          <circle cx="600" cy="430" r="115" fill="#fde68a" opacity="0.88" />
          <rect x="0" y="485" width="1200" height="215" fill="#291205" />
          <rect x="275" y="370" width="18" height="125" fill="#180a02" />
          <ellipse cx="284" cy="360" rx="115" ry="26" fill="#180a02" />
          <rect x="895" y="400" width="14" height="95" fill="#180a02" />
          <ellipse cx="902" cy="395" rx="85" ry="20" fill="#180a02" />
        </svg>
      );
    case 'alps-chalet-snow':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#0c2747" />
          <polygon points="0,480 280,175 560,480" fill="#1e3a8a" />
          <polygon points="280,175 370,280 190,280" fill="#f8fafc" />
          <polygon points="480,480 830,150 1180,480" fill="#1e293b" />
          <polygon points="830,150 940,265 720,265" fill="#f8fafc" />
          <rect x="240" y="430" width="135" height="95" fill="#78350f" />
          <polygon points="215,430 307,365 400,430" fill="#f8fafc" />
          <rect x="285" y="460" width="40" height="35" fill="#fbbf24" />
          <rect x="0" y="510" width="1200" height="190" fill="#cbd5e1" opacity="0.9" />
        </svg>
      );
    case 'lantern-festival-taiwan':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#120c2c" />
          <path d="M0 540 Q320 440 640 520 T1200 490 L1200 700 L0 700 Z" fill="#09071a" />
          {[
            [210, 210, 34],
            [380, 140, 26],
            [560, 270, 42],
            [760, 165, 32],
            [930, 245, 36],
            [450, 385, 22],
            [840, 360, 28],
          ].map(([cx, cy, r], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r={r * 1.9} fill="#f59e0b" opacity="0.16" />
              <rect x={cx - r * 0.65} y={cy - r} width={r * 1.3} height={r * 1.8} rx={r * 0.35} fill="#fbbf24" />
              <rect x={cx - r * 0.4} y={cy + r * 0.3} width={r * 0.8} height={r * 0.45} rx="4" fill="#fef08a" />
            </g>
          ))}
        </svg>
      );
    case 'golden-gate-mist':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#1e293b" />
          <rect x="0" y="470" width="1200" height="230" fill="#0f172a" />
          <rect x="295" y="135" width="24" height="350" fill="#dc2626" />
          <rect x="855" y="155" width="24" height="330" fill="#dc2626" />
          <rect x="0" y="375" width="1200" height="20" fill="#b91c1c" />
          <path d="M0 280 Q150 375 307 145 Q585 380 867 165 Q1035 375 1200 280" fill="none" stroke="#ef4444" strokeWidth="8" />
          <ellipse cx="600" cy="450" rx="680" ry="75" fill="#e2e8f0" opacity="0.22" />
        </svg>
      );
    case 'redwood-cathedral':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#052e16" />
          <polygon points="360,0 540,0 780,700 180,700" fill="#fde047" opacity="0.13" />
          <rect x="85" y="0" width="85" height="700" fill="#271306" />
          <rect x="255" y="0" width="60" height="700" fill="#1c0d04" />
          <rect x="740" y="0" width="75" height="700" fill="#271306" />
          <rect x="980" y="0" width="95" height="700" fill="#1c0d04" />
          <path d="M0 590 Q350 530 700 580 T1200 550 L1200 700 L0 700 Z" fill="#064e3b" />
        </svg>
      );
    case 'angkor-wat-sunrise':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ak-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#311042" />
              <stop offset="55%" stopColor="#be185d" />
              <stop offset="100%" stopColor="#fb923c" />
            </linearGradient>
          </defs>
          <rect width="1200" height="700" fill={`url(#${uid}-ak-sky)`} />
          <circle cx="600" cy="340" r="82" fill="#fde68a" opacity="0.88" />
          <path d="M240 480 L300 330 L345 480 Z M420 480 L485 260 L545 480 Z M545 480 L600 190 L655 480 Z M655 480 L715 260 L780 480 Z M855 480 L900 330 L960 480 Z" fill="#1e1033" />
          <rect x="210" y="455" width="780" height="45" fill="#1e1033" />
          <rect x="0" y="500" width="1200" height="200" fill="#2e1065" opacity="0.88" />
        </svg>
      );
    case 'petronas-twins-night':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#09101d" />
          <rect x="405" y="165" width="78" height="390" fill="#334155" />
          <polygon points="444,65 462,165 426,165" fill="#67e8f9" />
          <rect x="715" y="165" width="78" height="390" fill="#334155" />
          <polygon points="754,65 772,165 736,165" fill="#67e8f9" />
          <rect x="483" y="340" width="232" height="18" fill="#a5f3fc" opacity="0.85" />
          <rect x="0" y="555" width="1200" height="145" fill="#064e3b" />
        </svg>
      );
    case 'andromeda-core':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#050516" />
          <g transform="translate(600 340) rotate(-18)">
            <ellipse rx="460" ry="135" fill="#7c3aed" opacity="0.24" />
            <ellipse rx="320" ry="88" fill="#a855f7" opacity="0.32" />
            <ellipse rx="170" ry="48" fill="#fbbf24" opacity="0.48" />
            <circle r="48" fill="#fef3c7" opacity="0.92" />
          </g>
        </svg>
      );
    case 'saturn-rings-orbit':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#050b1d" />
          <g transform="translate(680 320) rotate(-16)">
            <ellipse rx="340" ry="68" fill="none" stroke="#fde047" strokeWidth="26" opacity="0.48" />
            <ellipse rx="275" ry="52" fill="none" stroke="#7dd3fc" strokeWidth="14" opacity="0.45" />
            <circle r="135" fill="#d97706" />
            <path d="M -340 0 A 340 68 0 0 0 340 0" fill="none" stroke="#fde68a" strokeWidth="22" opacity="0.72" />
          </g>
        </svg>
      );
    case 'cyberpunk-metropolis':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#09061d" />
          <rect x="120" y="180" width="140" height="400" fill="#1e1b4b" stroke="#22d3ee" strokeWidth="3" />
          <rect x="330" y="120" width="165" height="460" fill="#2e1065" stroke="#ec4899" strokeWidth="3" />
          <rect x="590" y="150" width="170" height="430" fill="#0f172a" stroke="#22d3ee" strokeWidth="3" />
          <rect x="850" y="190" width="180" height="390" fill="#3b0764" stroke="#f472b6" strokeWidth="3" />
          <rect x="0" y="540" width="1200" height="160" fill="#040712" />
        </svg>
      );
    case 'crystal-ice-cavern':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#082f49" />
          <polygon points="80,0 240,0 165,280" fill="#38bdf8" opacity="0.38" />
          <polygon points="480,0 640,0 560,240" fill="#bae6fd" opacity="0.32" />
          <polygon points="900,0 1070,0 985,300" fill="#7dd3fc" opacity="0.35" />
          <polygon points="150,700 310,410 470,700" fill="#0284c7" opacity="0.55" />
          <polygon points="710,700 880,380 1060,700" fill="#38bdf8" opacity="0.45" />
        </svg>
      );
    case 'cherry-blossom-river':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#2e1042" />
          <circle cx="240" cy="210" r="145" fill="#f472b6" opacity="0.34" />
          <circle cx="960" cy="240" r="165" fill="#fb7185" opacity="0.3" />
          <path d="M0 490 Q360 440 720 495 T1200 470 L1200 700 L0 700 Z" fill="#1e1b4b" />
          <ellipse cx="480" cy="580" rx="220" ry="18" fill="#fbcfe8" opacity="0.28" />
        </svg>
      );
    case 'starlight-observatory':
      return (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className={`w-full h-full ${className}`} aria-hidden="true">
          <rect width="1200" height="700" fill="#030718" />
          <path d="M-40 460 Q450 180 1220 80 L1220 220 Q500 340 -40 580 Z" fill="#6366f1" opacity="0.24" />
          <path d="M0 540 Q480 460 1200 540 L1200 700 L0 700 Z" fill="#0f172a" />
          <circle cx="780" cy="465" r="78" fill="#cbd5e1" opacity="0.88" />
          <rect x="700" y="465" width="160" height="90" fill="#94a3b8" />
        </svg>
      );
    default:
      return null;
  }
}
