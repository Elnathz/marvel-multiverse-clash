import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  RotateCcw,
  Users,
  Map,
  Gamepad2,
  HelpCircle,
  Shield,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Flame,
  Swords,
  CheckCircle2,
  Circle,
  Wifi,
  Zap,
  Menu,
} from 'lucide-react';
import type {
  BattleHudState,
  CharacterDef,
  GameMode,
  OnlineRole,
  StageDef,
} from '../types/game';
import { FightingEngine, type ControlAction } from '../game/engine';
import { onlineRoom } from '../game/onlineRoom';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../game/stageRenderer';
import { sound } from '../game/sound';
import { CharacterPortrait } from './CharacterPortrait';
import { HowToPlayModal } from './HowToPlayModal';

interface Props {
  mode: GameMode;
  onlineRole: OnlineRole;
  p1: CharacterDef;
  p2: CharacterDef;
  stage: StageDef;
  onChangeStage: () => void;
  onChangeFighters: () => void;
  onExitToMenu: () => void;
}

function detectTouchDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    window.innerWidth <= 960
  );
}

export const BattleArena: React.FC<Props> = ({
  mode,
  onlineRole,
  p1,
  p2,
  stage,
  onChangeStage,
  onChangeFighters,
  onExitToMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);
  const onChangeFightersRef = useRef(onChangeFighters);
  useEffect(() => {
    onChangeFightersRef.current = onChangeFighters;
  }, [onChangeFighters]);

  const [muted, setMuted] = useState(sound.muted);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(detectTouchDefault);
  const [pingMs, setPingMs] = useState<number | null>(onlineRoom.latencyMs);
  const [peerDisconnected, setPeerDisconnected] = useState(false);

  const [hud, setHud] = useState<BattleHudState>({
    p1: {
      hp: p1.stats.hp,
      maxHp: p1.stats.hp,
      energy: mode === 'trial' ? 40 : 20,
      skill1Cd: 0,
      skill1MaxCd: p1.skill1.cooldown,
      skill2Cd: 0,
      skill2MaxCd: p1.skill2.cooldown,
      combo: 0,
      blocking: false,
      statuses: [],
      roundsWon: 0,
    },
    p2: {
      hp: p2.stats.hp,
      maxHp: p2.stats.hp,
      energy: 20,
      skill1Cd: 0,
      skill1MaxCd: p2.skill1.cooldown,
      skill2Cd: 0,
      skill2MaxCd: p2.skill2.cooldown,
      combo: 0,
      blocking: false,
      statuses: [],
      roundsWon: 0,
    },
    timer: 99,
    round: 1,
    bannerText: mode === 'trial' ? null : 'ROUND 1',
    bannerSubtext: mode === 'trial' ? null : `${stage.code} — ${stage.name}`,
    ultCutIn: null,
    matchWinner: null,
    stageAlert: null,
    trial:
      mode === 'trial'
        ? {
            moved: false,
            jumped: false,
            blocked: false,
            attackHits: 0,
            usedSkill1: false,
            usedSkill2: false,
            usedUlt: false,
            completed: false,
          }
        : undefined,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FightingEngine(canvas, p1, p2, stage, mode, onlineRole, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onHostSnapshot: (snapshot) => {
        if (mode === 'online' && onlineRole === 'host') {
          onlineRoom.send({ type: 'frame_state', snapshot });
        }
      },
      onGuestInput: (input) => {
        if (mode === 'online' && onlineRole === 'guest') {
          onlineRoom.send({ type: 'guest_input', input });
        }
      },
    });
    engineRef.current = engine;
    engine.start();

    let offMsg: (() => void) | undefined;
    let offPing: (() => void) | undefined;
    let offStatus: (() => void) | undefined;

    if (mode === 'online') {
      offPing = onlineRoom.onPing((ms) => setPingMs(ms));
      offStatus = onlineRoom.onStatus((st) => {
        if (st === 'disconnected' || st === 'error') {
          setPeerDisconnected(true);
        }
      });
      offMsg = onlineRoom.onMessage((msg) => {
        if (msg.type === 'guest_input' && onlineRole === 'host') {
          engine.applyRemoteGuestInput(msg.input);
        } else if (msg.type === 'frame_state' && onlineRole === 'guest') {
          engine.applyHostSnapshot(msg.snapshot);
        } else if (msg.type === 'rematch') {
          if (onlineRole === 'host') engine.initMatch();
          setMenuOpen(false);
        } else if (msg.type === 'return_lobby') {
          onChangeFightersRef.current();
        }
      });
    }

    return () => {
      offMsg?.();
      offPing?.();
      offStatus?.();
      engine.destroy();
      engineRef.current = null;
    };
  }, [p1, p2, stage, mode, onlineRole]);

  useEffect(() => {
    if (mode !== 'online') {
      engineRef.current?.setPaused(menuOpen || showHelp);
    }
  }, [menuOpen, showHelp, mode]);

  const toggleMute = () => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  };

  const handleRematch = () => {
    sound.play('bell');
    setMenuOpen(false);
    if (mode === 'online') {
      onlineRoom.send({ type: 'rematch' });
      if (onlineRole === 'host') engineRef.current?.initMatch();
    } else {
      engineRef.current?.initMatch();
    }
  };

  const handleBackToLobbyOnline = () => {
    if (mode === 'online') {
      onlineRoom.send({ type: 'return_lobby' });
    }
    onChangeFighters();
  };

  // Safe multi-touch handler for iOS Safari & Android Chrome (no sticky pointer capture!)
  const bindTouch = (player: 1 | 2, action: ControlAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setVirtualInput(player, action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setVirtualInput(player, action, false);
    },
    onPointerLeave: () => {
      engineRef.current?.setVirtualInput(player, action, false);
    },
    onPointerCancel: () => {
      engineRef.current?.setVirtualInput(player, action, false);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const p1HpPct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p2HpPct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));

  const localSinglePlayerNum: 1 | 2 = mode === 'online' && onlineRole === 'guest' ? 2 : 1;
  const localHud = localSinglePlayerNum === 1 ? hud.p1 : hud.p2;
  const localChar = localSinglePlayerNum === 1 ? p1 : p2;
  const useSingleErgonomicPad = mode !== '2p';

  return (
    <div className="battle-root">
      {/* CLEAN DEDICATED TOP HUD BAR (Never crowds or overlaps the arena!) */}
      <header className="battle-hud-bar">
        {/* Player 1 Compact Header */}
        <div className="hud-side">
          <div className="hud-name-row">
            <CharacterPortrait character={p1} size={30} rounded={7} />
            <span className="hud-name-text">
              {p1.name}
              {mode === 'online' && onlineRole === 'host' ? ' (Kamu)' : ''}
            </span>
            {mode !== 'trial' && (
              <div style={{ display: 'flex', gap: 3, marginLeft: 'auto', flexShrink: 0 }}>
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: hud.p1.roundsWon > i ? '#FACC15' : '#1E293B',
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="hud-hp-track">
            <div
              className="hud-hp-fill"
              style={{
                width: `${p1HpPct}%`,
                background:
                  p1HpPct > 35
                    ? 'linear-gradient(90deg, #0284C7, #38BDF8)'
                    : 'linear-gradient(90deg, #991B1B, #EF4444)',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="hud-ult-track" style={{ flex: 1 }}>
              <div
                className="hud-hp-fill"
                style={{
                  width: `${hud.p1.energy}%`,
                  background: hud.p1.energy >= 100 ? '#FACC15' : '#A855F7',
                }}
              />
            </div>
            <span style={{ fontSize: '0.62rem', fontWeight: 700, color: hud.p1.energy >= 100 ? '#FACC15' : '#94A3B8' }}>
              {hud.p1.energy}%
            </span>
          </div>
        </div>

        {/* Clean Center Timer + Single Menu Button */}
        <div className="hud-center">
          <div className="hud-timer-pill">
            <div
              className="font-display"
              style={{
                fontSize: '1.15rem',
                lineHeight: 1.05,
                color: mode === 'trial' ? '#4ADE80' : hud.timer <= 15 ? '#EF4444' : '#F8FAFC',
              }}
            >
              {mode === 'trial' ? 'TRIAL' : hud.timer}
            </div>
            <div style={{ fontSize: '0.58rem', color: '#94A3B8', fontWeight: 600 }}>
              {mode === 'online' ? (
                <span style={{ color: '#4ADE80' }}>
                  <Wifi size={9} style={{ verticalAlign: 'middle' }} /> {pingMs ?? '--'}ms
                </span>
              ) : (
                `R${hud.round}`
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Menu"
            onClick={() => setMenuOpen((o) => !o)}
            style={{
              height: 22,
              padding: '0 10px',
              borderRadius: 6,
              border: '1px solid rgba(148,163,184,0.28)',
              background: 'rgba(30,41,59,0.85)',
              color: '#E2E8F0',
              fontSize: '0.64rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer',
            }}
          >
            <Menu size={11} /> Menu
          </button>
        </div>

        {/* Player 2 Compact Header */}
        <div className="hud-side">
          <div className="hud-name-row" style={{ justifyContent: 'flex-end' }}>
            {mode !== 'trial' && (
              <div style={{ display: 'flex', gap: 3, marginRight: 'auto', flexShrink: 0 }}>
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: hud.p2.roundsWon > i ? '#FACC15' : '#1E293B',
                    }}
                  />
                ))}
              </div>
            )}
            <span className="hud-name-text" style={{ textAlign: 'right' }}>
              {mode === 'online' && onlineRole === 'guest' ? '(Kamu) ' : ''}
              {p2.name}
            </span>
            <CharacterPortrait character={p2} size={30} rounded={7} />
          </div>

          <div className="hud-hp-track">
            <div
              className="hud-hp-fill"
              style={{
                width: `${p2HpPct}%`,
                marginLeft: 'auto',
                background:
                  p2HpPct > 35
                    ? 'linear-gradient(270deg, #EA580C, #FB923C)'
                    : 'linear-gradient(270deg, #991B1B, #EF4444)',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.62rem', fontWeight: 700, color: hud.p2.energy >= 100 ? '#FACC15' : '#94A3B8' }}>
              {hud.p2.energy}%
            </span>
            <div className="hud-ult-track" style={{ flex: 1 }}>
              <div
                className="hud-hp-fill"
                style={{
                  width: `${hud.p2.energy}%`,
                  marginLeft: 'auto',
                  background: hud.p2.energy >= 100 ? '#FACC15' : '#A855F7',
                }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* MAIN HD ARENA CANVAS */}
      <div className="battle-stage-wrap">
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          className="battle-canvas"
        />

        {/* Interactive Trial Checklist (clean compact strip at top of canvas) */}
        {mode === 'trial' && hud.trial && (
          <div
            style={{
              position: 'absolute',
              top: 8,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(95%, 640px)',
              background: 'rgba(11, 16, 29, 0.9)',
              border: `1px solid ${hud.trial.completed ? '#4ADE80' : 'rgba(250, 204, 21, 0.5)'}`,
              borderRadius: 10,
              padding: '8px 10px',
              zIndex: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#FACC15' }}>
                {hud.trial.completed ? 'Latihan Selesai!' : 'Misi Latihan:'}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="ui-btn btn-secondary"
                  style={{ padding: '4px 8px', fontSize: '0.68rem', borderRadius: 6 }}
                  onClick={() => engineRef.current?.fillTrialUltimate()}
                >
                  <Zap size={12} /> Isi Ult 100%
                </button>
                <button
                  type="button"
                  className="ui-btn btn-primary"
                  style={{ padding: '4px 10px', fontSize: '0.68rem', borderRadius: 6 }}
                  onClick={onExitToMenu}
                >
                  {hud.trial.completed ? 'Main Asli →' : 'Selesai'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, fontSize: '0.68rem' }}>
              <TrialBadge done={hud.trial.moved} label="Gerak" />
              <TrialBadge done={hud.trial.jumped} label="Lompat" />
              <TrialBadge done={hud.trial.blocked} label="Tahan" />
              <TrialBadge done={hud.trial.attackHits >= 3} label={`Serang (${Math.min(3, hud.trial.attackHits)}/3)`} />
              <TrialBadge done={hud.trial.usedSkill1} label="Skill 1" />
              <TrialBadge done={hud.trial.usedSkill2} label="Skill 2" />
              <TrialBadge done={hud.trial.usedUlt} label="Ultimate" />
            </div>
          </div>
        )}

        {/* Stage Gimmick Alert */}
        {hud.stageAlert && mode !== 'trial' && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(11, 16, 29, 0.92)',
              border: '1px solid rgba(250, 204, 21, 0.55)',
              color: '#FEF08A',
              padding: '5px 14px',
              borderRadius: 999,
              fontWeight: 700,
              fontSize: '0.72rem',
              zIndex: 12,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {hud.stageAlert}
          </div>
        )}

        {/* Ultimate Cut-In Splash */}
        {hud.ultCutIn && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(2, 6, 23, 0.78)',
              zIndex: 18,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                width: '100%',
                padding: '16px 20px',
                background: `linear-gradient(90deg, #05070d, ${hud.ultCutIn.color}CC, #05070d)`,
                borderTop: '2px solid #FACC15',
                borderBottom: '2px solid #FACC15',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 16,
              }}
            >
              <CharacterPortrait character={hud.ultCutIn.player === 1 ? p1 : p2} size={80} />
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#FEF08A', letterSpacing: '0.08em' }}>
                  ULTIMATE — PLAYER {hud.ultCutIn.player}
                </div>
                <div className="font-display" style={{ fontSize: 'clamp(1.5rem, 4.5vw, 2.8rem)', lineHeight: 1.08 }}>
                  {hud.ultCutIn.ultName}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Round / KO Banner */}
        {hud.bannerText && !hud.matchWinner && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 15,
            }}
          >
            <div
              className="font-display"
              style={{
                fontSize: 'clamp(2.4rem, 8vw, 4.6rem)',
                color: '#FACC15',
                textShadow: '0 4px 20px rgba(0, 0, 0, 0.85)',
                lineHeight: 1.05,
              }}
            >
              {hud.bannerText}
            </div>
            {hud.bannerSubtext && (
              <div
                style={{
                  marginTop: 6,
                  background: 'rgba(9, 13, 24, 0.88)',
                  border: '1px solid rgba(250, 204, 21, 0.45)',
                  padding: '4px 14px',
                  borderRadius: 999,
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  color: '#F8FAFC',
                }}
              >
                {hud.bannerSubtext}
              </div>
            )}
          </div>
        )}

        {/* Peer Disconnected Modal */}
        {peerDisconnected && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.88)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 30,
            }}
          >
            <div className="glass-card" style={{ maxWidth: 400, width: '100%', padding: 22, borderRadius: 14, textAlign: 'center', borderColor: 'rgba(239,68,68,0.5)' }}>
              <div className="font-display" style={{ fontSize: '1.4rem', color: '#F87171', marginBottom: 8 }}>
                Koneksi Lawan Terputus
              </div>
              <p style={{ fontSize: '0.84rem', color: '#CBD5E1', marginBottom: 16, lineHeight: 1.5 }}>
                Lawan keluar dari room atau jaringan terputus. Silakan kembali ke menu utama.
              </p>
              <button
                type="button"
                className="ui-btn btn-primary"
                style={{ width: '100%', padding: '12px 16px' }}
                onClick={onExitToMenu}
              >
                Kembali ke Menu Utama
              </button>
            </div>
          </div>
        )}

        {/* Match Winner Modal */}
        {hud.matchWinner && !peerDisconnected && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.84)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 25,
            }}
          >
            <div
              className="glass-card"
              style={{
                maxWidth: 420,
                width: '100%',
                borderRadius: 16,
                padding: 24,
                textAlign: 'center',
                borderColor: 'rgba(250, 204, 21, 0.5)',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: hud.matchWinner === 1 ? '#38BDF8' : '#FB923C' }}>
                {hud.matchWinner === 1 ? 'PLAYER 1 MENANG' : mode === 'ai' ? 'AI MENANG' : 'PLAYER 2 MENANG'}
              </div>
              <div className="font-display" style={{ fontSize: '2rem', color: '#FACC15', margin: '4px 0 14px' }}>
                {(hud.matchWinner === 1 ? p1.name : p2.name)} Wins!
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
                <CharacterPortrait character={hud.matchWinner === 1 ? p1 : p2} size={108} rounded={14} />
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                <button type="button" className="ui-btn btn-primary" style={{ padding: '12px 18px' }} onClick={handleRematch}>
                  <RotateCcw size={17} /> Main Lagi
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {mode !== 'online' ? (
                    <button type="button" className="ui-btn btn-secondary" style={{ padding: '10px' }} onClick={onChangeStage}>
                      <Map size={15} /> Ganti Earth
                    </button>
                  ) : (
                    <button type="button" className="ui-btn btn-secondary" style={{ padding: '10px' }} onClick={handleBackToLobbyOnline}>
                      <Users size={15} /> Lobby Mabar
                    </button>
                  )}
                  <button
                    type="button"
                    className="ui-btn btn-secondary"
                    style={{ padding: '10px' }}
                    onClick={mode === 'online' ? onExitToMenu : onChangeFighters}
                  >
                    <Users size={15} /> {mode === 'online' ? 'Menu' : 'Karakter'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Clean Consolidated Menu / Pause Drawer */}
        {menuOpen && !showHelp && !hud.matchWinner && !peerDisconnected && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(2, 6, 23, 0.84)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 25,
            }}
          >
            <div className="glass-card" style={{ maxWidth: 380, width: '100%', borderRadius: 14, padding: 20 }}>
              <div className="font-display" style={{ fontSize: '1.35rem', marginBottom: 14, textAlign: 'center' }}>
                {mode === 'online' ? 'Menu Mabar' : 'Game Dijeda'}
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                <button type="button" className="ui-btn btn-gold" style={{ padding: '11px' }} onClick={() => setMenuOpen(false)}>
                  <Play size={16} /> Lanjutkan
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button type="button" className="ui-btn btn-secondary" style={{ padding: '10px' }} onClick={toggleMute}>
                    {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    {muted ? 'Suara Mati' : 'Suara Aktif'}
                  </button>
                  <button
                    type="button"
                    className="ui-btn btn-secondary"
                    style={{ padding: '10px' }}
                    onClick={() => setShowTouchControls((v) => !v)}
                  >
                    <Gamepad2 size={15} />
                    {showTouchControls ? 'Tombol HP: On' : 'Tombol HP: Off'}
                  </button>
                </div>

                <button
                  type="button"
                  className="ui-btn btn-secondary"
                  style={{ padding: '10px' }}
                  onClick={() => {
                    setMenuOpen(false);
                    setShowHelp(true);
                  }}
                >
                  <HelpCircle size={15} /> Cara Bermain
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 4 }}>
                  <button type="button" className="ui-btn btn-secondary" style={{ padding: '9px 6px', fontSize: '0.78rem' }} onClick={handleRematch}>
                    Ulang
                  </button>
                  <button
                    type="button"
                    className="ui-btn btn-secondary"
                    style={{ padding: '9px 6px', fontSize: '0.78rem' }}
                    onClick={mode === 'online' ? handleBackToLobbyOnline : onChangeStage}
                  >
                    {mode === 'online' ? 'Lobby' : 'Earth'}
                  </button>
                  <button type="button" className="ui-btn btn-secondary" style={{ padding: '9px 6px', fontSize: '0.78rem' }} onClick={onExitToMenu}>
                    Keluar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CLEAN ERGONOMIC MOBILE CONTROLS */}
      {showTouchControls && (
        <div className={`touch-dock ${useSingleErgonomicPad ? '' : 'dual'}`}>
          {useSingleErgonomicPad ? (
            <>
              {/* Left Thumb: Clean Movement D-Pad */}
              <div className="pad-move-grid">
                <div />
                <button type="button" className="pad-btn" {...bindTouch(localSinglePlayerNum, 'jump')}>
                  <ArrowUp size={17} />
                  <span style={{ fontSize: '0.6rem' }}>Lompat</span>
                </button>
                <div />
                <button type="button" className="pad-btn" {...bindTouch(localSinglePlayerNum, 'left')}>
                  <ArrowLeft size={20} />
                </button>
                <button type="button" className="pad-btn" {...bindTouch(localSinglePlayerNum, 'block')}>
                  <Shield size={16} />
                  <span style={{ fontSize: '0.58rem' }}>Tahan</span>
                </button>
                <button type="button" className="pad-btn" {...bindTouch(localSinglePlayerNum, 'right')}>
                  <ArrowRight size={20} />
                </button>
              </div>

              {/* Right Thumb: Clean 2x2 Action Cluster */}
              <div className="pad-action-grid">
                <button
                  type="button"
                  className="pad-btn pad-btn-s1"
                  style={{ opacity: localHud.skill1Cd > 0 ? 0.5 : 1 }}
                  {...bindTouch(localSinglePlayerNum, 'skill1')}
                >
                  <span>Skill 1</span>
                  <span style={{ fontSize: '0.58rem', color: '#7DD3FC', fontWeight: 600 }}>
                    {localHud.skill1Cd > 0 ? `${localHud.skill1Cd}s` : localChar.skill1.name.split(' ')[0]}
                  </span>
                </button>

                <button
                  type="button"
                  className="pad-btn pad-btn-s2"
                  style={{ opacity: localHud.skill2Cd > 0 ? 0.5 : 1 }}
                  {...bindTouch(localSinglePlayerNum, 'skill2')}
                >
                  <span>Skill 2</span>
                  <span style={{ fontSize: '0.58rem', color: '#D8B4FE', fontWeight: 600 }}>
                    {localHud.skill2Cd > 0 ? `${localHud.skill2Cd}s` : localChar.skill2.name.split(' ')[0]}
                  </span>
                </button>

                <button type="button" className="pad-btn pad-btn-atk" {...bindTouch(localSinglePlayerNum, 'attack')}>
                  <Swords size={17} />
                  <span>Serang</span>
                </button>

                <button
                  type="button"
                  className={`pad-btn ${localHud.energy >= 100 ? 'pad-btn-ult-ready ult-ready-pulse' : ''}`}
                  style={{ opacity: localHud.energy >= 100 ? 1 : 0.55 }}
                  {...bindTouch(localSinglePlayerNum, 'ult')}
                >
                  <Flame size={17} />
                  <span>{localHud.energy >= 100 ? 'ULTIMATE!' : `Ult ${localHud.energy}%`}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <CompactPlayerTouchPad
                player={1}
                color="#38BDF8"
                energy={hud.p1.energy}
                s1Cd={hud.p1.skill1Cd}
                s2Cd={hud.p1.skill2Cd}
                bindTouch={bindTouch}
              />
              <div style={{ width: 1, alignSelf: 'stretch', background: 'rgba(148,163,184,0.2)' }} />
              <CompactPlayerTouchPad
                player={2}
                color="#FB923C"
                energy={hud.p2.energy}
                s1Cd={hud.p2.skill1Cd}
                s2Cd={hud.p2.skill2Cd}
                bindTouch={bindTouch}
              />
            </>
          )}
        </div>
      )}

      {showHelp && <HowToPlayModal onClose={() => setShowHelp(false)} />}
    </div>
  );
};

const TrialBadge: React.FC<{ done: boolean; label: string }> = ({ done, label }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '3px 8px',
      borderRadius: 999,
      background: done ? 'rgba(20, 83, 45, 0.85)' : 'rgba(30, 41, 59, 0.85)',
      border: `1px solid ${done ? '#4ADE80' : 'rgba(148,163,184,0.2)'}`,
      color: done ? '#BBF7D0' : '#CBD5E1',
      fontWeight: 600,
    }}
  >
    {done ? <CheckCircle2 size={11} color="#4ADE80" /> : <Circle size={11} color="#64748B" />}
    {label}
  </span>
);

const CompactPlayerTouchPad: React.FC<{
  player: 1 | 2;
  color: string;
  energy: number;
  s1Cd: number;
  s2Cd: number;
  bindTouch: (
    player: 1 | 2,
    action: ControlAction
  ) => {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerLeave: () => void;
    onPointerCancel: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
  };
}> = ({ player, color, energy, s1Cd, s2Cd, bindTouch }) => (
  <div className="dual-pad-col">
    <div style={{ fontSize: '0.62rem', fontWeight: 700, color, textAlign: 'center' }}>
      Player {player}
    </div>
    <div className="dual-pad-row">
      <button type="button" className="pad-btn" style={{ borderColor: color }} {...bindTouch(player, 'left')}>
        <ArrowLeft size={14} />
      </button>
      <button type="button" className="pad-btn" style={{ borderColor: color }} {...bindTouch(player, 'jump')}>
        <ArrowUp size={14} />
      </button>
      <button type="button" className="pad-btn" style={{ borderColor: color }} {...bindTouch(player, 'block')}>
        <Shield size={13} />
      </button>
      <button type="button" className="pad-btn" style={{ borderColor: color }} {...bindTouch(player, 'right')}>
        <ArrowRight size={14} />
      </button>
    </div>
    <div className="dual-pad-row">
      <button type="button" className="pad-btn pad-btn-atk" {...bindTouch(player, 'attack')}>
        Serang
      </button>
      <button type="button" className="pad-btn pad-btn-s1" style={{ opacity: s1Cd > 0 ? 0.5 : 1 }} {...bindTouch(player, 'skill1')}>
        {s1Cd > 0 ? `${s1Cd}s` : 'S1'}
      </button>
      <button type="button" className="pad-btn pad-btn-s2" style={{ opacity: s2Cd > 0 ? 0.5 : 1 }} {...bindTouch(player, 'skill2')}>
        {s2Cd > 0 ? `${s2Cd}s` : 'S2'}
      </button>
      <button
        type="button"
        className={`pad-btn ${energy >= 100 ? 'pad-btn-ult-ready ult-ready-pulse' : ''}`}
        style={{ opacity: energy >= 100 ? 1 : 0.5 }}
        {...bindTouch(player, 'ult')}
      >
        Ult
      </button>
    </div>
  </div>
);
