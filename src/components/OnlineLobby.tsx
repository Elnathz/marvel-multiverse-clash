import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  Wifi,
  WifiOff,
  Swords,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import { CHARACTER_MAP, getCharactersByFaction } from '../data/characters';
import { FACTIONS, STAGES } from '../data/stages';
import { onlineRoom, type RoomStatus } from '../game/onlineRoom';
import type { CharacterDef, FactionId, StageDef } from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
import { sound } from '../game/sound';

interface Props {
  initialJoinCode?: string;
  p1: CharacterDef;
  p2: CharacterDef;
  stage: StageDef;
  onSelectP1: (c: CharacterDef) => void;
  onSelectP2: (c: CharacterDef) => void;
  onSelectStage: (s: StageDef) => void;
  onBack: () => void;
  onMatchStart: (role: 'host' | 'guest') => void;
}

export const OnlineLobby: React.FC<Props> = ({
  initialJoinCode = '',
  p1,
  p2,
  stage,
  onSelectP1,
  onSelectP2,
  onSelectStage,
  onBack,
  onMatchStart,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(initialJoinCode ? 'join' : 'create');
  const [status, setStatus] = useState<RoomStatus>(onlineRoom.status);
  const [statusMsg, setStatusMsg] = useState<string>('Siap mabar di semua jaringan 4G/5G & WiFi');
  const [roomCode, setRoomCode] = useState<string>(onlineRoom.roomCode);
  const [joinInput, setJoinInput] = useState<string>(initialJoinCode);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [pingMs, setPingMs] = useState<number | null>(onlineRoom.latencyMs);
  const [factionFilter, setFactionFilter] = useState<FactionId | 'all'>('all');

  const autoStartedRef = useRef(false);
  const role = onlineRoom.role;

  // Listen to OnlineRoomClient events
  useEffect(() => {
    const offStatus = onlineRoom.onStatus((next, detail) => {
      setStatus(next);
      if (detail) setStatusMsg(detail);
      if (next === 'connected') {
        setRoomCode(onlineRoom.roomCode);
        sound.play('pickup');
      }
    });
    const offPing = onlineRoom.onPing((ms) => setPingMs(ms));
    const offMsg = onlineRoom.onMessage((msg) => {
      if (msg.type === 'lobby_sync') {
        const c1 = CHARACTER_MAP[msg.payload.p1CharId];
        const c2 = CHARACTER_MAP[msg.payload.p2CharId];
        const st = STAGES.find((s) => s.id === msg.payload.stageId);
        if (c1) onSelectP1(c1);
        if (c2) onSelectP2(c2);
        if (st) onSelectStage(st);
      } else if (msg.type === 'guest_pick') {
        const c2 = CHARACTER_MAP[msg.charId];
        if (c2) onSelectP2(c2);
      } else if (msg.type === 'start_match') {
        const c1 = CHARACTER_MAP[msg.p1CharId];
        const c2 = CHARACTER_MAP[msg.p2CharId];
        const st = STAGES.find((s) => s.id === msg.stageId);
        if (c1) onSelectP1(c1);
        if (c2) onSelectP2(c2);
        if (st) onSelectStage(st);
        sound.play('ult');
        onMatchStart('guest');
      }
    });

    return () => {
      offStatus();
      offPing();
      offMsg();
    };
  }, [onMatchStart, onSelectP1, onSelectP2, onSelectStage]);

  // Auto-create room on Create tab, OR auto-join immediately when opened via WhatsApp link (?room=XXXX)!
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (onlineRoom.status === 'connected') return;
    autoStartedRef.current = true;

    if (initialJoinCode && initialJoinCode.length >= 4) {
      onlineRoom.joinRoom(initialJoinCode).catch(() => {});
    } else if (tab === 'create') {
      onlineRoom
        .createRoom()
        .then((code) => setRoomCode(code))
        .catch(() => {});
    }
  }, [initialJoinCode, tab]);

  // Host pushes lobby state whenever selections change while connected
  useEffect(() => {
    if (status === 'connected' && role === 'host') {
      onlineRoom.send({
        type: 'lobby_sync',
        payload: {
          p1CharId: p1.id,
          p2CharId: p2.id,
          stageId: stage.id,
          hostReady: true,
          guestReady: true,
        },
      });
    }
  }, [status, role, p1.id, p2.id, stage.id]);

  const handleCreateRoom = async () => {
    sound.unlock();
    sound.play('ui');
    try {
      const code = await onlineRoom.createRoom();
      setRoomCode(code);
    } catch {
      // status listener displays message
    }
  };

  const handleJoinRoom = async () => {
    sound.unlock();
    sound.play('ui');
    try {
      await onlineRoom.joinRoom(joinInput);
    } catch {
      // status listener displays message
    }
  };

  const inviteUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    : '';

  const handleShareWhatsApp = () => {
    sound.play('ui');
    const text = `Ayo mabar Marvel 1v1!\nKlik link ini untuk langsung gabung (Kode Room: ${roomCode}):\n${inviteUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const handleCopy = (kind: 'code' | 'link') => {
    const text = kind === 'code' ? roomCode : inviteUrl;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(kind);
    sound.play('ui');
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleSwitchTab = (next: 'create' | 'join') => {
    sound.play('ui');
    setTab(next);
    if (next === 'create' && status !== 'waiting_guest' && status !== 'creating') {
      handleCreateRoom();
    } else if (next === 'join' && status === 'waiting_guest') {
      onlineRoom.disconnect();
      setRoomCode('');
    }
  };

  const handleLeave = () => {
    onlineRoom.disconnect();
    onBack();
  };

  const handlePickChar = (c: CharacterDef) => {
    sound.play('ui');
    if (role === 'host') {
      onSelectP1(c);
    } else if (role === 'guest') {
      onSelectP2(c);
      onlineRoom.send({ type: 'guest_pick', charId: c.id, ready: true });
    }
  };

  const handleStartOnlineBattle = () => {
    if (role !== 'host') return;
    sound.play('ult');
    onlineRoom.send({
      type: 'start_match',
      p1CharId: p1.id,
      p2CharId: p2.id,
      stageId: stage.id,
    });
    onMatchStart('host');
  };

  const visibleChars = getCharactersByFaction(factionFilter);
  const myChar = role === 'guest' ? p2 : p1;

  return (
    <div className="comic-bg" style={{ minHeight: '100dvh' }}>
      <div className="select-shell">
        {/* Compact Topbar */}
        <div className="topbar">
          <button
            type="button"
            className="comic-btn btn-secondary"
            style={{ padding: '8px 14px', borderRadius: 8, fontSize: '0.82rem' }}
            onClick={handleLeave}
          >
            <ArrowLeft size={16} /> KEMBALI
          </button>

          <div style={{ textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 'clamp(1.25rem, 3vw, 1.85rem)' }}>
              MABAR ONLINE (2 HP / DEVICE)
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.75rem',
                color: status === 'connected' ? '#4ADE80' : '#94A3B8',
              }}
            >
              {status === 'connected' ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{statusMsg}</span>
              {pingMs !== null && status === 'connected' && (
                <span style={{ color: '#FACC15', fontWeight: 700 }}>&bull; {pingMs}ms</span>
              )}
            </div>
          </div>

          <div style={{ minWidth: 74, textAlign: 'right' }}>
            {roomCode && (
              <span
                className="font-tech"
                style={{
                  background: '#0F172A',
                  border: '1.5px solid #FACC15',
                  color: '#FACC15',
                  padding: '4px 9px',
                  borderRadius: 6,
                  fontWeight: 800,
                  fontSize: '0.82rem',
                }}
              >
                #{roomCode}
              </span>
            )}
          </div>
        </div>

        {/* PHASE 1: Simple 2-Tab Connect Screen */}
        {status !== 'connected' ? (
          <div style={{ maxWidth: 460, width: '100%', margin: '10px auto', display: 'grid', gap: 14 }}>
            {/* Clean 2-Tab Switcher */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="comic-btn"
                style={{
                  padding: '11px 10px',
                  borderRadius: 9,
                  fontSize: '0.86rem',
                  background: tab === 'create' ? '#00D2FF' : '#111827',
                  color: tab === 'create' ? '#020617' : '#94A3B8',
                  borderColor: tab === 'create' ? '#FFFFFF' : '#26324D',
                }}
                onClick={() => handleSwitchTab('create')}
              >
                BUAT ROOM (P1)
              </button>
              <button
                type="button"
                className="comic-btn"
                style={{
                  padding: '11px 10px',
                  borderRadius: 9,
                  fontSize: '0.86rem',
                  background: tab === 'join' ? '#FF9F1C' : '#111827',
                  color: tab === 'join' ? '#020617' : '#94A3B8',
                  borderColor: tab === 'join' ? '#FFFFFF' : '#26324D',
                }}
                onClick={() => handleSwitchTab('join')}
              >
                GABUNG ROOM (P2)
              </button>
            </div>

            {tab === 'create' ? (
              <div className="comic-card" style={{ padding: 20, borderRadius: 12, display: 'grid', gap: 12 }}>
                {status === 'creating' ? (
                  <div style={{ textAlign: 'center', padding: '24px 0', color: '#38BDF8' }}>
                    <Loader2 size={28} className="spin" style={{ marginBottom: 8 }} />
                    <div className="font-tech" style={{ fontWeight: 700 }}>
                      Menyiapkan Room Mabar...
                    </div>
                  </div>
                ) : roomCode ? (
                  <>
                    <div
                      style={{
                        background: '#090D18',
                        border: '2px dashed #FACC15',
                        borderRadius: 12,
                        padding: '16px 10px',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '0.75rem', color: '#94A3B8', marginBottom: 4 }}>
                        KODE ROOM KAMU (4 ANGKA)
                      </div>
                      <div
                        className="font-display"
                        style={{
                          fontSize: '3.2rem',
                          letterSpacing: '0.22em',
                          color: '#FACC15',
                          lineHeight: 1.05,
                        }}
                      >
                        {roomCode}
                      </div>
                    </div>

                    {/* One-tap WhatsApp direct invite! */}
                    <button
                      type="button"
                      className="comic-btn"
                      style={{
                        width: '100%',
                        padding: '14px 16px',
                        borderRadius: 10,
                        fontSize: '0.96rem',
                        background: 'linear-gradient(180deg, #22C55E 0%, #15803D 100%)',
                        color: '#FFFFFF',
                      }}
                      onClick={handleShareWhatsApp}
                    >
                      <MessageCircle size={19} /> KIRIM LINK KE WHATSAPP
                    </button>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        className="comic-btn btn-secondary"
                        style={{ padding: '10px 8px', borderRadius: 8, fontSize: '0.78rem' }}
                        onClick={() => handleCopy('code')}
                      >
                        {copied === 'code' ? <Check size={15} /> : <Copy size={15} />}
                        {copied === 'code' ? 'TERSALIN!' : 'SALIN KODE'}
                      </button>
                      <button
                        type="button"
                        className="comic-btn btn-secondary"
                        style={{ padding: '10px 8px', borderRadius: 8, fontSize: '0.78rem' }}
                        onClick={() => handleCopy('link')}
                      >
                        {copied === 'link' ? <Check size={15} /> : <Copy size={15} />}
                        {copied === 'link' ? 'TERSALIN!' : 'SALIN LINK'}
                      </button>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        fontSize: '0.8rem',
                        color: '#38BDF8',
                        marginTop: 2,
                      }}
                    >
                      <Loader2 size={15} className="spin" /> Menunggu Player 2 masuk...
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="comic-btn btn-primary"
                    style={{ width: '100%', padding: '14px 16px', borderRadius: 9 }}
                    onClick={handleCreateRoom}
                  >
                    <RefreshCw size={17} /> BUAT ROOM BARU
                  </button>
                )}
              </div>
            ) : (
              <div className="comic-card" style={{ padding: 20, borderRadius: 12, display: 'grid', gap: 12 }}>
                <div style={{ fontSize: '0.84rem', color: '#CBD5E1', textAlign: 'center' }}>
                  Ketik <strong>4 angka</strong> kode room dari Player 1:
                </div>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder="1234"
                  style={{
                    width: '100%',
                    padding: '14px 12px',
                    borderRadius: 10,
                    border: '2px solid #FACC15',
                    background: '#090D18',
                    color: '#F8FAFC',
                    fontFamily: 'var(--font-display)',
                    fontSize: '2.2rem',
                    letterSpacing: '0.24em',
                    textAlign: 'center',
                  }}
                />

                <button
                  type="button"
                  className="comic-btn btn-gold"
                  style={{ width: '100%', padding: '14px 16px', borderRadius: 10, fontSize: '1rem' }}
                  disabled={status === 'connecting' || joinInput.trim().length < 4}
                  onClick={handleJoinRoom}
                >
                  {status === 'connecting' ? (
                    <>
                      <Loader2 size={18} className="spin" /> MENGHUBUNGKAN...
                    </>
                  ) : (
                    'GABUNG SEKARANG'
                  )}
                </button>
              </div>
            )}

            {(status === 'error' || status === 'disconnected') && (
              <div
                style={{
                  background: '#7F1D1D66',
                  border: '1.5px solid #EF4444',
                  color: '#FECACA',
                  padding: '10px 14px',
                  borderRadius: 9,
                  fontSize: '0.82rem',
                  textAlign: 'center',
                }}
              >
                {statusMsg}
              </div>
            )}
          </div>
        ) : (
          /* PHASE 2: Connected Lobby — Pick Hero & Launch Directly (No annoying Ready locks!) */
          <div style={{ display: 'grid', gap: 12 }}>
            {/* Matchup Banner */}
            <div
              className="comic-card"
              style={{
                borderRadius: 12,
                padding: '12px 14px',
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CharacterPortrait character={p1} size={62} />
                <div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#00D2FF' }}>
                    P1 {role === 'host' ? '(KAMU)' : '(HOST)'}
                  </div>
                  <div className="font-display" style={{ fontSize: '1.1rem' }}>
                    {p1.name}
                  </div>
                </div>
              </div>

              <div className="font-comic" style={{ fontSize: '1.85rem', color: '#FACC15' }}>
                VS
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#FF9F1C' }}>
                    P2 {role === 'guest' ? '(KAMU)' : '(TEMAN)'}
                  </div>
                  <div className="font-display" style={{ fontSize: '1.1rem' }}>
                    {p2.name}
                  </div>
                </div>
                <CharacterPortrait character={p2} size={62} />
              </div>
            </div>

            {/* Instant Launch Button for Host / Waiting Banner for Guest */}
            {role === 'host' ? (
              <button
                type="button"
                className="comic-btn btn-primary"
                style={{ width: '100%', padding: '14px 20px', borderRadius: 10, fontSize: '1.08rem' }}
                onClick={handleStartOnlineBattle}
              >
                <Swords size={20} /> MULAI PERTARUNGAN DI {stage.code}!
              </button>
            ) : (
              <div
                style={{
                  textAlign: 'center',
                  background: '#0F172A',
                  border: '1.5px solid #4ADE80',
                  borderRadius: 9,
                  padding: '9px 12px',
                  fontSize: '0.82rem',
                  color: '#BBF7D0',
                  fontWeight: 700,
                }}
              >
                Terhubung! Pilih karaktermu di bawah, lalu Player 1 akan klik MULAI.
              </div>
            )}

            {/* Earth Selector */}
            <div className="comic-card" style={{ borderRadius: 10, padding: '10px 12px' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#FACC15', marginBottom: 7 }}>
                <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                ARENA: {stage.code} ({stage.name})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {STAGES.map((st) => {
                  const active = stage.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={role !== 'host'}
                      className="comic-btn"
                      style={{
                        padding: '7px 4px',
                        borderRadius: 7,
                        fontSize: '0.68rem',
                        background: active ? st.accentColor : '#111827',
                        color: active ? '#020617' : '#E2E8F0',
                        borderColor: active ? '#FFFFFF' : '#26324D',
                        opacity: role !== 'host' && !active ? 0.5 : 1,
                      }}
                      onClick={() => {
                        sound.play('ui');
                        onSelectStage(st);
                      }}
                    >
                      {st.code.replace('EARTH-', 'E-')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Faction Filter */}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="comic-btn"
                style={{
                  padding: '5px 10px',
                  borderRadius: 7,
                  fontSize: '0.72rem',
                  background: factionFilter === 'all' ? '#E62429' : '#111827',
                  color: '#FFFFFF',
                }}
                onClick={() => setFactionFilter('all')}
              >
                SEMUA
              </button>
              {FACTIONS.map((fac) => (
                <button
                  key={fac.id}
                  type="button"
                  className="comic-btn"
                  style={{
                    padding: '5px 10px',
                    borderRadius: 7,
                    fontSize: '0.72rem',
                    background: factionFilter === fac.id ? fac.color : '#111827',
                    color: factionFilter === fac.id && fac.id === 'xmen' ? '#020617' : '#FFFFFF',
                    borderColor: factionFilter === fac.id ? '#FFFFFF' : fac.color,
                  }}
                  onClick={() => setFactionFilter(fac.id)}
                >
                  {fac.shortName}
                </button>
              ))}
            </div>

            {/* Hero Grid */}
            <div className="comic-card" style={{ borderRadius: 10, padding: 10 }}>
              <div style={{ fontSize: '0.75rem', color: '#CBD5E1', marginBottom: 8 }}>
                Tap hero pilihanmu (
                <strong style={{ color: role === 'host' ? '#00D2FF' : '#FF9F1C' }}>
                  {myChar.name}
                </strong>
                ):
              </div>
              <div className="roster-grid" style={{ maxHeight: 300 }}>
                {visibleChars.map((c) => {
                  const selectedByMe = myChar.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`char-tile ${
                        selectedByMe ? (role === 'host' ? 'p1-selected' : 'p2-selected') : ''
                      }`}
                      onClick={() => handlePickChar(c)}
                    >
                      <CharacterPortrait character={c} size={56} />
                      <div className="font-tech" style={{ fontSize: '0.7rem', fontWeight: 700, textAlign: 'center' }}>
                        {c.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
