import React, { useState } from 'react';
import {
  Swords,
  Users,
  Bot,
  Globe,
  GraduationCap,
  HelpCircle,
  Sparkles,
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
      <div className="marvel-badge">MARVEL MULTIVERSE HD EDITION</div>

      <h1 className="hero-title">
        MULTIVERSE
        <br />
        CLASH 1V1
      </h1>

      <p className="hero-subtitle">
        Duel 1 vs 1 bergaya sinematik dengan <strong>{CHARACTERS.length} karakter Marvel</strong>{' '}
        dari 6 faksi di 4 semesta Earth — dukung <strong>Mabar Online 2 HP/Device</strong>,{' '}
        <strong>Sesi Trial Percobaan</strong>, &amp; kontrol sentuh responsif.
      </p>

      {/* 4 Clear Play Modes */}
      <div className="mode-grid" style={{ maxWidth: 740 }}>
        <button
          type="button"
          className={`mode-card ${mode === 'online' ? 'active' : ''}`}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            onSelectMode('online');
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Globe size={21} color="#4ADE80" />
              <span className="font-display" style={{ fontSize: '1.18rem' }}>
                MABAR ONLINE (2 DEVICE)
              </span>
            </div>
            <span
              style={{
                background: '#22C55E',
                color: '#020617',
                fontSize: '0.62rem',
                fontWeight: 900,
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              MABAR
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94A3B8', lineHeight: 1.4 }}>
            Main bareng dari 2 HP atau PC berbeda pakai Kode Room &amp; Link Undangan. Masing-masing
            dapat gamepad layar penuh!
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GraduationCap size={21} color="#FACC15" />
              <span className="font-display" style={{ fontSize: '1.18rem' }}>
                TRIAL / PERCOBAAN
              </span>
            </div>
            <span
              style={{
                background: '#FACC15',
                color: '#020617',
                fontSize: '0.62rem',
                fontWeight: 900,
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              LATIHAN
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94A3B8', lineHeight: 1.4 }}>
            Coba kontrol, skill, &amp; Ultimate langkah demi langkah melawan dummy sebelum tanding
            asli.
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Bot size={21} color="#FF9F1C" />
            <span className="font-display" style={{ fontSize: '1.18rem' }}>
              1P VS AI BATTLE
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94A3B8', lineHeight: 1.4 }}>
            Tantang lawan AI secara solo dengan kontrol penuh — cocok untuk latihan cepat di HP.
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Users size={21} color="#00D2FF" />
            <span className="font-display" style={{ fontSize: '1.18rem' }}>
              2P LOCAL (1 DEVICE)
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94A3B8', lineHeight: 1.4 }}>
            Dua player langsung di 1 layar (Keyboard dual-player atau Split Touch Pad).
          </div>
        </button>
      </div>

      {/* Primary CTA + How To Play */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          className="comic-btn btn-primary"
          style={{
            fontSize: '1.18rem',
            padding: '14px 36px',
            borderRadius: 10,
          }}
          onClick={handlePrimaryAction}
        >
          <Swords size={21} />
          {mode === 'online'
            ? 'BUKA LOBBY MABAR'
            : mode === 'trial'
              ? 'MULAI SESI TRIAL'
              : 'PILIH KARAKTER & MULAI'}
        </button>

        <button
          type="button"
          className="comic-btn btn-secondary"
          style={{
            fontSize: '0.96rem',
            padding: '14px 22px',
            borderRadius: 10,
            borderColor: '#FACC15',
            color: '#FEF08A',
          }}
          onClick={() => {
            sound.unlock();
            sound.play('ui');
            setShowGuide(true);
          }}
        >
          <HelpCircle size={19} />
          CARA BERMAIN
        </button>
      </div>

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

      <div
        style={{
          marginTop: 18,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: '0.76rem',
          color: '#64748B',
          textAlign: 'center',
        }}
      >
        <Sparkles size={14} /> 4 Arena Multiverse: Earth-616 &bull; Earth-828 &bull; Earth-10005
        &bull; Earth-96283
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
