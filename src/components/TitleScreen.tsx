import React, { useState } from 'react';
import {
  Swords,
  Users,
  Bot,
  Globe,
  GraduationCap,
  HelpCircle,
} from 'lucide-react';
import { FACTIONS } from '../data/stages';
import { CHARACTERS } from '../data/characters';
import type { GameMode } from '../types/game';
import { sound } from '../game/sound';
import { HowToPlayModal } from './HowToPlayModal';

interface Props {
  mode: GameMode;
  onSelectMode: (m: GameMode) => void;
  onStart: () => void;
  onStartTrialQuick: () => void;
  onOpenOnline: () => void;
}

export const TitleScreen: React.FC<Props> = ({
  mode,
  onSelectMode,
  onStart,
  onStartTrialQuick,
  onOpenOnline,
}) => {
  const [showGuide, setShowGuide] = useState(false);

  const handlePrimaryAction = () => {
    sound.unlock();
    sound.play('bell');
    if (mode === 'online') {
      onOpenOnline();
    } else if (mode === 'trial') {
      onStartTrialQuick();
    } else {
      onStart();
    }
  };

  return (
    <div className="title-screen comic-bg">
      <div className="marvel-badge">Marvel Multiverse • HD Edition</div>

      <h1 className="hero-title">Multiverse Clash 1v1</h1>

      <p className="hero-subtitle">
        Bertarung 1 vs 1 dengan {CHARACTERS.length} karakter Marvel lintas 6 faksi di 4 arena
        Earth. Mendukung Mabar Online 2 HP (4G/5G/WiFi) dan sesi latihan pemula.
      </p>

      {/* 4 Clean Play Mode Cards */}
      <div className="mode-grid">
        <button
          type="button"
          className={`mode-card ${mode === 'online' ? 'active' : ''}`}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            onSelectMode('online');
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Globe size={19} color="#4ADE80" />
              <span className="font-display" style={{ fontSize: '1.02rem' }}>
                Mabar Online (2 HP)
              </span>
            </div>
            <span style={{ background: 'rgba(34,197,94,0.2)', color: '#4ADE80', fontSize: '0.64rem', fontWeight: 700, padding: '2px 7px', borderRadius: 999 }}>
              4G / WiFi
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
            Main bareng teman dari 2 HP berbeda lewat kode 4 angka atau link WhatsApp.
          </div>
        </button>

        <button
          type="button"
          className={`mode-card ${mode === 'trial' ? 'active' : ''}`}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            onSelectMode('trial');
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GraduationCap size={19} color="#FACC15" />
              <span className="font-display" style={{ fontSize: '1.02rem' }}>
                Trial / Percobaan
              </span>
            </div>
            <span style={{ background: 'rgba(250,204,21,0.18)', color: '#FACC15', fontSize: '0.64rem', fontWeight: 700, padding: '2px 7px', borderRadius: 999 }}>
              Latihan
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
            Coba semua tombol, skill, dan Ultimate melawan dummy sebelum duel asli.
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
            <Bot size={19} color="#FB923C" />
            <span className="font-display" style={{ fontSize: '1.02rem' }}>
              1P vs AI
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
            Main solo melawan lawan komputer di arena pilihanmu.
          </div>
        </button>

        <button
          type="button"
          className={`mode-card ${mode === '2p' ? 'active' : ''}`}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            onSelectMode('2p');
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
            <Users size={19} color="#38BDF8" />
            <span className="font-display" style={{ fontSize: '1.02rem' }}>
              2P Local (1 Layar)
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
            Dua pemain di satu perangkat (keyboard atau tombol layar terpisah).
          </div>
        </button>
      </div>

      {/* Primary Action Buttons */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', width: '100%', maxWidth: 460 }}>
        <button
          type="button"
          className="ui-btn btn-primary"
          style={{ flex: '1 1 220px', padding: '14px 24px', fontSize: '0.96rem' }}
          onClick={handlePrimaryAction}
        >
          <Swords size={19} />
          {mode === 'online'
            ? 'Buka Lobby Mabar'
            : mode === 'trial'
              ? 'Mulai Sesi Trial'
              : 'Pilih Karakter'}
        </button>

        <button
          type="button"
          className="ui-btn btn-secondary"
          style={{ padding: '14px 18px', fontSize: '0.9rem' }}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            setShowGuide(true);
          }}
        >
          <HelpCircle size={18} />
          Cara Main
        </button>
      </div>

      {/* Clean Faction Strip */}
      <div className="faction-pills">
        {FACTIONS.map((fac) => (
          <span key={fac.id} className="faction-pill">
            <span
              style={{
                display: 'inline-block',
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: fac.color,
                marginRight: 6,
              }}
            />
            {fac.name}
          </span>
        ))}
      </div>

      {showGuide && (
        <HowToPlayModal
          onClose={() => setShowGuide(false)}
          onStartTrial={onStartTrialQuick}
        />
      )}
    </div>
  );
};
