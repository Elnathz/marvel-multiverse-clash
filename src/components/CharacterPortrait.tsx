import React from 'react';
import type { CharacterDef } from '../types/game';

interface Props {
  character: CharacterDef;
  size?: number;
}

export const CharacterPortrait: React.FC<Props> = ({ character, size = 76 }) => {
  const v = character.visuals;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        borderRadius: 8,
        border: '2px solid #020617',
        background: `radial-gradient(circle at 50% 35%, ${v.glow}44 0%, #0b1120 75%)`,
        flexShrink: 0,
      }}
      aria-label={character.name}
    >
      {/* Subtle comic sunburst lines */}
      <g opacity="0.16" stroke={v.glow} strokeWidth="2">
        <line x1="50" y1="50" x2="0" y2="10" />
        <line x1="50" y1="50" x2="100" y2="10" />
        <line x1="50" y1="50" x2="0" y2="90" />
        <line x1="50" y1="50" x2="100" y2="90" />
        <line x1="50" y1="50" x2="50" y2="0" />
      </g>

      {/* Cape */}
      {v.cape && (
        <path
          d="M15 100 L28 58 L72 58 L85 100 Z"
          fill={v.cape}
          stroke="#020617"
          strokeWidth="2.5"
        />
      )}

      {/* Shoulders / Suit */}
      <path
        d="M18 100 C20 74 33 66 50 66 C67 66 80 74 82 100 Z"
        fill={v.suitPrimary}
        stroke="#020617"
        strokeWidth="3"
      />
      <path
        d="M36 100 L42 72 L58 72 L64 100 Z"
        fill={v.suitSecondary}
        opacity="0.88"
      />

      {/* Chest emblem hint */}
      {v.emblem === 'ARC' && (
        <circle cx="50" cy="84" r="6" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
      )}
      {v.emblem === '4' && (
        <g>
          <circle cx="50" cy="84" r="8" fill="#F8FAFC" />
          <text
            x="50"
            y="88"
            textAnchor="middle"
            fontSize="12"
            fontWeight="900"
            fill="#0284C7"
          >
            4
          </text>
        </g>
      )}
      {v.emblem === 'X' && (
        <g stroke="#FACC15" strokeWidth="3">
          <line x1="44" y1="78" x2="56" y2="90" />
          <line x1="56" y1="78" x2="44" y2="90" />
        </g>
      )}

      {/* Human Torch head flames */}
      {v.headStyle === 'torch_flame' && (
        <path
          d="M28 48 L34 14 L46 28 L52 8 L62 28 L72 16 L72 48 Z"
          fill="#F97316"
          stroke="#FEF08A"
          strokeWidth="2"
        />
      )}

      {/* Ears / Horns / Bark behind head */}
      {(v.headStyle === 'panther_mask' ||
        v.headStyle === 'killmonger_mask' ||
        v.headStyle === 'rocket_ears') && (
        <g fill={v.headStyle === 'rocket_ears' ? '#78350F' : '#0F172A'} stroke="#020617" strokeWidth="2">
          <polygon points="30,36 28,15 44,28" />
          <polygon points="70,36 72,15 56,28" />
        </g>
      )}

      {v.headStyle === 'groot_bark' && (
        <path
          d="M29 44 L31 16 L41 26 L50 12 L59 26 L69 17 L71 44 Z"
          fill="#78350F"
          stroke="#020617"
          strokeWidth="2.5"
        />
      )}

      {/* Hoods */}
      {(v.headStyle === 'doom_hood' || v.headStyle === 'ghost_hood') && (
        <path
          d="M24 68 C22 24 34 16 50 16 C66 16 78 24 76 68 Z"
          fill={v.headStyle === 'doom_hood' ? '#166534' : '#E2E8F0'}
          stroke="#020617"
          strokeWidth="3"
        />
      )}

      {/* Base Head */}
      <circle
        cx="50"
        cy="44"
        r="21"
        fill={v.skin}
        stroke="#020617"
        strokeWidth="3"
      />

      {/* Head Style Specific Overlays */}
      {v.headStyle === 'iron_helmet' && (
        <g>
          <circle cx="50" cy="44" r="21" fill="#B91C1C" stroke="#020617" strokeWidth="3" />
          <path d="M35 34 L65 34 L61 59 L39 59 Z" fill="#FACC15" stroke="#020617" strokeWidth="2" />
          <rect x="38" y="40" width="9" height="4" rx="1" fill="#38BDF8" />
          <rect x="53" y="40" width="9" height="4" rx="1" fill="#38BDF8" />
        </g>
      )}

      {(v.headStyle === 'cap_helmet' ||
        v.headStyle === 'red_guardian_helm' ||
        v.headStyle === 'usagent_helm') && (
        <g>
          <path
            d="M29 44 C29 22 71 22 71 44 L71 48 L29 48 Z"
            fill={v.suitPrimary}
            stroke="#020617"
            strokeWidth="2.5"
          />
          <text x="50" y="37" textAnchor="middle" fontSize="13" fontWeight="900" fill="#F8FAFC">
            {v.headStyle === 'cap_helmet' ? 'A' : v.headStyle === 'red_guardian_helm' ? '★' : 'U'}
          </text>
          <circle cx="42" cy="46" r="2.2" fill="#0F172A" />
          <circle cx="58" cy="46" r="2.2" fill="#0F172A" />
        </g>
      )}

      {v.headStyle === 'spider_mask' && (
        <g>
          <circle cx="50" cy="44" r="21" fill="#DC2626" stroke="#020617" strokeWidth="3" />
          <polygon points="34,40 46,44 37,49" fill="#FFFFFF" stroke="#020617" strokeWidth="2" />
          <polygon points="66,40 54,44 63,49" fill="#FFFFFF" stroke="#020617" strokeWidth="2" />
        </g>
      )}

      {v.headStyle === 'wolverine_cowl' && (
        <g>
          <path d="M29 42 C29 22 71 22 71 42 Z" fill="#FACC15" stroke="#020617" strokeWidth="2.5" />
          <polygon points="36,42 18,20 30,45" fill="#0F172A" stroke="#020617" strokeWidth="2" />
          <polygon points="64,42 82,20 70,45" fill="#0F172A" stroke="#020617" strokeWidth="2" />
          <rect x="38" y="40" width="8" height="3.5" fill="#FFFFFF" />
          <rect x="54" y="40" width="8" height="3.5" fill="#FFFFFF" />
        </g>
      )}

      {v.headStyle === 'cyclops_visor' && (
        <g>
          <path d="M29 39 C31 21 69 21 71 39 Z" fill="#78350F" />
          <rect x="30" y="38" width="40" height="9" rx="3" fill="#EF4444" stroke="#FACC15" strokeWidth="2" />
        </g>
      )}

      {v.headStyle === 'magneto_helm' && (
        <path
          d="M27 50 C25 22 36 18 50 18 C64 18 75 22 73 50 L64 46 L60 34 L50 40 L40 34 L36 46 Z"
          fill="#991B1B"
          stroke="#6B21A8"
          strokeWidth="2.5"
        />
      )}

      {(v.headStyle === 'panther_mask' || v.headStyle === 'killmonger_mask') && (
        <g>
          <circle cx="50" cy="44" r="21" fill="#0F172A" stroke="#020617" strokeWidth="3" />
          <polygon points="36,41 46,44 38,47" fill={v.accent} />
          <polygon points="64,41 54,44 62,47" fill={v.accent} />
        </g>
      )}

      {v.headStyle === 'starlord_mask' && (
        <g>
          <circle cx="50" cy="44" r="21" fill="#64748B" stroke="#020617" strokeWidth="3" />
          <circle cx="41" cy="42" r="4.5" fill="#EF4444" stroke="#020617" strokeWidth="1.5" />
          <circle cx="59" cy="42" r="4.5" fill="#EF4444" stroke="#020617" strokeWidth="1.5" />
        </g>
      )}

      {v.headStyle === 'wanda_tiara' && (
        <g>
          {v.hair && <path d="M26 52 C24 22 76 22 74 52 Z" fill={v.hair} opacity="0.9" />}
          <circle cx="50" cy="46" r="18" fill={v.skin} />
          <polygon points="34,36 41,22 50,32 59,22 66,36" fill="#DC2626" stroke="#020617" strokeWidth="2" />
          <circle cx="43" cy="46" r="2.5" fill="#EF4444" />
          <circle cx="57" cy="46" r="2.5" fill="#EF4444" />
        </g>
      )}

      {/* Default hair + eyes for non-masked heroes */}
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
              d="M28 42 C29 20 71 20 72 42 C65 31 35 31 28 42 Z"
              fill={v.hair}
              stroke="#020617"
              strokeWidth="2"
            />
          )}
          <circle
            cx="42"
            cy="44"
            r="3"
            fill={v.headStyle === 'doom_hood' || v.headStyle === 'ghost_hood' ? v.accent : '#0F172A'}
          />
          <circle
            cx="58"
            cy="44"
            r="3"
            fill={v.headStyle === 'doom_hood' || v.headStyle === 'ghost_hood' ? v.accent : '#0F172A'}
          />
        </g>
      )}
    </svg>
  );
};
