/**
 * Minimal RFC 6455 WebSocket helper (zero external dependencies).
 * Used for /v1/rooms/:id/ws real-time huddle sync (<300 ms LAN).
 */
import crypto from "node:crypto";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

/**
 * Encode a UTF-8 string into an RFC 6455 unmasked server frame.
 */
export function encodeWsFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

export function sendWsText(socket, text) {
  if (!socket || socket.destroyed || !socket.writable) return false;
  try {
    socket.write(encodeWsFrame(0x1, Buffer.from(text, "utf8")));
    return true;
  } catch {
    return false;
  }
}

/**
 * Complete the HTTP -> WebSocket upgrade and wire frame parsing.
 */
export function acceptWebSocket(req, socket, head, { onMessage, onClose }) {
  const key = req.headers["sec-websocket-key"];
  if (!key) {
    socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
    socket.destroy();
    return null;
  }

  const accept = crypto
    .createHash("sha1")
    .update(String(key).trim() + WS_GUID)
    .digest("base64");

  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${accept}`,
      "\r\n",
    ].join("\r\n")
  );
  socket.setNoDelay(true);

  let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
  let fragChunks = [];
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    onClose?.();
  };

  socket.on("data", (chunk) => {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;

    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        const big = buf.readBigUInt64BE(2);
        if (big > BigInt(10 * 1024 * 1024)) {
          socket.destroy();
          cleanup();
          return;
        }
        payloadLen = Number(big);
        offset = 10;
      }

      const maskBytes = masked ? 4 : 0;
      const totalLen = offset + maskBytes + payloadLen;
      if (buf.length < totalLen) return;

      let payload = buf.subarray(offset + maskBytes, totalLen);
      if (masked) {
        const mask = buf.subarray(offset, offset + 4);
        const unmasked = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ mask[i & 3];
        }
        payload = unmasked;
      }

      buf = buf.subarray(totalLen);

      if (opcode === 0x8) {
        // Close frame
        try {
          socket.end(encodeWsFrame(0x8, Buffer.alloc(0)));
        } catch {}
        cleanup();
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        try {
          socket.write(encodeWsFrame(0xA, payload));
        } catch {}
        continue;
      }
      if (opcode === 0xA) {
        // Pong
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        fragChunks.push(payload);
        if (fin) {
          const full = fragChunks.length === 1 ? fragChunks[0] : Buffer.concat(fragChunks);
          fragChunks = [];
          onMessage?.(full.toString("utf8"));
        }
      }
    }
  });

  socket.on("close", cleanup);
  socket.on("error", cleanup);
  return socket;
}
