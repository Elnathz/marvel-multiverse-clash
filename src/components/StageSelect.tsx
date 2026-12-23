import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Swords, MapPin, Sparkles } from 'lucide-react';
import { STAGES } from '../data/stages';
import type { CharacterDef, GameMode, StageDef } from '../types/game';
import { ARENA_HEIGHT, ARENA_WIDTH, drawStageBackground } from '../game/stageRenderer';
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
        {/* Topbar */}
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
            <ArrowLeft size={16} /> KARAKTER
          </button>

          <div style={{ textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 'clamp(1.3rem, 3vw, 2rem)' }}>
              PILIH ARENA MULTIVERSE
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>
              Setiap Earth memiliki tata letak platform &amp; mekanik lingkungan unik
            </div>
          </div>

          <button
            type="button"
            className="comic-btn btn-primary"
            style={{ padding: '10px 22px', borderRadius: 8, fontSize: '0.96rem' }}
            onClick={() => {
              sound.unlock();
              sound.play('ult');
              onFight();
            }}
          >
            <Swords size={18} /> MULAI BATTLE!
          </button>
        </div>

        {/* VS Matchup Banner */}
        <div
          className="comic-card"
          style={{
            borderRadius: 10,
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
            flexWrap: 'wrap',
            maxWidth: 820,
            width: '100%',
            margin: '0 auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CharacterPortrait character={p1} size={52} />
            <div>
              <div style={{ fontSize: '0.68rem', color: '#00D2FF', fontWeight: 800 }}>PLAYER 1</div>
              <div className="font-display" style={{ fontSize: '1.15rem' }}>
                {p1.name}
              </div>
            </div>
          </div>

          <div
            className="font-comic"
            style={{
              fontSize: '1.8rem',
              color: '#FACC15',
              textShadow: '2px 2px 0 #E62429',
            }}
          >
            VS
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.68rem', color: '#FF9F1C', fontWeight: 800 }}>
                {mode === 'ai' ? 'AI OPPONENT' : 'PLAYER 2'}
              </div>
              <div className="font-display" style={{ fontSize: '1.15rem' }}>
                {p2.name}
              </div>
            </div>
            <CharacterPortrait character={p2} size={52} />
          </div>
        </div>

        {/* 4 Earth Stage Cards */}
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
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 8.2' }}>
                  <StageMiniPreview stage={stage} />
                  <div
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      background: '#020617D9',
                      border: `1.5px solid ${stage.accentColor}`,
                      padding: '3px 10px',
                      borderRadius: 6,
                      fontFamily: 'var(--font-display)',
                      fontSize: '0.95rem',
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
                        color: '#020617',
                        fontWeight: 900,
                        fontSize: '0.72rem',
                        padding: '3px 9px',
                        borderRadius: 6,
                      }}
                    >
                      TERPILIH
                    </div>
                  )}
                </div>

                <div style={{ padding: '12px 14px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div className="font-display" style={{ fontSize: '1.3rem' }}>
                      {stage.name}
                    </div>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.72rem',
                        color: '#94A3B8',
                      }}
                    >
                      <MapPin size={12} /> {stage.location}
                    </div>
                  </div>

                  <p style={{ margin: '6px 0 10px', fontSize: '0.79rem', color: '#CBD5E1', lineHeight: 1.4 }}>
                    {stage.description}
                  </p>

                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.9)',
                      border: `1px solid ${stage.accentColor}55`,
                      borderRadius: 7,
                      padding: '7px 10px',
                      fontSize: '0.73rem',
                      color: '#E2E8F0',
                    }}
                  >
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        color: stage.accentColor,
                        fontWeight: 800,
                        marginBottom: 2,
                      }}
                    >
                      <Sparkles size={13} /> ARENA FEATURE: {stage.gimmickName}
                    </div>
                    <div style={{ color: '#94A3B8' }}>{stage.gimmickDesc}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sticky bottom mobile CTA */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
          <button
            type="button"
            className="comic-btn btn-primary"
            style={{ padding: '14px 40px', borderRadius: 10, fontSize: '1.15rem' }}
            onClick={() => {
              sound.unlock();
              sound.play('ult');
              onFight();
            }}
          >
            <Swords size={20} /> PERTARUNGAN DI {selectedStage.code}
          </button>
        </div>
      </div>
    </div>
  );
};

const StageMiniPreview: React.FC<{ stage: StageDef }> = ({ stage }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(canvas.width / ARENA_WIDTH, canvas.height / ARENA_HEIGHT);
    drawStageBackground(ctx, stage, {
      time: 3.5,
      arcCore: stage.id === 'earth-616' ? { active: true, x: 640, y: 315 } : null,
      sentinelLaser: { phase: 'idle', timer: 10 },
    });
    ctx.restore();
  }, [stage]);

  return (
    <canvas
      ref={ref}
      width={640}
      height={328}
      style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
    />
  );
};
