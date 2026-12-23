import React from 'react';
import type { CharacterDef } from '../types/game';

interface Props {
  character: CharacterDef;
  size?: number;
}

export const CharacterPortrait: React.FC<Props> = ({ character, size = 76 }) => {
  const v = character.visuals;
  const uid = `p-${character.id}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      style={{
        borderRadius: 10,
        border: '2px solid #020617',
        boxShadow: `inset 0 0 18px rgba(0,0,0,0.75), 0 0 12px ${v.glow}33`,
        background: '#050811',
        flexShrink: 0,
      }}
      aria-label={character.name}
    >
      <defs>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor={v.glow} stopOpacity="0.48" />
          <stop offset="55%" stopColor="#111827" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#03050a" stopOpacity="1" />
        </radialGradient>
        <linearGradient id={`${uid}-suit`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={v.suitPrimary} />
          <stop offset="65%" stopColor={v.suitPrimary} stopOpacity="0.88" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id={`${uid}-skin`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={v.skin} />
          <stop offset="72%" stopColor={v.skin} stopOpacity="0.86" />
          <stop offset="100%" stopColor="#1e1b18" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={v.glow} stopOpacity="0.9" />
          <stop offset="30%" stopColor={v.glow} stopOpacity="0" />
          <stop offset="75%" stopColor={v.accent} stopOpacity="0" />
          <stop offset="100%" stopColor={v.accent} stopOpacity="0.7" />
        </linearGradient>
      </defs>

      {/* Atmospheric Dark Cinematic Backdrop */}
      <rect width="120" height="120" fill={`url(#${uid}-bg)`} />

      {/* Dramatic volumetric light rays */}
      <g opacity="0.18">
        <polygon points="60,55 0,0 24,0" fill={v.glow} />
        <polygon points="60,55 120,0 96,0" fill={v.glow} />
        <polygon points="60,55 0,72 0,48" fill={v.accent} />
        <polygon points="60,55 120,72 120,48" fill={v.accent} />
      </g>

      {/* Heroic Cape */}
      {v.cape && (
        <path
          d="M8 120 L26 68 L94 68 L112 120 Z"
          fill={v.cape}
          stroke="#020617"
          strokeWidth="3"
        />
      )}

      {/* Muscular Trapezius & Broad Shoulders (Mortal Kombat Heroic Bust) */}
      <path
        d="M12 120 C16 88 32 76 60 76 C88 76 104 88 108 120 Z"
        fill={`url(#${uid}-suit)`}
        stroke="#020617"
        strokeWidth="3"
      />
      {/* Chest Armor Plating / Pectoral Depth */}
      <path
        d="M34 120 L42 84 L60 90 L78 84 L86 120 Z"
        fill={v.suitSecondary}
        opacity="0.88"
        stroke="#020617"
        strokeWidth="2"
      />
      {/* Shoulder Rim Highlight */}
      <path
        d="M14 118 C18 89 34 78 60 78 C86 78 102 89 106 118"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="3"
      />

      {/* Neck with dramatic shadow */}
      <path d="M48 80 L50 64 L70 64 L72 80 Z" fill={`url(#${uid}-skin)`} stroke="#020617" strokeWidth="2" />
      <path d="M50 66 Q60 74 70 66 L70 72 Q60 78 50 72 Z" fill="rgba(0,0,0,0.45)" />

      {/* Emblem */}
      {v.emblem === 'ARC' && (
        <polygon points="60,108 51,93 69,93" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2.5" />
      )}
      {v.emblem === '4' && (
        <g>
          <circle cx="60" cy="100" r="10" fill="#F8FAFC" stroke="#020617" strokeWidth="2" />
          <text x="60" y="105" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0284C7">
            4
          </text>
        </g>
      )}
      {v.emblem === 'X' && (
        <g stroke="#FACC15" strokeWidth="3.5">
          <line x1="52" y1="92" x2="68" y2="108" />
          <line x1="68" y1="92" x2="52" y2="108" />
        </g>
      )}

      {/* Human Torch Flame Crown */}
      {v.headStyle === 'torch_flame' && (
        <path
          d="M32 56 L38 14 L52 32 L60 8 L70 30 L82 14 L88 56 Z"
          fill="#F97316"
          stroke="#FEF08A"
          strokeWidth="2.5"
        />
      )}

      {/* Ears / Bark / Hood behind head */}
      {(v.headStyle === 'panther_mask' ||
        v.headStyle === 'killmonger_mask' ||
        v.headStyle === 'rocket_ears') && (
        <g
          fill={v.headStyle === 'rocket_ears' ? '#78350F' : '#0F172A'}
          stroke="#020617"
          strokeWidth="2.5"
        >
          <polygon points="36,42 33,15 51,32" />
          <polygon points="84,42 87,15 69,32" />
        </g>
      )}
      {v.headStyle === 'groot_bark' && (
        <path
          d="M35 50 L37 16 L49 28 L60 11 L71 28 L83 18 L85 50 Z"
          fill="#78350F"
          stroke="#020617"
          strokeWidth="2.5"
        />
      )}
      {(v.headStyle === 'doom_hood' || v.headStyle === 'ghost_hood') && (
        <path
          d="M28 82 C25 26 40 16 60 16 C80 16 95 26 92 82 Z"
          fill={v.headStyle === 'doom_hood' ? '#166534' : '#E2E8F0'}
          stroke="#020617"
          strokeWidth="3"
        />
      )}

      {/* Sculpted Realistic Face / Jaw */}
      <path
        d="M37 46 C37 24 83 24 83 46 L80 61 L69 72 L60 75 L51 72 L40 61 Z"
        fill={`url(#${uid}-skin)`}
        stroke="#020617"
        strokeWidth="3"
      />

      {/* Dramatic Shadow Half-Tone on Face */}
      <path
        d="M60 25 C77 25 83 34 83 46 L80 61 L69 72 L60 75 Z"
        fill="rgba(0,0,0,0.22)"
      />

      {/* Character-Specific High-Detail Helmets & Masks */}
      {v.headStyle === 'iron_helmet' && (
        <g>
          <path
            d="M37 46 C37 23 83 23 83 46 L80 62 L69 73 L60 75 L51 73 L40 62 Z"
            fill="#B91C1C"
            stroke="#020617"
            strokeWidth="3"
          />
          <path
            d="M44 36 L76 36 L73 66 L60 71 L47 66 Z"
            fill="#FACC15"
            stroke="#020617"
            strokeWidth="2.2"
          />
          <polygon points="46,47 57,49 56,53 46,51" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.2" />
          <polygon points="74,47 63,49 64,53 74,51" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.2" />
          <line x1="51" y1="62" x2="69" y2="62" stroke="#92400E" strokeWidth="2" />
        </g>
      )}

      {(v.headStyle === 'cap_helmet' ||
        v.headStyle === 'red_guardian_helm' ||
        v.headStyle === 'usagent_helm') && (
        <g>
          <path
            d="M36 52 C36 22 84 22 84 52 L75 56 L68 52 L52 52 L45 56 Z"
            fill={v.suitPrimary}
            stroke="#020617"
            strokeWidth="2.5"
          />
          <text x="60" y="42" textAnchor="middle" fontSize="15" fontWeight="900" fill="#F8FAFC">
            {v.headStyle === 'cap_helmet' ? 'A' : v.headStyle === 'red_guardian_helm' ? '★' : 'U'}
          </text>
          <rect x="46" y="49" width="8" height="3.5" rx="1" fill="#0F172A" />
          <rect x="66" y="49" width="8" height="3.5" rx="1" fill="#0F172A" />
          <line x1="53" y1="64" x2="67" y2="64" stroke="#7C2D12" strokeWidth="2.2" />
        </g>
      )}

      {v.headStyle === 'spider_mask' && (
        <g>
          <path
            d="M37 46 C37 24 83 24 83 46 L80 61 L69 72 L60 75 L51 72 L40 61 Z"
            fill="#DC2626"
            stroke="#020617"
            strokeWidth="3"
          />
          {/* Webbing lines */}
          <g stroke="#020617" strokeWidth="1" opacity="0.45">
            <line x1="60" y1="26" x2="60" y2="74" />
            <line x1="40" y1="48" x2="80" y2="48" />
            <line x1="44" y1="33" x2="76" y2="66" />
            <line x1="76" y1="33" x2="44" y2="66" />
          </g>
          <polygon points="41,44 57,51 45,57" fill="#FFFFFF" stroke="#020617" strokeWidth="2.8" />
          <polygon points="79,44 63,51 75,57" fill="#FFFFFF" stroke="#020617" strokeWidth="2.8" />
        </g>
      )}

      {v.headStyle === 'wolverine_cowl' && (
        <g>
          <path d="M36 48 C36 22 84 22 84 48 Z" fill="#FACC15" stroke="#020617" strokeWidth="2.5" />
          <polygon points="45,48 20,18 37,53" fill="#0F172A" stroke="#020617" strokeWidth="2.2" />
          <polygon points="75,48 100,18 83,53" fill="#0F172A" stroke="#020617" strokeWidth="2.2" />
          <polygon points="44,46 56,49 46,51" fill="#FFFFFF" />
          <polygon points="76,46 64,49 74,51" fill="#FFFFFF" />
          <path d="M51 63 L69 63" stroke="#0F172A" strokeWidth="2.5" />
        </g>
      )}

      {v.headStyle === 'cyclops_visor' && (
        <g>
          <path d="M36 44 C38 22 82 22 84 44 Z" fill="#78350F" />
          <rect
            x="36"
            y="43"
            width="48"
            height="11"
            rx="3"
            fill="#EF4444"
            stroke="#FACC15"
            strokeWidth="2.4"
          />
          <line x1="40" y1="48" x2="80" y2="48" stroke="#FEF2F2" strokeWidth="2" />
        </g>
      )}

      {v.headStyle === 'magneto_helm' && (
        <path
          d="M33 62 C31 24 44 19 60 19 C76 19 89 24 87 62 L77 56 L72 41 L60 48 L48 41 L43 56 Z"
          fill="#991B1B"
          stroke="#6B21A8"
          strokeWidth="2.8"
        />
      )}

      {(v.headStyle === 'panther_mask' || v.headStyle === 'killmonger_mask') && (
        <g>
          <path
            d="M37 46 C37 24 83 24 83 46 L80 61 L69 72 L60 75 L51 72 L40 61 Z"
            fill="#0F172A"
            stroke="#020617"
            strokeWidth="3"
          />
          <polygon points="43,47 56,51 46,54" fill={v.accent} />
          <polygon points="77,47 64,51 74,54" fill={v.accent} />
          <path d="M46 62 L60 66 L74 62" fill="none" stroke={v.accent} strokeWidth="1.8" opacity="0.75" />
        </g>
      )}

      {v.headStyle === 'starlord_mask' && (
        <g>
          <path
            d="M37 46 C37 24 83 24 83 46 L80 61 L69 72 L60 75 L51 72 L40 61 Z"
            fill="#64748B"
            stroke="#020617"
            strokeWidth="3"
          />
          <circle cx="49" cy="49" r="5.5" fill="#EF4444" stroke="#020617" strokeWidth="1.8" />
          <circle cx="71" cy="49" r="5.5" fill="#EF4444" stroke="#020617" strokeWidth="1.8" />
          <path d="M51 64 L69 64" stroke="#1E293B" strokeWidth="3" />
        </g>
      )}

      {v.headStyle === 'wanda_tiara' && (
        <g>
          {v.hair && <path d="M31 66 C29 22 91 22 89 66 Z" fill={v.hair} opacity="0.92" />}
          <path
            d="M40 48 C40 30 80 30 80 48 L77 62 L60 74 L43 62 Z"
            fill={`url(#${uid}-skin)`}
          />
          <polygon
            points="41,42 49,23 60,36 71,23 79,42"
            fill="#DC2626"
            stroke="#020617"
            strokeWidth="2.2"
          />
          <circle cx="51" cy="51" r="2.8" fill="#EF4444" />
          <circle cx="69" cy="51" r="2.8" fill="#EF4444" />
        </g>
      )}

      {/* Default detailed eyes, fierce brow, mouth & hair for unmasked characters */}
      {![
        'iron_helmet',
        'cap_helmet',
        'red_guardian_helm',
        'usagent_helm',
        'spider_mask',
        'wolverine_cowl',
        'cyclops_visor',
        'panther_mask',
        'killmonger_mask',
        'starlord_mask',
        'wanda_tiara',
      ].includes(v.headStyle) && (
        <g>
          {v.hair && (
            <path
              d="M35 46 C36 19 84 19 85 46 C77 33 43 33 35 46 Z"
              fill={v.hair}
              stroke="#020617"
              strokeWidth="2.2"
            />
          )}
          {/* Fierce brows */}
          <line x1="45" y1="45" x2="55" y2="48" stroke="#0F172A" strokeWidth="2.5" />
          <line x1="75" y1="45" x2="65" y2="48" stroke="#0F172A" strokeWidth="2.5" />
          {/* Eyes */}
          <circle
            cx="50"
            cy="51"
            r="3"
            fill={
              v.headStyle === 'doom_hood' || v.headStyle === 'ghost_hood'
                ? v.accent
                : v.headStyle === 'storm_hair' || v.headStyle === 'phoenix_hair'
                  ? '#FFFFFF'
                  : '#0F172A'
            }
          />
          <circle
            cx="70"
            cy="51"
            r="3"
            fill={
              v.headStyle === 'doom_hood' || v.headStyle === 'ghost_hood'
                ? v.accent
                : v.headStyle === 'storm_hair' || v.headStyle === 'phoenix_hair'
                  ? '#FFFFFF'
                  : '#0F172A'
            }
          />
          {/* Focused mouth */}
          <path d="M53 64 Q60 62 67 64" fill="none" stroke="#0F172A" strokeWidth="2.2" />
        </g>
      )}

      {/* Cinematic Rim Vignette Border */}
      <rect
        x="1"
        y="1"
        width="118"
        height="118"
        rx="8"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="2.5"
      />
    </svg>
  );
};
