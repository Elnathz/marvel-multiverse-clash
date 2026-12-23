import Peer, { type DataConnection } from 'peerjs';
import type { NetFrameSnapshot, NetInputPacket, StageId } from '../types/game';

export type RoomStatus =
  | 'idle'
  | 'creating'
  | 'waiting_guest'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

export interface LobbyStatePacket {
  p1CharId: string;
  p2CharId: string;
  stageId: StageId;
  hostReady: boolean;
  guestReady: boolean;
}

export type NetMessage =
  | { type: 'lobby_sync'; payload: LobbyStatePacket }
  | { type: 'guest_pick'; charId: string; ready: boolean }
  | { type: 'start_match'; p1CharId: string; p2CharId: string; stageId: StageId }
  | { type: 'guest_input'; input: NetInputPacket }
  | { type: 'frame_state'; snapshot: NetFrameSnapshot }
  | { type: 'rematch' }
  | { type: 'return_lobby' }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number };

const ROOM_PREFIX = 'mvc-arena-2026-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

class OnlineRoomClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private statusListeners = new Set<(status: RoomStatus, detail?: string) => void>();
  private messageListeners = new Set<(msg: NetMessage) => void>();
  private pingListeners = new Set<(ms: number) => void>();
  private pingInterval: number | null = null;

  public role: 'host' | 'guest' | null = null;
  public roomCode = '';
  public status: RoomStatus = 'idle';
  public latencyMs: number | null = null;

  private setStatus(next: RoomStatus, detail?: string) {
    this.status = next;
    for (const cb of this.statusListeners) cb(next, detail);
  }

  public onStatus(cb: (status: RoomStatus, detail?: string) => void) {
    this.statusListeners.add(cb);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  public onMessage(cb: (msg: NetMessage) => void) {
    this.messageListeners.add(cb);
    return () => {
      this.messageListeners.delete(cb);
    };
  }

  public onPing(cb: (ms: number) => void) {
    this.pingListeners.add(cb);
    return () => {
      this.pingListeners.delete(cb);
    };
  }

  public createRoom(): Promise<string> {
    this.disconnect();
    this.role = 'host';
    const code = generateRoomCode();
    this.roomCode = code;
    this.setStatus('creating', 'Membuka room di server...');

    return new Promise((resolve, reject) => {
      const peer = new Peer(`${ROOM_PREFIX}${code}`, {
        debug: 0,
        config: ICE_CONFIG,
      });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        if (this.status === 'creating') {
          this.setStatus('error', 'Server signaling lambat merespons. Coba lagi.');
          reject(new Error('Timeout creating room'));
        }
      }, 14000);

      peer.on('open', () => {
        window.clearTimeout(timeout);
        this.setStatus('waiting_guest', 'Room siap! Bagikan kode ke Player 2.');
        resolve(code);
      });

      peer.on('connection', (connection) => {
        if (this.conn && this.conn.open) {
          connection.close();
          return;
        }
        this.attachConnection(connection);
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        this.setStatus('error', `Gagal membuat room: ${err.type || err.message}`);
        reject(err);
      });
    });
  }

  public joinRoom(rawCode: string): Promise<void> {
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      this.setStatus('error', 'Kode room tidak valid. Masukkan 5 karakter kode room.');
      return Promise.reject(new Error('Invalid room code'));
    }

    this.disconnect();
    this.role = 'guest';
    this.roomCode = code;
    this.setStatus('connecting', `Menghubungkan ke room ${code}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer({
        debug: 0,
        config: ICE_CONFIG,
      });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        if (this.status === 'connecting') {
          this.setStatus(
            'error',
            'Koneksi timeout. Pastikan kode benar & Host masih membuka room.'
          );
          reject(new Error('Connection timeout'));
        }
      }, 15000);

      peer.on('open', () => {
        const conn = peer.connect(`${ROOM_PREFIX}${code}`, {
          reliable: true,
        });
        this.attachConnection(conn, () => {
          window.clearTimeout(timeout);
          resolve();
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg =
          err.type === 'peer-unavailable'
            ? `Room "${code}" tidak ditemukan. Cek kembali kode dari Player 1.`
            : `Gagal terhubung: ${err.type || err.message}`;
        this.setStatus('error', msg);
        reject(err);
      });
    });
  }

  private attachConnection(conn: DataConnection, onOpenExtra?: () => void) {
    this.conn = conn;

    conn.on('open', () => {
      this.setStatus('connected', 'Terhubung! Kedua pemain siap memilih karakter.');
      this.startPingLoop();
      onOpenExtra?.();
    });

    conn.on('data', (raw) => {
      const msg = raw as NetMessage;
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      if (msg.type === 'ping') {
        this.send({ type: 'pong', ts: msg.ts });
        return;
      }
      if (msg.type === 'pong') {
        const rtt = Math.max(1, Math.round(Date.now() - msg.ts));
        this.latencyMs = rtt;
        for (const cb of this.pingListeners) cb(rtt);
        return;
      }

      for (const cb of this.messageListeners) cb(msg);
    });

    conn.on('close', () => {
      this.stopPingLoop();
      if (this.status !== 'idle') {
        this.setStatus('disconnected', 'Lawan terputus dari room.');
      }
    });

    conn.on('error', (err) => {
      this.setStatus('error', `Koneksi terputus: ${err.message}`);
    });
  }

  private startPingLoop() {
    this.stopPingLoop();
    this.pingInterval = window.setInterval(() => {
      if (this.conn?.open) {
        this.send({ type: 'ping', ts: Date.now() });
      }
    }, 2500);
  }

  private stopPingLoop() {
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  public send(msg: NetMessage) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(msg);
      } catch {
        // Ignore transient send errors
      }
    }
  }

  public isConnected(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  public disconnect() {
    this.stopPingLoop();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = null;
    this.roomCode = '';
    this.latencyMs = null;
    this.setStatus('idle');
  }
}

export const onlineRoom = new OnlineRoomClient();
