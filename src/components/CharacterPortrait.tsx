import React, { useState } from 'react';
import type { CharacterDef } from '../types/game';
import { getHeroAssetUrl } from '../game/assets';

interface Props {
  character: CharacterDef;
  size?: number;
  rounded?: number;
}

export const CharacterPortrait: React.FC<Props> = ({ character, size = 76, rounded = 10 }) => {
  const [failed, setFailed] = useState(false);
  const v = character.visuals;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: rounded,
        overflow: 'hidden',
        position: 'relative',
        flexShrink: 0,
        background: `linear-gradient(145deg, ${v.suitPrimary} 0%, #090D16 100%)`,
        border: `1.5px solid ${v.glow}66`,
        boxShadow: `0 4px 12px rgba(0, 0, 0, 0.45)`,
      }}
    >
      {!failed ? (
        <img
          src={getHeroAssetUrl(character.id)}
          alt={character.name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: '50% 15%',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: Math.max(14, Math.round(size * 0.32)),
            color: '#F8FAFC',
          }}
        >
          {character.name.slice(0, 2).toUpperCase()}
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(0,0,0,0) 58%, rgba(2,6,23,0.58) 100%)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
