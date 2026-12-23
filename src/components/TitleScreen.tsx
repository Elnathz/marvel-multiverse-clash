import React from 'react';
import { Swords, Users, Bot, Smartphone, Keyboard, Sparkles } from 'lucide-react';
import { FACTIONS } from '../data/stages';
import { CHARACTERS } from '../data/characters';
import type { GameMode } from '../types/game';
import { sound } from '../game/sound';

interface Props {
  mode: GameMode;
  onSelectMode: (m: GameMode) => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<Props> = ({ mode, onSelectMode, onStart }) => {
  return (
    <div className="title-screen comic-bg">
      <div className="marvel-badge">MARVEL MULTIVERSE EDITION</div>

      <h1 className="hero-title">
        MULTIVERSE
        <br />
        CLASH 1V1
      </h1>

      <p className="hero-subtitle">
        Pilih petarung dari <strong>{CHARACTERS.length} karakter Marvel</strong> lintas 6 faksi ikonik
        dan bertarung 1 vs 1 di 4 semesta Multiverse — siap dimainkan di PC maupun HP.
      </p>

      {/* Mode selector */}
      <div className="mode-grid">
        <button
          type="button"
          className={`mode-card ${mode === '2p' ? 'active' : ''}`}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            onSelectMode('2p');
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Users size={22} color="#00D2FF" />
            <span className="font-display" style={{ fontSize: '1.25rem' }}>
              2P LOCAL VERSUS
            </span>
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94A3B8', lineHeight: 1.4 }}>
            Player 1 vs Player 2 langsung di satu perangkat (Keyboard dual-player atau Touch Pad
            ganda di layar sentuh).
          </div>
        </button>

        <button
          type="button"
          className={`mode-card ${mode === 'ai' ? 'active' : ''}`}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            onSelectMode('ai');
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Bot size={22} color="#FF9F1C" />
            <span className="font-display" style={{ fontSize: '1.25rem' }}>
              1P VS AI BATTLE
            </span>
          </div>
          <div style={{ fontSize: '0.84rem', color: '#94A3B8', lineHeight: 1.4 }}>
            Pilih karaktermu dan tantang lawan AI — ideal untuk main solo di HP dengan gamepad
            sentuh ergonomis.
          </div>
        </button>
      </div>

      <button
        type="button"
        className="comic-btn btn-primary"
        style={{
          fontSize: '1.3rem',
          padding: '15px 44px',
          borderRadius: 10,
        }}
        onClick={() => {
          sound.unlock();
          sound.play('bell');
          onStart();
        }}
      >
        <Swords size={22} />
        PILIH KARAKTER &amp; MULAI
      </button>

      {/* Factions showcase strip */}
      <div className="faction-pills">
        {FACTIONS.map((fac) => (
          <span
            key={fac.id}
            className="faction-pill"
            style={{ borderColor: fac.color, color: '#F8FAFC' }}
          >
            <span
              style={{
                display: 'inline-block',
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: fac.color,
                marginRight: 6,
              }}
            />
            {fac.name}
          </span>
        ))}
      </div>

      {/* Quick Control Info Cards */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 12,
          marginTop: 24,
          maxWidth: 820,
        }}
      >
        <div
          className="comic-card"
          style={{ padding: '10px 14px', borderRadius: 8, fontSize: '0.78rem', color: '#CBD5E1' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              color: '#00D2FF',
              fontWeight: 700,
              marginBottom: 3,
            }}
          >
            <Keyboard size={15} /> PLAYER 1 (PC)
          </div>
          <code>W A S D</code> Gerak / Lompat / Block &bull; <code>F</code> Serang &bull;{' '}
          <code>G / H</code> Skill &bull; <code>R</code> Ultimate
        </div>

        <div
          className="comic-card"
          style={{ padding: '10px 14px', borderRadius: 8, fontSize: '0.78rem', color: '#CBD5E1' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              color: '#FF9F1C',
              fontWeight: 700,
              marginBottom: 3,
            }}
          >
            <Keyboard size={15} /> PLAYER 2 (PC)
          </div>
          <code>Panah</code> Gerak / Lompat / Block &bull; <code>J/1</code> Serang &bull;{' '}
          <code>K/2 &amp; L/3</code> Skill &bull; <code>U/0</code> Ultimate
        </div>

        <div
          className="comic-card"
          style={{ padding: '10px 14px', borderRadius: 8, fontSize: '0.78rem', color: '#CBD5E1' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              color: '#FACC15',
              fontWeight: 700,
              marginBottom: 3,
            }}
          >
            <Smartphone size={15} /> MOBILE / HP
          </div>
          Gamepad sentuh multi-touch otomatis aktif di layar HP &amp; bisa di-toggle kapan saja.
        </div>
      </div>

      <div
        style={{
          marginTop: 18,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: '0.76rem',
          color: '#64748B',
        }}
      >
        <Sparkles size={14} /> 4 Arena Multiverse: Earth-616 &bull; Earth-828 &bull; Earth-10005
        &bull; Earth-96283
      </div>
    </div>
  );
};
