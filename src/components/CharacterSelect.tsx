import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Shuffle, Shield, Zap, Flame, Wind } from 'lucide-react';
import { CHARACTERS, getCharactersByFaction } from '../data/characters';
import { FACTIONS } from '../data/stages';
import type { CharacterDef, FactionId, GameMode } from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
import { sound } from '../game/sound';

interface Props {
  mode: GameMode;
  p1: CharacterDef;
  p2: CharacterDef;
  onSelectP1: (c: CharacterDef) => void;
  onSelectP2: (c: CharacterDef) => void;
  onBack: () => void;
  onContinue: () => void;
}

export const CharacterSelect: React.FC<Props> = ({
  mode,
  p1,
  p2,
  onSelectP1,
  onSelectP2,
  onBack,
  onContinue,
}) => {
  const [activeSlot, setActiveSlot] = useState<1 | 2>(1);
  const [factionFilter, setFactionFilter] = useState<FactionId | 'all'>('all');

  const visibleChars = getCharactersByFaction(factionFilter);

  const handlePick = (c: CharacterDef) => {
    sound.unlock();
    sound.play('ui');
    if (activeSlot === 1) {
      onSelectP1(c);
      setActiveSlot(2);
    } else {
      onSelectP2(c);
    }
  };

  const handleRandomBoth = () => {
    sound.play('ui');
    const r1 = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
    let r2 = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
    if (r2.id === r1.id) {
      r2 = CHARACTERS[(CHARACTERS.indexOf(r1) + 7) % CHARACTERS.length];
    }
    onSelectP1(r1);
    onSelectP2(r2);
  };

  return (
    <div className="comic-bg" style={{ minHeight: '100dvh' }}>
      <div className="select-shell">
        {/* Top bar */}
        <div className="topbar">
          <button
            type="button"
            className="comic-btn btn-secondary"
            style={{ padding: '8px 14px', borderRadius: 8, fontSize: '0.84rem' }}
            onClick={() => {
              sound.play('ui');
              onBack();
            }}
          >
            <ArrowLeft size={16} /> MENU
          </button>

          <div style={{ textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 'clamp(1.3rem, 3vw, 2rem)' }}>
              PILIH KARAKTER MARVEL
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>
              Tap slot Player 1 atau Player 2 lalu pilih jagoan dari 6 faksi ({CHARACTERS.length}{' '}
              karakter)
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="comic-btn btn-secondary"
              style={{ padding: '8px 12px', borderRadius: 8, fontSize: '0.8rem' }}
              onClick={handleRandomBoth}
            >
              <Shuffle size={15} /> ACAK
            </button>
            <button
              type="button"
              className="comic-btn btn-gold"
              style={{ padding: '8px 16px', borderRadius: 8, fontSize: '0.86rem' }}
              onClick={() => {
                sound.play('bell');
                onContinue();
              }}
            >
              {mode === 'trial' ? 'MULAI TRIAL' : 'PILIH EARTH'} <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Active Player Selector Toggle */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="comic-btn"
            style={{
              padding: '7px 18px',
              borderRadius: 8,
              fontSize: '0.85rem',
              background: activeSlot === 1 ? '#00D2FF' : '#151E34',
              color: activeSlot === 1 ? '#020617' : '#94A3B8',
              borderColor: activeSlot === 1 ? '#FFFFFF' : '#26324D',
            }}
            onClick={() => setActiveSlot(1)}
          >
            MEMILIH: PLAYER 1 ({p1.name})
          </button>
          <button
            type="button"
            className="comic-btn"
            style={{
              padding: '7px 18px',
              borderRadius: 8,
              fontSize: '0.85rem',
              background: activeSlot === 2 ? '#FF9F1C' : '#151E34',
              color: activeSlot === 2 ? '#020617' : '#94A3B8',
              borderColor: activeSlot === 2 ? '#FFFFFF' : '#26324D',
            }}
            onClick={() => setActiveSlot(2)}
          >
            MEMILIH: {mode === 'ai' ? 'AI OPPONENT' : mode === 'trial' ? 'DUMMY LATIHAN' : 'PLAYER 2'} ({p2.name})
          </button>
        </div>

        {/* Faction Filter Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 6,
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          <button
            type="button"
            className="comic-btn"
            style={{
              padding: '6px 12px',
              borderRadius: 7,
              fontSize: '0.76rem',
              background: factionFilter === 'all' ? '#E62429' : '#111827',
              color: '#FFFFFF',
              borderColor: factionFilter === 'all' ? '#FFFFFF' : '#26324D',
            }}
            onClick={() => setFactionFilter('all')}
          >
            SEMUA ({CHARACTERS.length})
          </button>
          {FACTIONS.map((fac) => {
            const count = CHARACTERS.filter((c) => c.faction === fac.id).length;
            const active = factionFilter === fac.id;
            return (
              <button
                key={fac.id}
                type="button"
                className="comic-btn"
                style={{
                  padding: '6px 12px',
                  borderRadius: 7,
                  fontSize: '0.76rem',
                  background: active ? fac.color : '#111827',
                  color: active && fac.id === 'xmen' ? '#020617' : '#FFFFFF',
                  borderColor: active ? '#FFFFFF' : fac.color,
                }}
                onClick={() => setFactionFilter(fac.id)}
              >
                {fac.shortName} ({count})
              </button>
            );
          })}
        </div>

        {/* Main 3-Column Selection Layout (collapses cleanly on mobile) */}
        <div className="select-main">
          {/* Player 1 Detail Card */}
          <FighterPreviewCard
            playerLabel="PLAYER 1"
            accent="#00D2FF"
            char={p1}
            isActive={activeSlot === 1}
            onActivate={() => setActiveSlot(1)}
          />

          {/* Center Roster Grid */}
          <div className="comic-card" style={{ borderRadius: 10, padding: 10 }}>
            <div className="roster-grid">
              {visibleChars.map((c) => {
                const isP1 = p1.id === c.id;
                const isP2 = p2.id === c.id;
                const fac = FACTIONS.find((f) => f.id === c.faction);
                const tileClass =
                  isP1 && isP2
                    ? 'char-tile both-selected'
                    : isP1
                      ? 'char-tile p1-selected'
                      : isP2
                        ? 'char-tile p2-selected'
                        : 'char-tile';

                return (
                  <button
                    key={c.id}
                    type="button"
                    className={tileClass}
                    onClick={() => handlePick(c)}
                  >
                    {/* P1 / P2 corner pills */}
                    {(isP1 || isP2) && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          display: 'flex',
                          gap: 3,
                        }}
                      >
                        {isP1 && (
                          <span
                            style={{
                              background: '#00D2FF',
                              color: '#020617',
                              fontSize: '0.62rem',
                              fontWeight: 900,
                              padding: '1px 4px',
                              borderRadius: 4,
                            }}
                          >
                            P1
                          </span>
                        )}
                        {isP2 && (
                          <span
                            style={{
                              background: '#FF9F1C',
                              color: '#020617',
                              fontSize: '0.62rem',
                              fontWeight: 900,
                              padding: '1px 4px',
                              borderRadius: 4,
                            }}
                          >
                            {mode === 'ai' ? 'AI' : 'P2'}
                          </span>
                        )}
                      </div>
                    )}

                    <CharacterPortrait character={c} size={64} />
                    <div
                      className="font-tech"
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        textAlign: 'center',
                        lineHeight: 1.15,
                        color: '#F8FAFC',
                      }}
                    >
                      {c.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.62rem',
                        color: fac?.color ?? '#94A3B8',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                      }}
                    >
                      {fac?.shortName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player 2 Detail Card */}
          <FighterPreviewCard
            playerLabel={mode === 'ai' ? 'AI OPPONENT (P2)' : 'PLAYER 2'}
            accent="#FF9F1C"
            char={p2}
            isActive={activeSlot === 2}
            onActivate={() => setActiveSlot(2)}
          />
        </div>
      </div>
    </div>
  );
};

interface CardProps {
  playerLabel: string;
  accent: string;
  char: CharacterDef;
  isActive: boolean;
  onActivate: () => void;
}

const FighterPreviewCard: React.FC<CardProps> = ({
  playerLabel,
  accent,
  char,
  isActive,
  onActivate,
}) => {
  const fac = FACTIONS.find((f) => f.id === char.faction);
  return (
    <div
      className="comic-card fighter-panel"
      onClick={onActivate}
      style={{
        borderColor: isActive ? accent : '#27324F',
        boxShadow: isActive ? `0 0 0 2px ${accent}44, 4px 4px 0 #020408` : '4px 4px 0 #020408',
        cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span
          className="font-tech"
          style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color: accent,
            letterSpacing: '0.08em',
          }}
        >
          {playerLabel}
        </span>
        <span
          style={{
            fontSize: '0.68rem',
            padding: '2px 7px',
            borderRadius: 4,
            background: `${fac?.color ?? '#334155'}33`,
            border: `1px solid ${fac?.color ?? '#475569'}`,
            color: '#F8FAFC',
            fontWeight: 700,
          }}
        >
          {fac?.name}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <CharacterPortrait character={char} size={78} />
        <div>
          <div className="font-display" style={{ fontSize: '1.45rem', lineHeight: 1.05 }}>
            {char.name}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8' }}>{char.alias}</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '0.68rem',
                background: '#0F172A',
                padding: '2px 6px',
                borderRadius: 4,
                color: '#E2E8F0',
                border: '1px solid #334155',
              }}
            >
              HP {char.stats.hp}
            </span>
            {char.canFly && (
              <span
                style={{
                  fontSize: '0.68rem',
                  background: '#0C4A6E',
                  padding: '2px 6px',
                  borderRadius: 4,
                  color: '#7DD3FC',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <Wind size={11} /> FLY
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stat Bars */}
      <div style={{ display: 'grid', gap: 5, fontSize: '0.72rem' }}>
        <StatRow label="ATK" val={char.stats.attack} color="#EF4444" />
        <StatRow label="DEF" val={char.stats.defense} color="#3B82F6" />
        <StatRow label="PWR" val={char.stats.power} color="#FACC15" />
      </div>

      {/* Superpowers Breakdown */}
      <div style={{ display: 'grid', gap: 6 }}>
        <div className="skill-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.73rem', fontWeight: 700, color: '#38BDF8' }}>
            <Zap size={13} /> SKILL 1: {char.skill1.name}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94A3B8', marginTop: 2 }}>
            {char.skill1.description}
          </div>
        </div>

        <div className="skill-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.73rem', fontWeight: 700, color: '#A855F7' }}>
            <Shield size={13} /> SKILL 2: {char.skill2.name}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94A3B8', marginTop: 2 }}>
            {char.skill2.description}
          </div>
        </div>

        <div className="skill-box" style={{ borderColor: '#F59E0B66' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.74rem', fontWeight: 800, color: '#FACC15' }}>
            <Flame size={13} /> ULTIMATE: {char.ultimate.name}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#CBD5E1', marginTop: 2 }}>
            {char.ultimate.description}
          </div>
        </div>

        <div style={{ fontSize: '0.68rem', color: '#94A3B8', padding: '0 2px' }}>
          <strong style={{ color: '#4ADE80' }}>Pasif — {char.passive.name}:</strong>{' '}
          {char.passive.description}
        </div>
      </div>
    </div>
  );
};

const StatRow: React.FC<{ label: string; val: number; color: string }> = ({ label, val, color }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '34px 1fr 22px', alignItems: 'center', gap: 6 }}>
    <span className="font-tech" style={{ color: '#94A3B8', fontWeight: 700 }}>
      {label}
    </span>
    <div className="stat-bar-track">
      <div className="stat-bar-fill" style={{ width: `${val * 10}%`, background: color }} />
    </div>
    <span style={{ textAlign: 'right', fontWeight: 700, color: '#E2E8F0' }}>{val}</span>
  </div>
);
