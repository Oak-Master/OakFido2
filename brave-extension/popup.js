import { OakWebCCID } from "./webccid.js";
import { renderBrandAvatar, UI_ICONS } from "./icons.js";

const OATH_AID = [0xA0, 0x00, 0x00, 0x05, 0x27, 0x21, 0x01];
const ccid = new OakWebCCID();
const $ = (id) => document.getElementById(id);

let activeTabId = null;
let siteHost = "";
let allAccounts = [];
let vaultEntries = [];
let lastStep = -1;
let timerId = null;
let hwConnected = false;

function showMsg(text, isErr = false) {
  const el = $("msg");
  el.textContent = text;
  el.classList.toggle("err", isErr);
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 3500);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function getMainToken(host) {
  if (!host) return "";
  const parts = host.replace(/^www\./, "").split(".");
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

function isMatchText(text, host) {
  const tok = getMainToken(host);
  if (!tok || tok.length < 2) return false;
  return (text || "").toLowerCase().includes(tok.toLowerCase());
}

// Alternar abas
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    $(`panel-${btn.dataset.tab}`).classList.add("active");
  });
});

// Preencher OTP na página
async function fillCodeOnPage(code) {
  await navigator.clipboard?.writeText(code);
  if (!activeTabId) {
    showMsg(`Código ${code} copiado!`);
    return;
  }
  const autoEnter = !!$("opt-auto-enter")?.checked;
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      args: [code, autoEnter],
      func: (otpCode, doEnter) => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
          if (setter) setter.call(el, val);
          else el.value = val;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        const selectors = [
          'input[autocomplete="one-time-code"]',
          'input[name*="otp" i]', 'input[id*="otp" i]',
          'input[name*="totp" i]', 'input[id*="totp" i]',
          'input[name*="token" i]', 'input[name*="code" i]', 'input[id*="code" i]',
          'input[type="tel"]', 'input[type="number"]'
        ];
        let target = document.activeElement?.tagName === "INPUT" ? document.activeElement : null;
        if (!target) {
          for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el && el.offsetParent !== null && !el.disabled && !el.readOnly) {
              target = el;
              break;
            }
          }
        }
        if (!target) return false;
        setVal(target, otpCode);
        target.focus();
        if (doEnter) {
          setTimeout(() => {
            const ev = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true };
            const okDown = target.dispatchEvent(new KeyboardEvent("keydown", ev));
            target.dispatchEvent(new KeyboardEvent("keypress", ev));
            target.dispatchEvent(new KeyboardEvent("keyup", ev));
            if (okDown && target.form) {
              const btn = target.form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
              if (btn && btn.offsetParent !== null && !btn.disabled) btn.click();
              else if (typeof target.form.requestSubmit === "function") target.form.requestSubmit();
              else target.form.submit();
            }
          }, 80);
        }
        return true;
      }
    });
    showMsg(result ? `Código ${code} preenchido${autoEnter ? " (+ Enter)" : ""}!` : `Código ${code} copiado!`);
  } catch (_) {
    showMsg(`Código ${code} copiado!`);
  }
}

// Preencher Usuário + Senha na página
async function fillLoginOnPage(user, pass) {
  await navigator.clipboard?.writeText(pass || "");
  if (!activeTabId) {
    showMsg("Senha copiada!");
    return;
  }
  const autoEnter = !!$("opt-auto-enter")?.checked;
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      args: [user || "", pass || "", autoEnter],
      func: (u, p, doEnter) => {
        const setVal = (el, val) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
          if (setter) setter.call(el, val);
          else el.value = val;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        const visible = (el) => el && el.offsetParent !== null && !el.disabled && !el.readOnly;
        const passEl = Array.from(document.querySelectorAll('input[type="password"]')).find(visible);
        const userSels = [
          'input[autocomplete="username"]', 'input[type="email"]',
          'input[name*="user" i]', 'input[name*="email" i]', 'input[name*="login" i]',
          'input[type="text"]'
        ];
        let userEl = null;
        for (const s of userSels) {
          const found = Array.from(document.querySelectorAll(s)).find(visible);
          if (found) { userEl = found; break; }
        }
        let filled = false;
        if (userEl && u) { setVal(userEl, u); filled = true; }
        if (passEl && p) { setVal(passEl, p); filled = true; }
        const submitTarget = passEl || userEl;
        if (filled && doEnter && submitTarget) {
          submitTarget.focus();
          setTimeout(() => {
            const ev = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true };
            const okDown = submitTarget.dispatchEvent(new KeyboardEvent("keydown", ev));
            submitTarget.dispatchEvent(new KeyboardEvent("keypress", ev));
            submitTarget.dispatchEvent(new KeyboardEvent("keyup", ev));
            if (okDown && submitTarget.form) {
              const btn = submitTarget.form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
              if (btn && btn.offsetParent !== null && !btn.disabled) btn.click();
              else if (typeof submitTarget.form.requestSubmit === "function") submitTarget.form.requestSubmit();
              else submitTarget.form.submit();
            }
          }, 80);
        }
        return filled;
      }
    });
    showMsg(result ? `Login preenchido${autoEnter ? " (+ Enter)" : ""}!` : "Nenhum campo visível — senha copiada!");
  } catch (_) {
    showMsg("Senha copiada!");
  }
}

function render2faList(filter = "") {
  const q = filter.trim().toLowerCase();
  const listEl = $("list");
  listEl.innerHTML = "";

  const sorted = [...allAccounts].sort((a, b) =>
    (isMatchText(b.name, siteHost) ? 1 : 0) - (isMatchText(a.name, siteHost) ? 1 : 0)
  );
  const filtered = q ? sorted.filter(a => a.name.toLowerCase().includes(q)) : sorted;
  if (!filtered.length) {
    listEl.innerHTML = '<div class="muted">Nenhuma conta encontrada.</div>';
    return;
  }

  for (const acc of filtered) {
    const matched = isMatchText(acc.name, siteHost);
    const colonIdx = acc.name.indexOf(":");
    const titleText = colonIdx > 0 ? acc.name.slice(0, colonIdx).trim() : acc.name;
    const accountText = colonIdx > 0 ? acc.name.slice(colonIdx + 1).trim() : "";
    const row = document.createElement("div");
    row.className = `item${matched ? " match" : ""}`;
    row.innerHTML = `
      <div class="item-info">
        ${renderBrandAvatar(acc.name)}
        <div style="min-width:0">
          <div class="item-name" title="${escapeHtml(acc.name)}">${escapeHtml(titleText)}</div>
          ${accountText ? `<div class="item-sub" title="${escapeHtml(acc.name)}">${escapeHtml(accountText)}</div>` : ""}
          ${matched ? '<div class="item-tag">Sugerido para este site</div>' : ""}
        </div>
      </div>
      <div class="item-actions">
        <span class="code">${acc.code}</span>
        <button class="btn ghost sm" data-act="copy" title="Copiar">${UI_ICONS.copy}</button>
        <button class="btn primary sm" data-act="fill">Usar</button>
      </div>
    `;
    row.querySelector('[data-act="copy"]').addEventListener("click", async () => {
      await navigator.clipboard?.writeText(acc.code);
      showMsg(`Código ${acc.code} copiado!`);
    });
    row.querySelector('[data-act="fill"]').addEventListener("click", () => fillCodeOnPage(acc.code));
    listEl.appendChild(row);
  }
}

async function fetchCodes() {
  await ccid.selectAid(OATH_AID);
  const step = Math.floor(Date.now() / 1000 / 30);
  lastStep = step;
  const chal = new Uint8Array(8);
  const dv = new DataView(chal.buffer);
  dv.setUint32(0, Math.floor(step / 0x100000000), false);
  dv.setUint32(4, step >>> 0, false);

  const res = await ccid.apdu(0x00, 0xA4, 0x00, 0x01, new Uint8Array([0x74, 8, ...chal]));
  if (res.sw !== 0x9000) throw new Error(`Erro OATH (SW=${res.sw.toString(16)})`);

  allAccounts = [];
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
      allAccounts.push({ name, code });
    }
  }
  render2faList($("search").value);
}

function startTotpTimer() {
  if (timerId) clearInterval(timerId);
  const tick = () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const rem = 30 - (nowSec % 30);
    const step = Math.floor(nowSec / 30);
    $("timer-text").textContent = `Expira em ${rem}s`;
    $("timer-bar").style.width = `${(rem / 30) * 100}%`;
    if (hwConnected && lastStep !== -1 && step !== lastStep) {
      fetchCodes().catch(() => {});
    }
  };
  tick();
  timerId = setInterval(tick, 500);
}

function renderVaultList(filter = "") {
  const q = filter.trim().toLowerCase();
  const listEl = $("vault-list");
  listEl.innerHTML = "";

  const score = (e) => (isMatchText(e.t, siteHost) || isMatchText(e.l, siteHost) ? 1 : 0);
  const sorted = [...vaultEntries].sort((a, b) => score(b) - score(a));
  const filtered = q
    ? sorted.filter(e =>
        (e.t || "").toLowerCase().includes(q) ||
        (e.u || "").toLowerCase().includes(q) ||
        (e.l || "").toLowerCase().includes(q))
    : sorted.slice(0, 40);

  if (!filtered.length) {
    listEl.innerHTML = '<div class="muted">Nenhuma senha encontrada.</div>';
    return;
  }

  for (const item of filtered.slice(0, 50)) {
    const matched = score(item) === 1;
    const row = document.createElement("div");
    row.className = `item${matched ? " match" : ""}`;
    row.innerHTML = `
      <div class="item-info">
        ${renderBrandAvatar(item.t || item.l)}
        <div style="min-width:0">
          <div class="item-name" title="${escapeHtml(item.t || item.l)}">${escapeHtml(item.t || item.l || "Sem título")}</div>
          <div class="item-sub">${escapeHtml(item.u || "")}</div>
          ${matched ? '<div class="item-tag">Sugerido para este site</div>' : ""}
        </div>
      </div>
      <div class="item-actions">
        <button class="btn ghost sm" data-act="copy" title="Copiar senha">${UI_ICONS.copy}</button>
        <button class="btn ghost sm" data-act="del" title="Excluir senha">🗑️</button>
        <button class="btn primary sm" data-act="fill">Login</button>
      </div>
    `;
    row.querySelector('[data-act="copy"]').addEventListener("click", async () => {
      await navigator.clipboard?.writeText(item.p || "");
      showMsg("Senha copiada!");
    });
    const delBtn = row.querySelector('[data-act="del"]');
    delBtn.addEventListener("click", async () => {
      if (delBtn.dataset.confirm !== "1") {
        delBtn.dataset.confirm = "1";
        delBtn.textContent = "Excluir?";
        delBtn.style.color = "#fca5a5";
        setTimeout(() => {
          if (delBtn.isConnected) {
            delBtn.dataset.confirm = "";
            delBtn.textContent = "🗑️";
            delBtn.style.color = "";
          }
        }, 3000);
        return;
      }
      try {
        const sess = await chrome.storage.session.get(["oakVaultPass"]);
        const master = vaultMasterPass || sess.oakVaultPass;
        if (!master) throw new Error("Destrave o cofre novamente para excluir.");
        if (!hwConnected) throw new Error("Conecte o OakFido2 via USB para salvar na placa.");
        const updated = vaultEntries.filter(e => e !== item);
        showMsg("Removendo e salvando na Flash do OakFido2...");
        const pkgJson = await encryptVaultPackage(updated, master);
        await writeVaultToDevice(pkgJson);
        vaultEntries = updated;
        await chrome.storage.session.set({ oakVault: vaultEntries, oakVaultPass: master, oakVaultExp: Date.now() + 10 * 60 * 1000 });
        renderVaultList($("vault-search").value);
        showMsg(`Senha de "${item.t || item.l}" excluída!`);
      } catch (err) {
        showMsg(err.message || String(err), true);
      }
    });
    row.querySelector('[data-act="fill"]').addEventListener("click", () => fillLoginOnPage(item.u, item.p));
    listEl.appendChild(row);
  }
}

async function openWithDevice(device) {
  await ccid.openDevice(device);
  hwConnected = true;
  $("status-dot").className = "dot on";
  $("status-dot").title = "Conectado";
  $("auth-box").classList.add("hidden");
  $("main-box").classList.remove("hidden");
  await fetchCodes();
  startTotpTimer();
  tryAutoUnlockVault().catch(() => {});
}

async function init() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) activeTabId = tab.id;
    if (tab?.url && tab.url.startsWith("http")) {
      siteHost = new URL(tab.url).hostname;
      $("site-host").textContent = siteHost;
    } else {
      $("site-host").textContent = "Aba local";
    }
  } catch (_) {
    $("site-host").textContent = "Navegador";
  }

  // Restaurar cofre da sessão se já destravado e não expirado
  try {
    const sess = await chrome.storage.session.get(["oakVault", "oakVaultExp"]);
    if (Array.isArray(sess.oakVault) && sess.oakVault.length && sess.oakVaultExp && Date.now() < sess.oakVaultExp) {
      vaultEntries = sess.oakVault;
      $("vault-locked").classList.add("hidden");
      $("vault-unlocked").classList.remove("hidden");
      renderVaultList();
    } else {
      await chrome.storage.session.remove(["oakVault", "oakVaultExp"]);
    }
  } catch (_) {}

  // Verificar se VAULT.ENC existe empacotado; se não, mostra seletor de arquivo
  try {
    const check = await fetch(chrome.runtime.getURL("VAULT.ENC"), { method: "HEAD" });
    if (!check.ok) $("btn-vault-pick").classList.remove("hidden");
  } catch (_) {
    $("btn-vault-pick").classList.remove("hidden");
  }

  try {
    const devices = await navigator.usb.getDevices();
    const oak = devices.find(d => d.vendorId === 0x1D50 && d.productId === 0x619B) || devices[0];
    if (oak) {
      await openWithDevice(oak);
      return;
    }
  } catch (_) {}

  $("auth-box").classList.remove("hidden");
}

const isPairTab = new URLSearchParams(location.search).get("pair") === "1";

$("btn-pair").addEventListener("click", async () => {
  if (!isPairTab) {
    chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?pair=1") });
    return;
  }
  try {
    const dev = await navigator.usb.requestDevice({
      filters: [{ vendorId: 0x1D50, productId: 0x619B }, { vendorId: 0x2E8A }]
    });
    await openWithDevice(dev);
    showMsg("OakFido2 autorizado! Pode fechar esta aba e usar pelo ícone.");
  } catch (e) {
    showMsg(e.message || String(e), true);
  }
});

$("btn-refresh").addEventListener("click", () => fetchCodes().catch(e => showMsg(e.message, true)));
$("search").addEventListener("input", (e) => render2faList(e.target.value));

let pickedVaultText = null;
$("btn-vault-pick").addEventListener("click", () => $("vault-file").click());
$("vault-file").addEventListener("change", async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  pickedVaultText = await f.text();
  $("btn-vault-pick").textContent = `Selecionado: ${f.name}`;
});

const MAN_AID = [0xA0, 0x00, 0x00, 0x05, 0x27, 0x47, 0x11, 0x17];
const INS_WRITE_VAULT = 0x2C;
const INS_READ_VAULT = 0x2D;
const INS_WRITE_VAULT_KEY = 0x2E;
const INS_READ_VAULT_KEY = 0x2F;

async function readVaultKeyFromDevice() {
  if (!hwConnected) return null;
  await ccid.selectAid(MAN_AID);
  const res = await ccid.apdu(0x00, INS_READ_VAULT_KEY, 0x00, 0x00);
  if (res.sw !== 0x9000 || !res.data || res.data.length === 0) return null;
  return new TextDecoder().decode(res.data);
}

async function writeVaultKeyToDevice(pass) {
  if (!hwConnected) return false;
  const bytes = new TextEncoder().encode(pass || "");
  if (bytes.length > 240) return false;
  await ccid.selectAid(MAN_AID);
  const r = await ccid.apdu(0x00, INS_WRITE_VAULT_KEY, 0x00, 0x00, bytes);
  return r.sw === 0x9000;
}

async function readVaultFromDevice() {
  if (!hwConnected) return null;
  await ccid.selectAid(MAN_AID);
  const chunks = [];
  let offset = 0;
  while (offset < 16384) {
    const p1 = (offset >> 8) & 0xFF;
    const p2 = offset & 0xFF;
    const res = await ccid.apdu(0x00, INS_READ_VAULT, p1, p2);
    if (res.sw !== 0x9000) return null;
    if (!res.data || res.data.length === 0) break;
    chunks.push(res.data);
    offset += res.data.length;
    if (res.data.length < 240) break;
  }
  if (offset === 0) return null;
  const full = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunks) { full.set(c, pos); pos += c.length; }
  return new TextDecoder().decode(full);
}

async function writeVaultToDevice(jsonStr) {
  if (!hwConnected) throw new Error("Conecte o OakFido2 via USB para salvar na placa.");
  const bytes = new TextEncoder().encode(jsonStr);
  if (bytes.length > 16384) throw new Error(`Cofre excede o limite de 16 KB da placa (${bytes.length} bytes).`);
  await ccid.selectAid(MAN_AID);
  const CHUNK = 240;
  if (bytes.length === 0) {
    const r = await ccid.apdu(0x00, INS_WRITE_VAULT, 0x03, 0x00, new Uint8Array(0));
    if (r.sw !== 0x9000) throw new Error(`Erro ao gravar cofre (SW=${r.sw.toString(16)})`);
    return;
  }
  for (let off = 0; off < bytes.length; off += CHUNK) {
    const end = Math.min(off + CHUNK, bytes.length);
    const slice = bytes.slice(off, end);
    const isFirst = off === 0;
    const isLast = end >= bytes.length;
    const mode = isFirst && isLast ? 0x03 : isFirst ? 0x00 : isLast ? 0x02 : 0x01;
    const r = await ccid.apdu(0x00, INS_WRITE_VAULT, mode, 0x00, slice);
    if (r.sw !== 0x9000) throw new Error(`Erro ao gravar cofre na Flash (SW=${r.sw.toString(16)})`);
  }
}

async function encryptVaultPackage(entries, masterPass) {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(entries));
  const cs = new CompressionStream("gzip");
  const gzBuf = await new Response(new Blob([jsonBytes]).stream().pipeThrough(cs)).arrayBuffer();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(masterPass), "PBKDF2", false, ["deriveKey"]);
  const aesKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" },
    keyMat, { name: "AES-GCM", length: 256 }, false, ["encrypt"]
  );
  const ctBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, gzBuf);
  const toB64 = (arr) => {
    let bin = "";
    const u8 = new Uint8Array(arr);
    for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
    return btoa(bin);
  };
  return JSON.stringify({
    v: 1,
    iter: 310000,
    salt: toB64(salt),
    iv: toB64(iv),
    ct: toB64(ctBuf)
  });
}

let vaultMasterPass = "";

async function unlockVaultWithPassword(pass, silent = false) {
  if (!pass) throw new Error("Digite a senha mestra.");
  let pkg = null;
  let sourceLabel = "VAULT.ENC";
  if (pickedVaultText) {
    pkg = JSON.parse(pickedVaultText);
  } else {
    if (hwConnected) {
      try {
        const hwJson = await readVaultFromDevice();
        if (hwJson) {
          pkg = JSON.parse(hwJson);
          sourceLabel = "Flash do OakFido2";
        }
      } catch (_) {}
    }
    if (!pkg) {
      const resp = await fetch(chrome.runtime.getURL("VAULT.ENC"));
      if (!resp.ok) {
        $("btn-vault-pick").classList.remove("hidden");
        throw new Error("Nenhum cofre na placa e VAULT.ENC ausente.");
      }
      pkg = await resp.json();
    }
  }

  const b64ToBytes = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const keyMat = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]
  );
  const aesKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: b64ToBytes(pkg.salt), iterations: pkg.iter || 310000, hash: "SHA-256" },
    keyMat, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
  );
  const gzBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(pkg.iv) }, aesKey, b64ToBytes(pkg.ct));
  const ds = new DecompressionStream("gzip");
  const txt = await new Response(new Blob([gzBuf]).stream().pipeThrough(ds)).text();
  vaultEntries = JSON.parse(txt);
  vaultMasterPass = pass;

  let keySaved = false;
  if (hwConnected && !silent) {
    try { keySaved = await writeVaultKeyToDevice(pass); } catch (_) {}
  }

  await chrome.storage.session.set({ oakVault: vaultEntries, oakVaultPass: pass, oakVaultExp: Date.now() + 10 * 60 * 1000 });
  $("vault-pass").value = "";
  $("vault-locked").classList.add("hidden");
  $("vault-unlocked").classList.remove("hidden");
  renderVaultList();
  if (!silent) {
    showMsg(`Cofre destravado (${vaultEntries.length} senhas — ${sourceLabel}${keySaved ? " • auto-unlock salvo na placa!" : ""})`);
  }
}

async function tryAutoUnlockVault() {
  if (!hwConnected) return;
  if (vaultEntries.length > 0) {
    const sess = await chrome.storage.session.get(["oakVaultPass"]);
    const pass = vaultMasterPass || sess.oakVaultPass;
    if (pass) {
      const existing = await readVaultKeyFromDevice();
      if (!existing) await writeVaultKeyToDevice(pass);
    }
    return;
  }
  const hwKey = await readVaultKeyFromDevice();
  if (hwKey) {
    await unlockVaultWithPassword(hwKey, true);
  }
}

$("btn-vault-unlock").addEventListener("click", async () => {
  try {
    await unlockVaultWithPassword($("vault-pass").value, false);
  } catch (err) {
    showMsg(err?.message?.includes("VAULT") || err?.message?.includes("cofre") ? err.message : "Senha incorreta ou cofre inválido.", true);
  }
});

$("vault-search").addEventListener("input", (e) => renderVaultList(e.target.value));
$("btn-vault-add").addEventListener("click", () => {
  $("vault-add-box").classList.toggle("hidden");
  if (!$("vault-add-box").classList.contains("hidden")) {
    $("new-vault-title").value = siteHost || "";
    $("new-vault-user").value = "";
    $("new-vault-pass").value = "";
    $("new-vault-user").focus();
  }
});
$("btn-vault-cancel").addEventListener("click", () => $("vault-add-box").classList.add("hidden"));
$("btn-gen-pass").addEventListener("click", () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-+";
  const rnd = crypto.getRandomValues(new Uint8Array(16));
  $("new-vault-pass").value = Array.from(rnd, b => chars[b % chars.length]).join("");
});
$("btn-vault-save").addEventListener("click", async () => {
  try {
    const title = $("new-vault-title").value.trim();
    const user = $("new-vault-user").value.trim();
    const pass = $("new-vault-pass").value;
    if (!title || !pass) throw new Error("Preencha o site/título e a senha.");
    const sess = await chrome.storage.session.get(["oakVaultPass"]);
    const master = vaultMasterPass || sess.oakVaultPass;
    if (!master) throw new Error("Destrave o cofre novamente para criptografar.");
    if (!hwConnected) throw new Error("Conecte o OakFido2 via USB (aba 2FA) para gravar na placa.");

    const updated = [{ t: title, l: siteHost || title, u: user, p: pass }, ...vaultEntries];
    showMsg("Criptografando e gravando na Flash do OakFido2...");
    const pkgJson = await encryptVaultPackage(updated, master);
    await writeVaultToDevice(pkgJson);
    vaultEntries = updated;
    await chrome.storage.session.set({ oakVault: vaultEntries, oakVaultPass: master, oakVaultExp: Date.now() + 10 * 60 * 1000 });
    $("vault-add-box").classList.add("hidden");
    renderVaultList($("vault-search").value);
    showMsg(`Senha de "${title}" salva na Flash do OakFido2!`);
  } catch (err) {
    showMsg(err.message || String(err), true);
  }
});

$("btn-vault-lock").addEventListener("click", async () => {
  vaultEntries = [];
  vaultMasterPass = "";
  pickedVaultText = null;
  await chrome.storage.session.remove(["oakVault", "oakVaultPass", "oakVaultExp"]);
  $("vault-list").innerHTML = "";
  $("vault-search").value = "";
  $("vault-add-box").classList.add("hidden");
  $("vault-unlocked").classList.add("hidden");
  $("vault-locked").classList.remove("hidden");
  showMsg("Cofre travado.");
});

const autoEnterEl = $("opt-auto-enter");
if (autoEnterEl) {
  chrome.storage?.local?.get(["oakAutoEnter"], (res) => {
    if (res && typeof res.oakAutoEnter === "boolean") autoEnterEl.checked = res.oakAutoEnter;
  });
  autoEnterEl.addEventListener("change", () => {
    chrome.storage?.local?.set({ oakAutoEnter: autoEnterEl.checked });
  });
}

init();
setTimeout(() => $("search")?.focus(), 60);
