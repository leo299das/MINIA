const net = require('net');
const crypto = require('crypto');

const OP_HANDSHAKE = 0;
const OP_FRAME = 1;
const OP_CLOSE = 2;
const OP_PING = 3;
const OP_PONG = 4;

class DiscordRpcClient {
  constructor() {
    this.socket = null;
    this.clientId = '';
    this.enabled = true;
    this.connected = false;
    this.discordUser = null;
    this.lastError = '';
    this.currentActivity = {
      details: 'In Launcher Arena',
      state: 'Browsing Mods & 3D Skins',
      startTimestamp: Math.floor(Date.now() / 1000)
    };
    this.reconnectTimer = null;
    this.recvBuf = Buffer.alloc(0);
  }

  encodeFrame(op, payloadObj) {
    const json = Buffer.from(JSON.stringify(payloadObj), 'utf8');
    const header = Buffer.alloc(8);
    header.writeInt32LE(op, 0);
    header.writeInt32LE(json.length, 4);
    return Buffer.concat([header, json]);
  }

  getStatus() {
    return {
      enabled: this.enabled,
      configured: Boolean(this.clientId && /^\d{17,20}$/.test(this.clientId.trim())),
      clientId: this.clientId,
      connected: this.connected,
      discordUser: this.discordUser,
      lastError: this.lastError,
      activity: this.currentActivity
    };
  }

  configure({ enabled = true, clientId = '' } = {}) {
    const cleanId = String(clientId || '').trim();
    const changed = this.clientId !== cleanId || this.enabled !== Boolean(enabled);
    this.enabled = Boolean(enabled);
    this.clientId = cleanId;
    if (!this.enabled || !/^\d{17,20}$/.test(this.clientId)) {
      this.disconnect();
      this.lastError = this.enabled ? 'Enter a valid Discord Application Client ID (17-20 digits).' : '';
      return this.getStatus();
    }
    if (changed || !this.connected) {
      this.connect();
    }
    return this.getStatus();
  }

  connect() {
    this.disconnect(false);
    if (!this.enabled || !/^\d{17,20}$/.test(this.clientId)) return;

    let pipeIndex = 0;
    const tryNextPipe = () => {
      if (pipeIndex > 9) {
        this.connected = false;
        this.lastError = 'Discord Desktop app not detected on local RPC pipes (0-9).';
        this.scheduleReconnect();
        return;
      }
      const pipePath =
        process.platform === 'win32'
          ? `\\\\?\\pipe\\discord-ipc-${pipeIndex}`
          : pathJoinTemp(`discord-ipc-${pipeIndex}`);
      pipeIndex++;

      const sock = net.createConnection(pipePath);
      let handshaken = false;

      sock.on('connect', () => {
        this.socket = sock;
        this.recvBuf = Buffer.alloc(0);
        sock.write(this.encodeFrame(OP_HANDSHAKE, { v: 1, client_id: this.clientId }));
      });

      sock.on('data', (chunk) => {
        this.recvBuf = Buffer.concat([this.recvBuf, chunk]);
        while (this.recvBuf.length >= 8) {
          const op = this.recvBuf.readInt32LE(0);
          const len = this.recvBuf.readInt32LE(4);
          if (this.recvBuf.length < 8 + len) break;
          const bodyStr = this.recvBuf.slice(8, 8 + len).toString('utf8');
          this.recvBuf = this.recvBuf.slice(8 + len);

          let msg = null;
          try {
            msg = JSON.parse(bodyStr);
          } catch {
            msg = null;
          }

          if (op === OP_PING) {
            sock.write(this.encodeFrame(OP_PONG, msg || {}));
          } else if (op === OP_CLOSE) {
            this.lastError = msg?.message || 'Discord closed RPC connection.';
            this.connected = false;
            sock.destroy();
          } else if (op === OP_FRAME && msg?.evt === 'READY') {
            handshaken = true;
            this.connected = true;
            this.lastError = '';
            this.discordUser = msg?.data?.user?.username || 'Discord Connected';
            this.pushActivity();
          } else if (op === OP_FRAME && msg?.evt === 'ERROR') {
            this.lastError = msg?.data?.message || 'Discord RPC error';
          }
        }
      });

      sock.on('error', () => {
        if (!handshaken) {
          tryNextPipe();
        } else {
          this.connected = false;
          this.scheduleReconnect();
        }
      });

      sock.on('close', () => {
        if (this.socket === sock) {
          this.socket = null;
          this.connected = false;
          if (handshaken && this.enabled) this.scheduleReconnect();
        }
      });
    };

    tryNextPipe();
  }

  scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    if (!this.enabled || !/^\d{17,20}$/.test(this.clientId)) return;
    this.reconnectTimer = setTimeout(() => {
      if (!this.connected && this.enabled) this.connect();
    }, 15000);
  }

  setActivity({ details, state, startTimestamp, largeImageKey = 'minia_logo', largeImageText = 'MINIA Launcher' }) {
    this.currentActivity = {
      details: details || 'In Launcher Arena',
      state: state || 'Ready to Play',
      startTimestamp: startTimestamp || Math.floor(Date.now() / 1000),
      largeImageKey,
      largeImageText
    };
    if (this.connected && this.socket) {
      this.pushActivity();
    }
  }

  pushActivity() {
    if (!this.socket || !this.connected) return;
    const act = this.currentActivity;
    const payload = {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: {
          details: act.details,
          state: act.state,
          timestamps: act.startTimestamp ? { start: act.startTimestamp } : undefined,
          assets: {
            large_image: act.largeImageKey || 'minia_logo',
            large_text: act.largeImageText || 'MINIA Launcher'
          }
        }
      },
      nonce: crypto.randomUUID()
    };
    try {
      this.socket.write(this.encodeFrame(OP_FRAME, payload));
    } catch {
      this.connected = false;
    }
  }

  disconnect(clearTimer = true) {
    if (clearTimer) clearTimeout(this.reconnectTimer);
    if (this.socket) {
      try {
        this.socket.end();
        this.socket.destroy();
      } catch {
        // ignore
      }
      this.socket = null;
    }
    this.connected = false;
  }
}

function pathJoinTemp(name) {
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp';
  return `${base}/${name}`;
}

module.exports = {
  DiscordRpcClient
};
