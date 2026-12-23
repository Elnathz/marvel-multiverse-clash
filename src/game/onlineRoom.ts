import mqtt, { type MqttClient } from 'mqtt';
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
  | { type: 'guest_hello'; guestId: string }
  | { type: 'host_welcome'; hostId: string }
  | { type: 'peer_leave' }
  | { type: 'lobby_sync'; payload: LobbyStatePacket }
  | { type: 'guest_pick'; charId: string; ready: boolean }
  | { type: 'start_match'; p1CharId: string; p2CharId: string; stageId: StageId }
  | { type: 'guest_input'; input: NetInputPacket }
  | { type: 'frame_state'; snapshot: NetFrameSnapshot }
  | { type: 'rematch' }
  | { type: 'return_lobby' }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number };

// Verified live public WSS MQTT brokers (work over TLS TCP on Android/iOS 4G/5G CGNAT & WiFi)
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const TOPIC_PREFIX = 'mvc26/r/';

function generate4DigitCode(): string {
  return String(1000 + Math.floor(Math.random() * 9000));
}

function makeClientId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

class OnlineRoomClient {
  private client: MqttClient | null = null;
  private raceClients: MqttClient[] = [];
  private statusListeners = new Set<(status: RoomStatus, detail?: string) => void>();
  private messageListeners = new Set<(msg: NetMessage) => void>();
  private pingListeners = new Set<(ms: number) => void>();
  private pingInterval: number | null = null;
  private helloInterval: number | null = null;
  private lastPeerSeen = 0;

  public role: 'host' | 'guest' | null = null;
  public roomCode = '';
  public status: RoomStatus = 'idle';
  public latencyMs: number | null = null;

  private myId = makeClientId('mvc');
  private publishTopic = '';
  private subscribeTopic = '';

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
    this.myId = makeClientId('host');
    const code = generate4DigitCode();
    this.roomCode = code;
    this.publishTopic = `${TOPIC_PREFIX}${code}/h`;
    this.subscribeTopic = `${TOPIC_PREFIX}${code}/g`;
    this.setStatus('creating', 'Membuka room mabar...');

    return new Promise((resolve, reject) => {
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.cleanupRaceClients();
          this.setStatus('error', 'Server mabar lambat merespons. Cek internet & coba lagi.');
          reject(new Error('Relay connect timeout'));
        }
      }, 10000);

      // Connect to both verified WSS relays in parallel; lock onto whichever connects first!
      const clients: MqttClient[] = BROKERS.map((url) =>
        mqtt.connect(url, {
          clientId: makeClientId('mvc-h'),
          clean: true,
          keepalive: 25,
          connectTimeout: 8000,
          reconnectPeriod: 1500,
        })
      );
      this.raceClients = clients;

      clients.forEach((c) => {
        c.on('connect', () => {
          if (settled) {
            if (this.client !== c) c.end(true);
            return;
          }
          settled = true;
          window.clearTimeout(timeout);
          this.client = c;
          // Close slower broker(s)
          for (const other of clients) {
            if (other !== c) other.end(true);
          }
          this.raceClients = [];

          c.subscribe(this.subscribeTopic, { qos: 0 }, (err) => {
            if (err) {
              this.setStatus('error', 'Gagal menyiapkan channel room.');
              reject(err);
              return;
            }
            this.attachClientMessageHandler(c);
            this.setStatus('waiting_guest', 'Room aktif! Kirim kode atau link WA ke temanmu.');
            resolve(code);
          });
        });

        c.on('error', () => {
          // Ignore single broker errors while racing
        });
      });
    });
  }

  public joinRoom(rawCode: string): Promise<void> {
    const code = rawCode.trim().replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    if (code.length < 4) {
      this.setStatus('error', 'Masukkan 4 angka kode room dari Player 1.');
      return Promise.reject(new Error('Invalid room code'));
    }

    this.disconnect();
    this.role = 'guest';
    this.myId = makeClientId('guest');
    this.roomCode = code;
    this.publishTopic = `${TOPIC_PREFIX}${code}/g`;
    this.subscribeTopic = `${TOPIC_PREFIX}${code}/h`;
    this.setStatus('connecting', `Masuk ke Room ${code}...`);

    return new Promise((resolve, reject) => {
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.stopHelloLoop();
          this.cleanupRaceClients();
          this.setStatus(
            'error',
            `Room ${code} tidak merespons. Pastikan Player 1 masih membuka halaman room.`
          );
          reject(new Error('Room not found'));
        }
      }, 11000);

      // Race both brokers simultaneously so Guest ALWAYS finds Host regardless of which broker Host got!
      const clients: MqttClient[] = BROKERS.map((url) =>
        mqtt.connect(url, {
          clientId: makeClientId('mvc-g'),
          clean: true,
          keepalive: 25,
          connectTimeout: 8000,
          reconnectPeriod: 1500,
        })
      );
      this.raceClients = clients;

      const sendHelloAll = () => {
        const payload = JSON.stringify({ type: 'guest_hello', guestId: this.myId });
        for (const c of clients) {
          if (c.connected) {
            c.publish(this.publishTopic, payload, { qos: 0 });
          }
        }
      };

      clients.forEach((c) => {
        c.on('connect', () => {
          if (settled) {
            if (this.client !== c) c.end(true);
            return;
          }
          c.subscribe(this.subscribeTopic, { qos: 0 }, () => {
            c.publish(
              this.publishTopic,
              JSON.stringify({ type: 'guest_hello', guestId: this.myId }),
              { qos: 0 }
            );
          });
        });

        c.on('message', (_topic, buf) => {
          if (settled) return;
          let msg: NetMessage;
          try {
            msg = JSON.parse(buf.toString()) as NetMessage;
          } catch {
            return;
          }
          if (msg.type === 'host_welcome' || msg.type === 'lobby_sync') {
            settled = true;
            window.clearTimeout(timeout);
            this.stopHelloLoop();
            this.client = c;
            for (const other of clients) {
              if (other !== c) other.end(true);
            }
            this.raceClients = [];
            this.lastPeerSeen = Date.now();
            this.attachClientMessageHandler(c);
            this.startPingLoop();
            this.setStatus('connected', 'Berhasil terhubung! Pilih karaktermu.');
            if (msg.type === 'lobby_sync') {
              for (const cb of this.messageListeners) cb(msg);
            }
            resolve();
          }
        });

        c.on('error', () => {
          // Ignore individual broker errors while racing
        });
      });

      this.helloInterval = window.setInterval(sendHelloAll, 900);
    });
  }

  private attachClientMessageHandler(c: MqttClient) {
    // Re-subscribe automatically every time mobile browser reconnects (e.g. after returning from WhatsApp)
    c.on('connect', () => {
      if (this.subscribeTopic) {
        c.subscribe(this.subscribeTopic, { qos: 0 });
      }
      if (this.role === 'guest' && this.status === 'connected') {
        this.send({ type: 'guest_hello', guestId: this.myId });
      }
    });

    c.on('message', (_topic, buf) => {
      let msg: NetMessage;
      try {
        msg = JSON.parse(buf.toString()) as NetMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      this.lastPeerSeen = Date.now();

      if (msg.type === 'guest_hello' && this.role === 'host') {
        this.send({ type: 'host_welcome', hostId: this.myId });
        if (this.status !== 'connected') {
          this.setStatus('connected', 'Player 2 berhasil masuk! Siap bertarung.');
          this.startPingLoop();
        }
        return;
      }

      if (msg.type === 'host_welcome') {
        return;
      }

      if (msg.type === 'peer_leave') {
        this.stopPingLoop();
        if (this.status !== 'idle') {
          this.setStatus('disconnected', 'Lawan keluar dari room.');
        }
        return;
      }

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
  }

  private startPingLoop() {
    this.stopPingLoop();
    this.lastPeerSeen = Date.now();
    this.pingInterval = window.setInterval(() => {
      if (this.client?.connected) {
        this.send({ type: 'ping', ts: Date.now() });
      }
      // Only trigger disconnect if completely silent for > 22 seconds
      if (this.status === 'connected' && Date.now() - this.lastPeerSeen > 22000) {
        this.stopPingLoop();
        this.setStatus('disconnected', 'Koneksi dengan lawan terputus.');
      }
    }, 2500);
  }

  private stopPingLoop() {
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private stopHelloLoop() {
    if (this.helloInterval !== null) {
      window.clearInterval(this.helloInterval);
      this.helloInterval = null;
    }
  }

  private cleanupRaceClients() {
    for (const c of this.raceClients) {
      try {
        c.end(true);
      } catch {
        // ignore
      }
    }
    this.raceClients = [];
  }

  public send(msg: NetMessage) {
    if (this.client && this.client.connected && this.publishTopic) {
      try {
        this.client.publish(this.publishTopic, JSON.stringify(msg), { qos: 0 });
      } catch {
        // ignore transient errors
      }
    }
  }

  public isConnected(): boolean {
    return this.status === 'connected' && Boolean(this.client?.connected);
  }

  public disconnect() {
    this.stopPingLoop();
    this.stopHelloLoop();
    if (this.client && this.client.connected && this.publishTopic) {
      try {
        this.client.publish(this.publishTopic, JSON.stringify({ type: 'peer_leave' }), { qos: 0 });
      } catch {
        // ignore
      }
    }
    this.cleanupRaceClients();
    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }
    this.role = null;
    this.roomCode = '';
    this.publishTopic = '';
    this.subscribeTopic = '';
    this.latencyMs = null;
    this.setStatus('idle');
  }
}

export const onlineRoom = new OnlineRoomClient();
