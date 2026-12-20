const net = require('net');
const dns = require('dns').promises;

function writeVarInt(value) {
  const bytes = [];
  let val = value >>> 0;
  while (true) {
    if ((val & 0xffffff80) === 0) {
      bytes.push(val);
      break;
    }
    bytes.push((val & 0x7f) | 0x80);
    val >>>= 7;
  }
  return Buffer.from(bytes);
}

function readVarInt(buffer, offset = 0) {
  let numRead = 0;
  let result = 0;
  let byte = 0;
  do {
    if (offset + numRead >= buffer.length) return null;
    byte = buffer[offset + numRead];
    result |= (byte & 0x7f) << (7 * numRead);
    numRead++;
    if (numRead > 5) throw new Error('VarInt too big');
  } while ((byte & 0x80) !== 0);
  return { value: result, length: numRead };
}

function createPacket(packetId, dataBuf) {
  const idBuf = writeVarInt(packetId);
  const body = Buffer.concat([idBuf, dataBuf]);
  return Buffer.concat([writeVarInt(body.length), body]);
}

function parseMotd(description) {
  if (!description) return '';
  if (typeof description === 'string') return description.replace(/§./g, '');
  let out = description.text || '';
  if (Array.isArray(description.extra)) {
    out += description.extra.map((e) => (typeof e === 'string' ? e : parseMotd(e))).join('');
  }
  return out.replace(/§./g, '').trim();
}

/**
 * Resolves SRV record `_minecraft._tcp.<host>` if available, then performs SLP handshake + status request.
 */
async function pingMinecraftServer(host, port = 25565, timeoutMs = 4500) {
  let connectHost = host;
  let connectPort = Number(port) || 25565;

  if (connectPort === 25565 && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    try {
      const records = await dns.resolveSrv(`_minecraft._tcp.${host}`);
      if (records && records.length) {
        connectHost = records[0].name;
        connectPort = records[0].port;
      }
    } catch {
      // No SRV record; use host directly
    }
  }

  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    let settled = false;
    let recvBuffer = Buffer.alloc(0);

    const finish = (result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.on('timeout', () => finish({ online: false, error: 'Connection timed out' }));
    socket.on('error', (err) => finish({ online: false, error: err.message }));

    socket.connect(connectPort, connectHost, () => {
      const hostBuf = Buffer.from(host, 'utf8');
      const portBuf = Buffer.alloc(2);
      portBuf.writeUInt16BE(connectPort, 0);

      const handshakeData = Buffer.concat([
        writeVarInt(765), // Modern protocol version (works across modern servers)
        writeVarInt(hostBuf.length),
        hostBuf,
        portBuf,
        writeVarInt(1) // Next state: status
      ]);

      socket.write(createPacket(0x00, handshakeData));
      socket.write(createPacket(0x00, Buffer.alloc(0)));
    });

    socket.on('data', (chunk) => {
      recvBuffer = Buffer.concat([recvBuffer, chunk]);
      try {
        const lenInfo = readVarInt(recvBuffer, 0);
        if (!lenInfo) return;
        const totalNeeded = lenInfo.length + lenInfo.value;
        if (recvBuffer.length < totalNeeded) return;

        let pos = lenInfo.length;
        const idInfo = readVarInt(recvBuffer, pos);
        if (!idInfo) return;
        pos += idInfo.length;

        const strLenInfo = readVarInt(recvBuffer, pos);
        if (!strLenInfo) return;
        pos += strLenInfo.length;

        const jsonStr = recvBuffer.slice(pos, pos + strLenInfo.value).toString('utf8');
        const payload = JSON.parse(jsonStr);
        const latency = Date.now() - start;

        finish({
          online: true,
          latency,
          version: payload.version?.name || 'Unknown',
          playersOnline: payload.players?.online ?? 0,
          playersMax: payload.players?.max ?? 0,
          motd: parseMotd(payload.description),
          favicon: payload.favicon || null
        });
      } catch (err) {
        finish({ online: false, error: err.message });
      }
    });
  });
}

module.exports = { pingMinecraftServer };
