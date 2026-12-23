import React from 'react';
import { ArrowLeft, Swords, MapPin, Sparkles } from 'lucide-react';
import { STAGES } from '../data/stages';
import type { CharacterDef, GameMode, StageDef } from '../types/game';
import { getStageAssetUrl } from '../game/assets';
import { CharacterPortrait } from './CharacterPortrait';
import { sound } from '../game/sound';

interface Props {
  mode: GameMode;
  p1: CharacterDef;
  p2: CharacterDef;
  selectedStage: StageDef;
  onSelectStage: (s: StageDef) => void;
  onBack: () => void;
  onFight: () => void;
}

export const StageSelect: React.FC<Props> = ({
  mode,
  p1,
  p2,
  selectedStage,
  onSelectStage,
  onBack,
  onFight,
}) => {
  return (
    <div className="comic-bg" style={{ minHeight: '100dvh' }}>
      <div className="select-shell">
        <div className="topbar">
          <button
            type="button"
            className="ui-btn btn-secondary"
            style={{ padding: '8px 14px' }}
            onClick={() => {
              sound.play('ui');
              onBack();
            }}
          >
            <ArrowLeft size={16} /> Karakter
          </button>

          <div style={{ textAlign: 'center' }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 'clamp(1.25rem, 3vw, 1.8rem)' }}>
              Pilih Arena Multiverse
            </h2>
            <div style={{ fontSize: '0.8rem', color: '#94A3B8' }}>
              Pilih 1 dari 4 semesta Earth untuk bertarung
            </div>
          </div>

          <button
            type="button"
            className="ui-btn btn-primary"
            style={{ padding: '10px 18px' }}
            onClick={() => {
              sound.unlock();
              sound.play('ult');
              onFight();
            }}
          >
            <Swords size={17} /> Mulai Duel
          </button>
        </div>

        {/* Clean Matchup Header */}
        <div
          className="glass-card"
          style={{
            borderRadius: 12,
            padding: '10px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
            flexWrap: 'wrap',
            maxWidth: 740,
            width: '100%',
            margin: '0 auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CharacterPortrait character={p1} size={50} />
            <div>
              <div style={{ fontSize: '0.7rem', color: '#38BDF8', fontWeight: 700 }}>PLAYER 1</div>
              <div className="font-display" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {p1.name}
              </div>
            </div>
          </div>

          <div className="font-display" style={{ fontSize: '1.35rem', color: '#FACC15', fontWeight: 900 }}>
            VS
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.7rem', color: '#FB923C', fontWeight: 700 }}>
                {mode === 'ai' ? 'AI OPPONENT' : 'PLAYER 2'}
              </div>
              <div className="font-display" style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {p2.name}
              </div>
            </div>
            <CharacterPortrait character={p2} size={50} />
          </div>
        </div>

        {/* 4 HD Earth Stage Cards */}
        <div className="stage-grid">
          {STAGES.map((stage) => {
            const active = selectedStage.id === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                className={`stage-card ${active ? 'active' : ''}`}
                onClick={() => {
                  sound.play('ui');
                  onSelectStage(stage);
                }}
              >
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 8.5', overflow: 'hidden' }}>
                  <img
                    src={getStageAssetUrl(stage.id)}
                    alt={stage.name}
                    loading="lazy"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background:
                        'linear-gradient(180deg, rgba(8,10,17,0.2) 0%, rgba(8,10,17,0.75) 100%)',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      background: 'rgba(8, 10, 17, 0.82)',
                      border: `1px solid ${stage.accentColor}`,
                      padding: '3px 10px',
                      borderRadius: 6,
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      color: stage.accentColor,
                    }}
                  >
                    {stage.code}
                  </div>
                  {active && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        background: '#FACC15',
                        color: '#090D16',
                        fontWeight: 800,
                        fontSize: '0.7rem',
                        padding: '3px 9px',
                        borderRadius: 6,
                      }}
                    >
                      TERPILIH
                    </div>
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 10,
                      left: 12,
                      right: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: 8,
                    }}
                  >
                    <div className="font-display" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                      {stage.name}
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', color: '#CBD5E1' }}>
                      <MapPin size={12} /> {stage.location}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '12px 14px' }}>
                  <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: '#CBD5E1', lineHeight: 1.45 }}>
                    {stage.description}
                  </p>
                  <div className="skill-box">
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        color: stage.accentColor,
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        marginBottom: 2,
                      }}
                    >
                      <Sparkles size={13} /> {stage.gimmickName}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#94A3B8', lineHeight: 1.4 }}>
                      {stage.gimmickDesc}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
          <button
            type="button"
            className="ui-btn btn-primary"
            style={{ padding: '14px 36px', fontSize: '1rem' }}
            onClick={() => {
              sound.unlock();
              sound.play('ult');
              onFight();
            }}
          >
            <Swords size={19} /> Mulai Pertarungan di {selectedStage.code}
          </button>
        </div>
      </div>
    </div>
  );
};
