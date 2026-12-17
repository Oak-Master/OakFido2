import { OakWebCCID, hexToBytes, bytesToHex, base32ToBytes, crc16Iso13239 } from "./webccid.js";
import { renderBrandAvatar, UI_ICONS } from "./icons.js";

const RESCUE_AID = [0xA0, 0x58, 0x3F, 0xC1, 0x9B, 0x7E, 0x4F, 0x21];
const MAN_AID    = [0xA0, 0x00, 0x00, 0x05, 0x27, 0x47, 0x11, 0x17];
const OATH_AID   = [0xA0, 0x00, 0x00, 0x05, 0x27, 0x21, 0x01];
const OTP_AID    = [0xA0, 0x00, 0x00, 0x05, 0x27, 0x20, 0x01];

const ccid = new OakWebCCID();
const $ = (id) => document.getElementById(id);
let oathAccounts = [];
let oathLastStep = -1;
let oathTimerId = null;
let hwConnected = false;

function toast(msg, isErr = false) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.toggle("err", isErr);
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 4500);
}

function showConfirm(title, message, okText = "Confirmar", isDanger = false) {
  return new Promise((resolve) => {
    const dlg = $("confirm-dialog");
    $("dlg-title").textContent = title;
    $("dlg-desc").textContent = message;
    const okBtn = $("dlg-ok");
    const cancelBtn = $("dlg-cancel");
    okBtn.textContent = okText;
    okBtn.className = isDanger ? "btn btn-danger" : "btn btn-primary";

    const cleanup = (ans) => {
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("cancel", onCancel);
      if (dlg.open) dlg.close();
      resolve(ans);
    };
    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("cancel", onCancel);
    dlg.showModal();
    if (isDanger) cancelBtn.focus();
  });
}

function setConnected(on) {
  $("conn-pill").textContent = on ? "Conectado (WebUSB)" : "Desconectado";
  $("conn-pill").className = on ? "pill pill-on" : "pill pill-off";
  $("btn-connect").classList.toggle("hidden", on);
  $("btn-disconnect").classList.toggle("hidden", !on);

  [
    "btn-refresh-home", "btn-reboot", "btn-bootsel",
    "btn-read-phy", "btn-save-phy", "btn-export-phy", "btn-import-phy",
    "btn-oath-calc", "btn-oath-add", "btn-oath-import",
    "btn-slots-refresh", "btn-slots-swap", "btn-slot-program",
    "btn-reset-oath", "btn-reset-fido"
  ].forEach(id => { $(id).disabled = !on; });
}

// Navegação de abas
document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    btn.classList.add("active");
    $(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Parse TLV simples (tag 1B, len 1B, val N bytes)
function parseTlv(bytes) {
  const map = new Map();
  let i = 0;
  while (i + 1 < bytes.length) {
    const tag = bytes[i++];
    const len = bytes[i++];
    if (i + len > bytes.length) break;
    map.set(tag, bytes.slice(i, i + len));
    i += len;
  }
  return map;
}

function formatBytes(n) {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / 1024).toFixed(1)} KB`;
}

async function loadHome() {
  const sel = await ccid.selectAid(RESCUE_AID);
  const ver = sel.length >= 4 ? `v${sel[2]}.${sel[3]}` : "—";
  const serial = sel.length >= 12 ? bytesToHex(sel.slice(4, 12)) : "—";

  $("info-product").textContent = ccid.device?.productName || "OakFido2";
  $("info-version").textContent = ver;
  $("info-serial").textContent = serial;
  $("info-vidpid").textContent =
    `${ccid.device.vendorId.toString(16).padStart(4, "0").toUpperCase()}:${ccid.device.productId.toString(16).padStart(4, "0").toUpperCase()}`;

  const flashRes = await ccid.apdu(0x80, 0x1E, 0x02, 0x00);
  if (flashRes.sw === 0x9000 && flashRes.data.length >= 16) {
    const dv = new DataView(flashRes.data.buffer, flashRes.data.byteOffset, flashRes.data.byteLength);
    const free = dv.getUint32(0, false);
    const used = dv.getUint32(4, false);
    const total = dv.getUint32(8, false);
    const nfiles = dv.getUint32(12, false);
    $("info-flash").textContent = `${formatBytes(used)} usado / ${formatBytes(total)} (${formatBytes(free)} livre)`;
    $("info-files").textContent = `${nfiles} arquivo(s)`;
  }
}

async function loadPhy() {
  await ccid.selectAid(RESCUE_AID);
  const res = await ccid.apdu(0x80, 0x1E, 0x01, 0x00);
  if (res.sw !== 0x9000) throw new Error(`Erro ao ler PHY (SW=${res.sw.toString(16)})`);
  const tlv = parseTlv(res.data);

  if (tlv.has(0x00) && tlv.get(0x00).length === 4) {
    const v = tlv.get(0x00);
    $("cfg-vid").value = bytesToHex(v.slice(0, 2));
    $("cfg-pid").value = bytesToHex(v.slice(2, 4));
  } else {
    $("cfg-vid").value = ccid.device.vendorId.toString(16).padStart(4, "0").toUpperCase();
    $("cfg-pid").value = ccid.device.productId.toString(16).padStart(4, "0").toUpperCase();
  }
  $("cfg-led-gpio").value = tlv.has(0x04) ? tlv.get(0x04)[0] : 16;
  $("cfg-led-btness").value = tlv.has(0x05) ? Math.min(15, tlv.get(0x05)[0]) : 15;
  $("cfg-up-btn").value = tlv.has(0x08) ? tlv.get(0x08)[0] : 0;
  $("cfg-led-driver").value = tlv.has(0x0C) ? String(tlv.get(0x0C)[0]) : "3";
  $("cfg-led-idle-color").value = tlv.has(0x10) ? String(tlv.get(0x10)[0]) : "5";
  $("cfg-led-read-color").value = tlv.has(0x11) ? String(tlv.get(0x11)[0]) : "1";
  $("cfg-led-accept-color").value = tlv.has(0x12) ? String(tlv.get(0x12)[0]) : "2";
  if (tlv.has(0x13) && tlv.get(0x13).length === 2) {
    $("cfg-led-dimm-speed").value = (tlv.get(0x13)[0] << 8) | tlv.get(0x13)[1];
  } else {
    $("cfg-led-dimm-speed").value = 1000;
  }
  $("cfg-led-dimm-type").value = tlv.has(0x14) ? String(tlv.get(0x14)[0]) : "2";

  if (tlv.has(0x06) && tlv.get(0x06).length === 2) {
    const opts = (tlv.get(0x06)[0] << 8) | tlv.get(0x06)[1];
    $("cfg-opt-dimm").checked = !!(opts & 0x0002);
    $("cfg-opt-nopwr").checked = !!(opts & 0x0004);
    $("cfg-opt-steady").checked = !!(opts & 0x0008);
  }
  if (tlv.has(0x09)) {
    const raw = tlv.get(0x09);
    const end = raw.indexOf(0);
    $("cfg-product").value = new TextDecoder().decode(end >= 0 ? raw.slice(0, end) : raw);
  } else {
    $("cfg-product").value = ccid.device?.productName || "OakFido2";
  }
  if (tlv.has(0x0B)) {
    const itf = tlv.get(0x0B)[0];
    $("cfg-itf-ccid").checked = !!(itf & 0x01);
    $("cfg-itf-wcid").checked = !!(itf & 0x02);
    $("cfg-itf-hid").checked  = !!(itf & 0x04);
    $("cfg-itf-kb").checked   = !!(itf & 0x08);
  }
}

async function savePhy() {
  if (!$("cfg-itf-wcid").checked) {
    const ok = await showConfirm(
      "Desativar WebUSB?",
      "Desmarcar WebUSB/WebCCID impedirá que esta página acesse a placa depois do reboot.",
      "Desativar mesmo assim",
      true
    );
    if (!ok) return;
  }

  // Validação estrita de tamanho antes de enviar (previne bug em phy_unserialize_data)
  const vidHex = $("cfg-vid").value.trim().padStart(4, "0");
  const pidHex = $("cfg-pid").value.trim().padStart(4, "0");
  if (!/^[0-9a-fA-F]{4}$/.test(vidHex) || !/^[0-9a-fA-F]{4}$/.test(pidHex)) {
    throw new Error("VID e PID devem ter exatamente 4 dígitos hexadecimais.");
  }
  const vidBytes = hexToBytes(vidHex);
  const pidBytes = hexToBytes(pidHex);

  const gpio = Math.max(0, Math.min(29, parseInt($("cfg-led-gpio").value, 10) || 16));
  const btness = Math.max(0, Math.min(15, parseInt($("cfg-led-btness").value, 10) || 15));
  const upBtn = Math.max(0, Math.min(60, parseInt($("cfg-up-btn").value, 10) || 0));
  const driver = parseInt($("cfg-led-driver").value, 10);
  const idleColor = parseInt($("cfg-led-idle-color").value, 10);
  const readColor = parseInt($("cfg-led-read-color").value, 10);
  const acceptColor = parseInt($("cfg-led-accept-color").value, 10);
  const dimmSpeed = Math.max(200, Math.min(4000, parseInt($("cfg-led-dimm-speed").value, 10) || 1000));
  const dimmType = parseInt($("cfg-led-dimm-type").value, 10);

  let opts = 0x0001; // WCID
  if ($("cfg-opt-dimm").checked) opts |= 0x0002;
  if ($("cfg-opt-nopwr").checked) opts |= 0x0004;
  if ($("cfg-opt-steady").checked) opts |= 0x0008;

  let itf = 0;
  if ($("cfg-itf-ccid").checked) itf |= 0x01;
  if ($("cfg-itf-wcid").checked) itf |= 0x02;
  if ($("cfg-itf-hid").checked)  itf |= 0x04;
  if ($("cfg-itf-kb").checked)   itf |= 0x08;

  const prodText = ($("cfg-product").value || "OakFido2").slice(0, 31);
  const prodBytes = new TextEncoder().encode(prodText);
  const prodWithNull = new Uint8Array(prodBytes.length + 1);
  prodWithNull.set(prodBytes, 0);

  const payload = [
    0x00, 4, vidBytes[0], vidBytes[1], pidBytes[0], pidBytes[1],
    0x04, 1, gpio,
    0x05, 1, btness,
    0x06, 2, (opts >> 8) & 0xFF, opts & 0xFF,
    0x08, 1, upBtn,
    0x09, prodWithNull.length, ...prodWithNull,
    0x0B, 1, itf,
    0x0C, 1, driver & 0xFF,
    0x10, 1, idleColor & 0xFF,
    0x11, 1, readColor & 0xFF,
    0x12, 1, acceptColor & 0xFF,
    0x13, 2, (dimmSpeed >> 8) & 0xFF, dimmSpeed & 0xFF,
    0x14, 1, dimmType & 0xFF
  ];

  await ccid.selectAid(RESCUE_AID);
  const res = await ccid.apdu(0x80, 0x1C, 0x01, 0x00, new Uint8Array(payload));
  if (res.sw !== 0x9000) {
    throw new Error(`Falha ao salvar PHY (SW=${res.sw.toString(16)})`);
  }
  toast("Configurações salvas na flash! Clique em 'Reiniciar Placa' para aplicar mudanças USB/LED.");
}

function renderOathList(filter = "") {
  const q = filter.trim().toLowerCase();
  const listEl = $("oath-list");
  listEl.innerHTML = "";
  const items = q ? oathAccounts.filter(a => a.name.toLowerCase().includes(q)) : oathAccounts;
  if (!items.length) {
    listEl.textContent = oathAccounts.length ? "Nenhuma conta encontrada." : "Nenhuma conta 2FA salva na placa ainda.";
    return;
  }
  for (const acc of items) {
    const row = document.createElement("div");
    row.className = "oath-item";
    row.innerHTML = `
      <div class="brand-left">
        ${renderBrandAvatar(acc.name)}
        <div style="min-width:0">
          <strong>${escapeHtml(acc.name)}</strong>
        </div>
      </div>
      <div class="actions">
        <span class="oath-code mono" title="Clique para copiar">${acc.code}</span>
        <button class="btn btn-ghost" data-act="copy" aria-label="Copiar código">${UI_ICONS.copy} Copiar</button>
        <button class="btn btn-danger" data-act="del" aria-label="Remover conta">${UI_ICONS.trash}</button>
      </div>
    `;
    const copyFn = () => {
      navigator.clipboard?.writeText(acc.code);
      toast(`Código ${acc.code} copiado!`);
    };
    row.querySelector(".oath-code").addEventListener("click", copyFn);
    row.querySelector('[data-act="copy"]').addEventListener("click", copyFn);
    row.querySelector('[data-act="del"]').addEventListener("click", async () => {
      const ok = await showConfirm("Remover conta 2FA", `Deseja remover "${acc.name}" da placa?`, "Remover", true);
      if (!ok) return;
      const nBytes = new TextEncoder().encode(acc.name);
      await ccid.selectAid(OATH_AID);
      const del = await ccid.apdu(0x00, 0x02, 0x00, 0x00, new Uint8Array([0x71, nBytes.length, ...nBytes]));
      if (del.sw === 0x9000) {
        toast("Conta removida!");
        await calcAllOath();
      }
    });
    listEl.appendChild(row);
  }
}

function startOathTimer() {
  if (oathTimerId) clearInterval(oathTimerId);
  const tick = () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const rem = 30 - (nowSec % 30);
    const step = Math.floor(nowSec / 30);
    $("oath-timer-text").textContent = `Expira em ${rem}s`;
    $("oath-timer-bar").style.width = `${(rem / 30) * 100}%`;
    if (hwConnected && oathLastStep !== -1 && step !== oathLastStep) {
      calcAllOath().catch(() => {});
    }
  };
  tick();
  oathTimerId = setInterval(tick, 500);
}

async function calcAllOath() {
  await ccid.selectAid(OATH_AID);
  const step = Math.floor(Date.now() / 1000 / 30);
  oathLastStep = step;
  const chal = new Uint8Array(8);
  const dv = new DataView(chal.buffer);
  dv.setUint32(0, Math.floor(step / 0x100000000), false);
  dv.setUint32(4, step >>> 0, false);

  const payload = new Uint8Array([0x74, 8, ...chal]);
  const res = await ccid.apdu(0x00, 0xA4, 0x00, 0x01, payload);
  if (res.sw !== 0x9000) throw new Error(`Erro OATH CALC_ALL (SW=${res.sw.toString(16)})`);

  oathAccounts = [];
  let i = 0;
  while (i + 1 < res.data.length) {
    const tag = res.data[i++];
    const len = res.data[i++];
    const val = res.data.slice(i, i + len);
    i += len;
    if (tag === 0x71) {
      const name = new TextDecoder().decode(val);
      let code = "------";
      if (i + 1 < res.data.length && (res.data[i] === 0x76 || res.data[i] === 0x75)) {
        const cTag = res.data[i++];
        const cLen = res.data[i++];
        const cVal = res.data.slice(i, i + cLen);
        i += cLen;
        if (cTag === 0x76 && cVal.length >= 5) {
          const digits = cVal[0];
          const num = ((cVal[1] << 24) | (cVal[2] << 16) | (cVal[3] << 8) | cVal[4]) >>> 0;
          code = String(num % (10 ** digits)).padStart(digits, "0");
        }
      }
      oathAccounts.push({ name, code });
    }
  }
  renderOathList($("oath-search").value);
  startOathTimer();
}

async function addOath() {
  const name = $("oath-name").value.trim();
  const secretB32 = $("oath-secret").value.trim();
  if (!name || !secretB32) throw new Error("Preencha nome e chave secreta Base32.");
  const nameBytes = new TextEncoder().encode(name);
  const secBytes = base32ToBytes(secretB32);
  if (secBytes.length === 0) throw new Error("Chave Base32 inválida.");

  const alg = parseInt($("oath-alg").value, 10);
  const digits = parseInt($("oath-digits").value, 10);
  const typeAlg = 0x20 | (alg & 0x0F); // TOTP (0x20) + alg

  const payload = new Uint8Array([
    0x71, nameBytes.length, ...nameBytes,
    0x73, secBytes.length + 2, typeAlg, digits, ...secBytes
  ]);
  await ccid.selectAid(OATH_AID);
  const res = await ccid.apdu(0x00, 0x01, 0x00, 0x00, payload);
  if (res.sw !== 0x9000) throw new Error(`Erro ao salvar OATH (SW=${res.sw.toString(16)})`);
  $("oath-name").value = "";
  $("oath-secret").value = "";
  toast("Conta 2FA salva na placa!");
  await calcAllOath();
}

async function refreshSlots() {
  await ccid.selectAid(OTP_AID);
  const res = await ccid.apdu(0x00, 0x01, 0x14, 0x00);
  if (res.sw === 0x9000 && res.data.length >= 6) {
    const mask = res.data[5];
    for (let s = 1; s <= 4; s++) {
      $(`slot${s}-status`).textContent = (mask & (1 << (s - 1))) ? "Configurado" : "Vazio";
    }
  } else {
    for (let s = 1; s <= 4; s++) $(`slot${s}-status`).textContent = "Disponível";
  }
}

async function programSlot() {
  const slot = $("slot-num").value;
  const mode = $("slot-mode").value;
  const rawInput = $("slot-secret").value.trim();

  // otp_config_t = 52 bytes: fixed[16], uid[6], aes_key[16], acc_code[6], fixed_size, ext_flags, tkt_flags, cfg_flags, rfu[2], crc(2)
  const cfg = new Uint8Array(52);
  if (mode === "chalresp") {
    const hex = rawInput || bytesToHex(crypto.getRandomValues(new Uint8Array(20)));
    const key = hexToBytes(hex);
    if (key.length !== 20) throw new Error("HMAC-SHA1 exige exatamente 20 bytes (40 dígitos hex).");
    cfg.set(key.slice(0, 16), 22); // aes_key[16]
    cfg.set(key.slice(16, 20), 16); // uid[0..3]
    cfg[46] = 0x20; // tkt_flags: YUBICO_OTP / CHALRESP
    cfg[47] = 0x26; // cfg_flags: CHAL_HMAC | HMAC_LT64
    if (!rawInput) $("slot-secret").value = hex;
  } else {
    if (!rawInput) throw new Error("Digite a senha estática.");
    const pw = new TextEncoder().encode(rawInput).slice(0, 16);
    cfg.set(pw, 0);
    cfg[44] = pw.length; // fixed_size
    cfg[47] = 0x20; // STATIC_TICKET
  }
  const crc = crc16Iso13239(cfg.slice(0, 50));
  cfg[50] = crc & 0xFF;
  cfg[51] = (crc >> 8) & 0xFF;

  const slotNum = parseInt($("slot-num").value, 10);
  const p1 = 0x01;
  const p2 = (slotNum - 1) & 0xFF;
  await ccid.selectAid(OTP_AID);
  const res = await ccid.apdu(0x00, 0x01, p1, p2, cfg);
  if (res.sw !== 0x9000) throw new Error(`Erro ao gravar Slot ${slot} (SW=${res.sw.toString(16)})`);
  toast(`Slot ${slot} gravado na placa!`);
  await refreshSlots();
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Eventos
$("btn-connect").addEventListener("click", async () => {
  try {
    await ccid.connect();
    hwConnected = true;
    setConnected(true);
    await loadHome();
    await loadPhy();
    await refreshSlots();
    toast("OakFido2 conectado!");
  } catch (e) {
    toast(e.message || String(e), true);
  }
});

$("btn-disconnect").addEventListener("click", async () => {
  hwConnected = false;
  await ccid.disconnect();
  setConnected(false);
  toast("Desconectado.");
});

$("oath-search").addEventListener("input", (e) => renderOathList(e.target.value));

$("btn-refresh-home").addEventListener("click", () => loadHome().catch(e => toast(e.message, true)));
$("btn-read-phy").addEventListener("click", () => loadPhy().then(() => toast("Lido da flash!")).catch(e => toast(e.message, true)));
$("btn-save-phy").addEventListener("click", () => savePhy().catch(e => toast(e.message, true)));

$("btn-reboot").addEventListener("click", async () => {
  try {
    await ccid.selectAid(RESCUE_AID);
    await ccid.apdu(0x80, 0x1F, 0x00, 0x00);
  } catch (_) {}
  await ccid.disconnect();
  setConnected(false);
  toast("Placa reiniciando... reconecte em alguns segundos.");
});

$("btn-bootsel").addEventListener("click", async () => {
  const ok = await showConfirm("Modo BOOTSEL", "Reiniciar a placa em modo pendrive de gravação (RPI-RP2)?", "Reiniciar em BOOTSEL", false);
  if (!ok) return;
  try {
    await ccid.selectAid(RESCUE_AID);
    await ccid.apdu(0x80, 0x1F, 0x01, 0x00);
  } catch (_) {}
  await ccid.disconnect();
  setConnected(false);
  toast("Placa entrou em modo BOOTSEL (RPI-RP2).");
});

$("btn-oath-calc").addEventListener("click", () => calcAllOath().catch(e => toast(e.message, true)));
$("btn-oath-add").addEventListener("click", () => addOath().catch(e => toast(e.message, true)));
$("btn-oath-import").addEventListener("click", () => $("oath-import-file").click());
$("oath-import-file").addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const json = JSON.parse(await file.text());
    const services = json.services || [];
    if (!services.length) throw new Error("Nenhuma conta encontrada no .2fas (ou arquivo ainda está com senha).");
    await ccid.selectAid(OATH_AID);
    let ok = 0;
    for (const svc of services) {
      const secret = (svc.secret || "").trim().replace(/\s+/g, "");
      if (!secret) continue;
      const otp = svc.otp || {};
      const issuer = (otp.issuer || svc.name || "2FAS").trim();
      const account = (otp.account || otp.label || "").trim();
      const fullName = account ? `${issuer}:${account}` : issuer;
      const nameBytes = new TextEncoder().encode(fullName.slice(0, 64));
      const secBytes = base32ToBytes(secret);
      if (!secBytes.length) continue;
      const algMap = { SHA1: 1, SHA256: 2, SHA512: 3 };
      const alg = algMap[(otp.algorithm || "SHA1").toUpperCase()] || 1;
      const digits = otp.digits || 6;
      const isHotp = (otp.tokenType || "TOTP").toUpperCase() === "HOTP";
      const typeAlg = (isHotp ? 0x10 : 0x20) | alg;
      const payload = new Uint8Array([
        0x71, nameBytes.length, ...nameBytes,
        0x73, secBytes.length + 2, typeAlg, digits, ...secBytes
      ]);
      const res = await ccid.apdu(0x00, 0x01, 0x00, 0x00, payload);
      if (res.sw === 0x9000) ok++;
    }
    toast(`Importadas ${ok} contas 2FA para o OakFido2!`);
    await calcAllOath();
  } catch (e) {
    toast(e.message || String(e), true);
  } finally {
    ev.target.value = "";
  }
});

// COFRE AES-256-GCM
let vaultEntries = [];

function renderVault(filter = "") {
  const q = filter.trim().toLowerCase();
  const list = $("vault-list");
  list.innerHTML = "";
  const matched = q
    ? vaultEntries.filter(e =>
        (e.t || "").toLowerCase().includes(q) ||
        (e.u || "").toLowerCase().includes(q) ||
        (e.l || "").toLowerCase().includes(q))
    : vaultEntries.slice(0, 50);

  $("vault-count").textContent = q
    ? `${matched.length} resultado(s) de ${vaultEntries.length} senhas`
    : `Mostrando ${matched.length} de ${vaultEntries.length} senhas (digite para filtrar)`;

  for (const item of matched.slice(0, 80)) {
    const row = document.createElement("div");
    row.className = "oath-item";
    row.innerHTML = `
      <div class="brand-left" style="padding-right:12px">
        ${renderBrandAvatar(item.t || item.l)}
        <div style="min-width:0">
          <div><strong>${escapeHtml(item.t || item.l || "Sem título")}</strong></div>
          <div class="muted mono" style="font-size:12px">${escapeHtml(item.u || "")}</div>
        </div>
      </div>
      <div class="actions">
        <button class="btn btn-ghost" data-copy="u">Copiar Usuário</button>
        <button class="btn btn-primary" data-copy="p">${UI_ICONS.copy} Copiar Senha</button>
      </div>
    `;
    row.querySelector('[data-copy="u"]').addEventListener("click", () => {
      navigator.clipboard?.writeText(item.u || "");
      toast("Usuário copiado!");
    });
    row.querySelector('[data-copy="p"]').addEventListener("click", () => {
      navigator.clipboard?.writeText(item.p || "");
      toast("Senha copiada!");
    });
    list.appendChild(row);
  }
}

$("btn-vault-unlock").addEventListener("click", async () => {
  try {
    const pass = $("vault-pass").value;
    if (!pass) throw new Error("Digite a senha mestra.");
    let resp = await fetch("./VAULT.ENC");
    if (!resp.ok) resp = await fetch("./vault.enc");
    if (!resp.ok) throw new Error("VAULT.ENC não encontrado na unidade.");
    const pkg = await resp.json();

    const b64ToBytes = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const salt = b64ToBytes(pkg.salt);
    const iv = b64ToBytes(pkg.iv);
    const ct = b64ToBytes(pkg.ct);

    const keyMat = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]
    );
    const aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: pkg.iter || 310000, hash: "SHA-256" },
      keyMat, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    const gzBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ct);
    const ds = new DecompressionStream("gzip");
    const decompressed = await new Response(new Blob([gzBuf]).stream().pipeThrough(ds)).text();
    vaultEntries = JSON.parse(decompressed);

    $("vault-pass").value = "";
    $("vault-locked").classList.add("hidden");
    $("vault-unlocked").classList.remove("hidden");
    $("btn-vault-lock").classList.remove("hidden");
    renderVault();
    toast(`Cofre destravado (${vaultEntries.length} senhas)!`);
  } catch (e) {
    toast("Senha incorreta ou cofre inválido.", true);
  }
});

$("vault-search").addEventListener("input", (e) => renderVault(e.target.value));
$("btn-vault-lock").addEventListener("click", () => {
  vaultEntries = [];
  $("vault-list").innerHTML = "";
  $("vault-search").value = "";
  $("vault-unlocked").classList.add("hidden");
  $("btn-vault-lock").classList.add("hidden");
  $("vault-locked").classList.remove("hidden");
  toast("Cofre travado.");
});
$("btn-slots-refresh").addEventListener("click", () => refreshSlots().catch(e => toast(e.message, true)));
$("btn-slots-swap").addEventListener("click", async () => {
  try {
    await ccid.selectAid(OTP_AID);
    const r = await ccid.apdu(0x00, 0x01, 0x06, 0x00);
    if (r.sw !== 0x9000) throw new Error("Falha ao trocar slots.");
    toast("Slots 1 e 2 trocados!");
    await refreshSlots();
  } catch (e) { toast(e.message, true); }
});
$("btn-slot-gen").addEventListener("click", () => {
  $("slot-secret").value = bytesToHex(crypto.getRandomValues(new Uint8Array(20)));
  $("slot-secret").dispatchEvent(new Event("input"));
});
const updateSlotHint = () => {
  const mode = $("slot-mode").value;
  const val = $("slot-secret").value;
  if (mode === "static") {
    const blen = new TextEncoder().encode(val).length;
    $("slot-secret-hint").textContent = blen > 16
      ? `Atenção: ${blen} bytes (será cortado em 16 bytes no Slot Estático).`
      : `${blen}/16 bytes`;
  } else {
    $("slot-secret-hint").textContent = val ? `${val.replace(/\s+/g, "").length}/40 dígitos hex` : "";
  }
};
$("slot-secret").addEventListener("input", updateSlotHint);
$("slot-mode").addEventListener("change", updateSlotHint);
$("btn-slot-program").addEventListener("click", () => programSlot().catch(e => toast(e.message, true)));

// Perfis rápidos de LED
document.querySelectorAll(".chip[data-preset]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".chip[data-preset]").forEach(b => b.setAttribute("aria-pressed", "false"));
    btn.setAttribute("aria-pressed", "true");
    const p = btn.dataset.preset;
    if (p === "oak") {
      $("cfg-led-btness").value = 8; $("cfg-led-dimm-type").value = "2"; $("cfg-led-dimm-speed").value = 1000;
      $("cfg-led-idle-color").value = "5"; $("cfg-led-read-color").value = "1"; $("cfg-led-accept-color").value = "2";
    } else if (p === "night") {
      $("cfg-led-btness").value = 2; $("cfg-led-dimm-type").value = "1"; $("cfg-led-dimm-speed").value = 3500;
      $("cfg-led-idle-color").value = "0"; $("cfg-led-read-color").value = "3"; $("cfg-led-accept-color").value = "2";
    } else if (p === "alert") {
      $("cfg-led-btness").value = 15; $("cfg-led-dimm-type").value = "2"; $("cfg-led-dimm-speed").value = 1200;
      $("cfg-led-idle-color").value = "6"; $("cfg-led-read-color").value = "1"; $("cfg-led-accept-color").value = "2";
    }
    toast("Perfil aplicado ao formulário. Clique em 'Salvar na Flash' para gravar.");
  });
});

// Backup / Restore JSON PHY
$("btn-export-phy").addEventListener("click", () => {
  const cfg = {
    product: $("cfg-product").value,
    vid: $("cfg-vid").value,
    pid: $("cfg-pid").value,
    upBtn: parseInt($("cfg-up-btn").value, 10) || 0,
    ledDriver: parseInt($("cfg-led-driver").value, 10) || 3,
    ledGpio: parseInt($("cfg-led-gpio").value, 10) || 16,
    ledBtness: parseInt($("cfg-led-btness").value, 10) || 15,
    dimmType: parseInt($("cfg-led-dimm-type").value, 10) || 2,
    dimmSpeed: parseInt($("cfg-led-dimm-speed").value, 10) || 1000,
    idleColor: parseInt($("cfg-led-idle-color").value, 10) || 5,
    readColor: parseInt($("cfg-led-read-color").value, 10) || 1,
    acceptColor: parseInt($("cfg-led-accept-color").value, 10) || 2,
    optDimm: $("cfg-opt-dimm").checked,
    optSteady: $("cfg-opt-steady").checked,
    optNopwr: $("cfg-opt-nopwr").checked,
    itfCcid: $("cfg-itf-ccid").checked,
    itfWcid: $("cfg-itf-wcid").checked,
    itfHid: $("cfg-itf-hid").checked,
    itfKb: $("cfg-itf-kb").checked
  };
  const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "oakfido2-config.json";
  a.click();
  toast("Backup JSON exportado!");
});

$("btn-import-phy").addEventListener("click", () => $("phy-import-file").click());
$("phy-import-file").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const c = JSON.parse(await file.text());
    const clamp = (v, min, max, def) => Math.max(min, Math.min(max, Number.isFinite(+v) ? +v : def));
    if (typeof c.product === "string") $("cfg-product").value = c.product.slice(0, 31);
    if (/^[0-9a-fA-F]{4}$/.test(c.vid || "")) $("cfg-vid").value = c.vid.toUpperCase();
    if (/^[0-9a-fA-F]{4}$/.test(c.pid || "")) $("cfg-pid").value = c.pid.toUpperCase();
    $("cfg-up-btn").value = clamp(c.upBtn, 0, 60, 0);
    const validDrivers = [1, 2, 3, 255];
    $("cfg-led-driver").value = String(validDrivers.includes(+c.ledDriver) ? +c.ledDriver : 3);
    $("cfg-led-gpio").value = clamp(c.ledGpio, 0, 29, 16);
    $("cfg-led-btness").value = clamp(c.ledBtness, 0, 15, 15);
    $("cfg-led-dimm-type").value = String(clamp(c.dimmType, 0, 4, 2));
    $("cfg-led-dimm-speed").value = clamp(c.dimmSpeed, 200, 4000, 1000);
    $("cfg-led-idle-color").value = String(clamp(c.idleColor, 0, 7, 5));
    $("cfg-led-read-color").value = String(clamp(c.readColor, 0, 7, 1));
    $("cfg-led-accept-color").value = String(clamp(c.acceptColor, 0, 7, 2));
    $("cfg-opt-dimm").checked = !!c.optDimm;
    $("cfg-opt-steady").checked = !!c.optSteady;
    $("cfg-opt-nopwr").checked = !!c.optNopwr;
    $("cfg-itf-ccid").checked = c.itfCcid !== false;
    $("cfg-itf-wcid").checked = c.itfWcid !== false;
    $("cfg-itf-hid").checked = c.itfHid !== false;
    $("cfg-itf-kb").checked = c.itfKb !== false;
    toast("JSON carregado no formulário! Confira e clique em 'Salvar na Flash'.");
  } catch (_) {
    toast("Arquivo JSON inválido.", true);
  } finally {
    e.target.value = "";
  }
});

// Parser otpauth://
$("oath-uri").addEventListener("input", () => {
  const raw = $("oath-uri").value.trim();
  if (!raw.toLowerCase().startsWith("otpauth://")) return;
  try {
    const u = new URL(raw);
    const label = decodeURIComponent(u.pathname.replace(/^\/+/, ""));
    const secret = (u.searchParams.get("secret") || "").trim();
    const issuer = (u.searchParams.get("issuer") || "").trim();
    const alg = (u.searchParams.get("algorithm") || "SHA1").toUpperCase();
    const digits = parseInt(u.searchParams.get("digits") || "6", 10);
    const period = parseInt(u.searchParams.get("period") || "30", 10);

    let finalName = label;
    if (issuer && !label.includes(":")) finalName = `${issuer}:${label}`;
    // Truncar em 64 bytes UTF-8
    while (new TextEncoder().encode(finalName).length > 64) finalName = finalName.slice(0, -1);

    $("oath-name").value = finalName;
    $("oath-secret").value = secret;
    $("oath-alg").value = alg === "SHA256" ? "2" : (alg === "SHA512" ? "3" : "1");
    $("oath-digits").value = digits === 8 ? "8" : "6";
    if (period !== 30) {
      toast(`Aviso: período ${period}s detectado (o painel usa janela de 30s).`, true);
    } else {
      toast("Link otpauth:// importado para os campos!");
    }
  } catch (_) {}
});

// Gerador de senhas fortes (rejection sampling sem viés)
$("btn-gen-pass").addEventListener("click", async () => {
  const len = Math.max(8, Math.min(64, parseInt($("gen-len").value, 10) || 20));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-+=";
  const maxValid = Math.floor(256 / chars.length) * chars.length;
  let out = "";
  const buf = new Uint8Array(1);
  while (out.length < len) {
    crypto.getRandomValues(buf);
    if (buf[0] < maxValid) out += chars[buf[0] % chars.length];
  }
  await navigator.clipboard?.writeText(out);
  const strength = len >= 16 ? "Muito Forte" : (len >= 12 ? "Forte" : "Média");
  $("gen-out").textContent = `${out}  [${strength} • ${len} chars — copiada!]`;
  $("gen-out").classList.remove("hidden");
  toast(`Senha gerada (${strength}) e copiada!`);
});

$("btn-reset-oath").addEventListener("click", async () => {
  const ok = await showConfirm("Resetar OATH (2FA)", "Apagar TODAS as contas 2FA OATH da placa? Esta ação não tem volta.", "Apagar Contas 2FA", true);
  if (!ok) return;
  try {
    await ccid.selectAid(OATH_AID);
    const r = await ccid.apdu(0x00, 0x04, 0xDE, 0xAD);
    if (r.sw !== 0x9000) throw new Error(`Falha no reset OATH (SW=${r.sw.toString(16)})`);
    toast("Contas OATH apagadas.");
    await calcAllOath();
  } catch (e) { toast(e.message, true); }
});

$("btn-reset-fido").addEventListener("click", async () => {
  const ok = await showConfirm("Factory Reset FIDO2", "ATENÇÃO: Isso apagará TODAS as Passkeys e o PIN FIDO2 da placa.", "Apagar Tudo (FIDO2)", true);
  if (!ok) return;
  try {
    await ccid.selectAid(MAN_AID);
    const r = await ccid.apdu(0x00, 0x1E, 0x00, 0x00);
    if (r.sw !== 0x9000) throw new Error(`Falha no reset FIDO2 (SW=${r.sw.toString(16)})`);
    toast("Factory Reset FIDO2 concluído!");
  } catch (e) { toast(e.message, true); }
});

// Auto-encerra o servidor local ao fechar a aba (tolerante a F5)
window.addEventListener("pagehide", () => {
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    navigator.sendBeacon?.("/__shutdown");
  }
});
