// Camada WebUSB / WebCCID para OakFido2 (ITF_WCID vendor-specific)
const CCID_POWER_ON = 0x62;
const CCID_XFR_BLOCK = 0x6F;
const CCID_DATA_BLOCK_RET = 0x80;
const CCID_CMD_STATUS_TIMEEXT = 0x80;

export class OakWebCCID {
  constructor() {
    this.device = null;
    this.itfNum = null;
    this.epIn = null;
    this.epOut = null;
    this.seq = 0;
  }

  async openDevice(device) {
    this.device = device;
    await this.device.open();
    if (this.device.configuration === null) {
      await this.device.selectConfiguration(1);
    }

    const itf = this.device.configuration.interfaces.find(i =>
      i.alternates.some(a => a.interfaceClass === 0xFF)
    );
    if (!itf) {
      throw new Error("Interface WebCCID (0xFF) não encontrada no dispositivo.");
    }
    const alt = itf.alternates.find(a => a.interfaceClass === 0xFF);
    this.itfNum = itf.interfaceNumber;
    this.epOut = alt.endpoints.find(e => e.direction === "out" && e.type === "bulk").endpointNumber;
    this.epIn = alt.endpoints.find(e => e.direction === "in" && e.type === "bulk").endpointNumber;

    await this.device.claimInterface(this.itfNum);
    await this.powerOn();
    return this.device;
  }

  async connect() {
    if (!navigator.usb) {
      throw new Error("WebUSB não disponível.");
    }
    const dev = await navigator.usb.requestDevice({
      filters: [{ vendorId: 0x1D50, productId: 0x619B }, { vendorId: 0x2E8A }]
    });
    return await this.openDevice(dev);
  }

  async disconnect() {
    if (this.device) {
      try { await this.device.close(); } catch (_) {}
    }
    this.device = null;
  }

  _buildCcidPacket(msgType, payload = new Uint8Array(0)) {
    const buf = new Uint8Array(10 + payload.length);
    const dv = new DataView(buf.buffer);
    buf[0] = msgType;
    dv.setUint32(1, payload.length, true); // dwLength LE
    buf[5] = 0; // bSlot
    buf[6] = (this.seq++) & 0xFF;
    buf[7] = 0;
    dv.setUint16(8, 0, true);
    buf.set(payload, 10);
    return buf;
  }

  async _readCcidResponse() {
    while (true) {
      const res = await this.device.transferIn(this.epIn, 4096);
      const data = new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength);
      if (data.length < 10) continue;
      const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const dwLen = dv.getUint32(1, true);
      const status = data[7];
      // Se TIMEEXT (aguardando toque ou processamento longo), continua lendo
      if ((status & 0xC0) === CCID_CMD_STATUS_TIMEEXT) {
        continue;
      }
      return data.slice(10, 10 + dwLen);
    }
  }

  async powerOn() {
    const pkt = this._buildCcidPacket(CCID_POWER_ON);
    await this.device.transferOut(this.epOut, pkt);
    return await this._readCcidResponse();
  }

  async apdu(cla, ins, p1, p2, data = new Uint8Array(0)) {
    let apduBuf;
    if (data.length === 0) {
      apduBuf = new Uint8Array([cla, ins, p1, p2]);
    } else if (data.length <= 255) {
      apduBuf = new Uint8Array(5 + data.length);
      apduBuf.set([cla, ins, p1, p2, data.length], 0);
      apduBuf.set(data, 5);
    } else {
      apduBuf = new Uint8Array(7 + data.length);
      apduBuf[0] = cla; apduBuf[1] = ins; apduBuf[2] = p1; apduBuf[3] = p2;
      apduBuf[4] = 0;
      apduBuf[5] = (data.length >> 8) & 0xFF;
      apduBuf[6] = data.length & 0xFF;
      apduBuf.set(data, 7);
    }
    const pkt = this._buildCcidPacket(CCID_XFR_BLOCK, apduBuf);
    await this.device.transferOut(this.epOut, pkt);
    const resp = await this._readCcidResponse();
    if (resp.length < 2) {
      throw new Error("Resposta APDU inválida.");
    }
    const sw1 = resp[resp.length - 2];
    const sw2 = resp[resp.length - 1];
    const sw = (sw1 << 8) | sw2;
    return { data: resp.slice(0, resp.length - 2), sw };
  }

  async selectAid(aidBytes) {
    const r = await this.apdu(0x00, 0xA4, 0x04, 0x00, new Uint8Array(aidBytes));
    if (r.sw !== 0x9000) {
      throw new Error(`Falha ao selecionar AID (SW=${r.sw.toString(16).toUpperCase()})`);
    }
    return r.data;
  }
}

export function hexToBytes(hex) {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length % 2 !== 0) throw new Error("Hex inválido.");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0").toUpperCase()).join("");
}

export function base32ToBytes(b32) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = b32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | alphabet.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xFF);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

// CRC16 ISO13239 (usado em otp_config_t do pico-fido)
export function crc16Iso13239(data) {
  let crc = 0xFFFF;
  for (const b of data) {
    crc ^= b;
    for (let i = 0; i < 8; i++) {
      const carry = crc & 1;
      crc >>>= 1;
      if (carry) crc ^= 0x8408;
    }
  }
  return (~crc) & 0xFFFF;
}
