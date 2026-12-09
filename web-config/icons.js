// Ícones SVG reais das marcas (100% offline, sem dependências externas) + ícones de UI

export const UI_ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  usb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="7" r="1"/><circle cx="4" cy="20" r="1"/><path d="M4.7 19.3 19 5M21 3l-3 1 2 2Z"/><path d="M9.26 7.68 5 12l2 5M10 14l5 2 3.5-3.5"/></svg>'
};

const BRANDS = [
  {
    keys: ["google", "gmail", "youtube"],
    bg: "#1e293b", fg: "#4285F4",
    path: "M12 10.2v3.9h5.5c-.24 1.4-1.66 4.1-5.5 4.1-3.31 0-6-2.74-6-6.1s2.69-6.1 6-6.1c1.88 0 3.14.8 3.86 1.49l2.63-2.54C16.8 3.38 14.62 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.54 0 9.22-3.9 9.22-9.38 0-.63-.07-1.11-.15-1.62H12z"
  },
  {
    keys: ["github"],
    bg: "#161b22", fg: "#f0f6fc",
    path: "M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.09.68-.22.68-.49 0-.24-.01-1.04-.01-1.89-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.81 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.26C22 6.58 17.52 2 12 2z"
  },
  {
    keys: ["cloudflare"],
    bg: "#26170c", fg: "#F38020",
    path: "M16.5 17.5H7.2a3.7 3.7 0 0 1-.4-7.38A5.2 5.2 0 0 1 16.9 9.2a3.6 3.6 0 0 1-.4 8.3z"
  },
  {
    keys: ["amazon", "aws"],
    bg: "#231a0d", fg: "#FF9900",
    path: "M4 15.5c4.5 3.2 11.2 3.4 15.8.4.4-.3.1-.8-.4-.6-4.2 1.8-9.8 1.7-14.9-.5-.5-.2-.9.3-.5.7zm16.6-1.2c-.6-.8-2-.5-2.7-.3-.2.1-.3.3-.1.4 1.1.1 1.7.3 1.9.6.2.3-.1 1.2-.5 1.8-.1.2.1.3.3.2 1-.8 1.5-2.1 1.1-2.7zM14.8 9.2c0 1.2.1 2.2-.6 3.1-.5.8-1.3 1.2-2.2 1.2-1.2 0-1.9-.9-1.9-2.2 0-2.6 2.3-3.1 4.7-3.1v1zm1.9 5.3c-.2.2-.5.2-.7 0-.9-.8-1.1-1.1-1.6-1.9-1.5 1.6-2.6 2-4.6 2-2.3 0-4.2-1.4-4.2-4.3 0-2.2 1.2-3.8 3-4.5 1.5-.7 3.7-.8 5.4-1v-.4c0-.7.1-1.5-.3-2.1-.4-.5-1.1-.7-1.7-.7-1.1 0-2.2.6-2.4 1.8-.1.3-.3.5-.6.5l-2.1-.2c-.3-.1-.5-.3-.4-.6C6.9 1.6 9.5.6 11.9.6c1.2 0 2.8.3 3.8 1.2 1.2 1.1 1.1 2.6 1.1 4.2v3.8c0 1.1.5 1.6.9 2.2.2.2.2.5 0 .7l-1 1.8z"
  },
  {
    keys: ["binance"],
    bg: "#26200b", fg: "#F0B90B",
    path: "M12 3.5l3.2 3.2-1.8 1.8L12 7.1l-1.4 1.4-1.8-1.8L12 3.5zm-5.3 5.3L8.5 10.6 6.7 12.4 4.9 10.6 6.7 8.8zm10.6 0l1.8 1.8-1.8 1.8-1.8-1.8 1.8-1.8zM12 9.4l2.6 2.6-2.6 2.6-2.6-2.6L12 9.4zm0 5.5l1.4-1.4 1.8 1.8L12 18.5l-3.2-3.2 1.8-1.8 1.4 1.4z"
  },
  {
    keys: ["twitch"],
    bg: "#1f1233", fg: "#9146FF",
    path: "M4.5 3L3 6.8V19h4.5v2.5h2.7l2.5-2.5h3.8L21 14.5V3H4.5zm14.5 10.5l-2.8 2.8h-4.3l-2.4 2.4v-2.4H5.5V5H19v8.5zM15.5 7.5h-2v4.5h2V7.5zm-4.5 0H9v4.5h2V7.5z"
  },
  {
    keys: ["firefox", "mozilla"],
    bg: "#2b140c", fg: "#FF7139",
    path: "M12 2.5a9.5 9.5 0 1 0 9.5 9.5A9.5 9.5 0 0 0 12 2.5zm0 15.8a6.3 6.3 0 1 1 6.3-6.3 6.3 6.3 0 0 1-6.3 6.3z"
  },
  {
    keys: ["nvidia"],
    bg: "#16240c", fg: "#76B900",
    path: "M4 12.2c2.3-3.5 5.6-5.2 9.8-5.2 2.5 0 4.8.8 6.7 2.2l-1.8 2c-1.4-1-3.1-1.6-4.9-1.6-2.8 0-5.1 1-6.8 2.9 1.6 1.7 3.9 2.6 6.8 2.6 1.4 0 2.8-.4 4-1l1.5 2.1c-1.7.9-3.6 1.4-5.5 1.4-4.2 0-7.5-1.8-9.8-5.4z"
  },
  {
    keys: ["openai", "chatgpt"],
    bg: "#0e2620", fg: "#10A37F",
    path: "M12 3a4.5 4.5 0 0 1 4.2 2.9 4.5 4.5 0 0 1 3 6.7 4.5 4.5 0 0 1-2.5 6.8 4.5 4.5 0 0 1-6.9 1.1A4.5 4.5 0 0 1 4.2 18a4.5 4.5 0 0 1-1.1-6.9A4.5 4.5 0 0 1 7.8 4.1 4.5 4.5 0 0 1 12 3z"
  },
  {
    keys: ["epic"],
    bg: "#1e2024", fg: "#ffffff",
    path: "M5 3h14v13.5L12 21l-7-4.5V3zm3.5 3.5v7h7v-2h-5v-1h4v-1.8h-4V8.5h5v-2h-7z"
  },
  {
    keys: ["truenas"],
    bg: "#0c2233", fg: "#0095D5",
    path: "M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3zm0 3.2L7.2 9l4.8 2.8L16.8 9 12 6.2z"
  },
  {
    keys: ["anydesk"],
    bg: "#2b0f0f", fg: "#EF443B",
    path: "M9.5 6.5L4 12l5.5 5.5 1.8-1.8L7.6 12l3.7-3.7-1.8-1.8zm5 0l-1.8 1.8L16.4 12l-3.7 3.7 1.8 1.8L20 12l-5.5-5.5z"
  },
  {
    keys: ["discord"],
    bg: "#181d38", fg: "#5865F2",
    path: "M19.5 6.4A15.4 15.4 0 0 0 15.6 5l-.5 1a14 14 0 0 0-6.2 0L8.4 5a15.4 15.4 0 0 0-3.9 1.4C2 10.2 1.4 13.9 1.7 17.5a15.6 15.6 0 0 0 4.8 2.4l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11 11 0 0 0 9.4 0l.4.3a10 10 0 0 1-1.6.8l1 1.6a15.6 15.6 0 0 0 4.8-2.4c.4-4.2-.6-7.8-2.8-11.1zM9.2 14.8c-.9 0-1.7-.9-1.7-1.9s.8-1.9 1.7-1.9 1.7.9 1.7 1.9-.7 1.9-1.7 1.9zm5.6 0c-.9 0-1.7-.9-1.7-1.9s.8-1.9 1.7-1.9 1.7.9 1.7 1.9-.7 1.9-1.7 1.9z"
  },
  {
    keys: ["microsoft", "outlook", "live", "xbox", "azure"],
    bg: "#112233", fg: "#00A4EF",
    path: "M3 3h8.5v8.5H3V3zm9.5 0H21v8.5h-8.5V3zM3 12.5h8.5V21H3v-8.5zm9.5 0H21V21h-8.5v-8.5z"
  },
  {
    keys: ["teamspeak"],
    bg: "#132236", fg: "#4B8BBE",
    path: "M12 4a8 8 0 0 0-8 8v4a2 2 0 0 0 2 2h2v-5H6v-1a6 6 0 0 1 12 0v1h-2v5h2a2 2 0 0 0 2-2v-4a8 8 0 0 0-8-8z"
  },
  {
    keys: ["steam"],
    bg: "#111c2b", fg: "#66C0F4",
    path: "M12 2.5a9.5 9.5 0 0 0-9.4 8.2l5.1 2.1a2.7 2.7 0 0 1 1.5-.4l2.3-3.3a3.6 3.6 0 1 1 3.6 3.6l-3.3 2.3a2.7 2.7 0 0 1-5 1.3L3.1 14.8A9.5 9.5 0 1 0 12 2.5z"
  },
  {
    keys: ["gaijin", "warthunder"],
    bg: "#261313", fg: "#e11d48",
    path: "M12 3l8 5v8l-8 5-8-5V8l8-5zm0 4.5L7.5 10.3v3.4L12 16.5l4.5-2.8v-3.4L12 7.5z"
  },
  {
    keys: ["uphold"],
    bg: "#0e291d", fg: "#49CC68",
    path: "M7 6v7a5 5 0 0 0 10 0V6h-3v7a2 2 0 0 1-4 0V6H7z"
  },
  {
    keys: ["meshcentral", "wgdashboard", "oak"],
    bg: "#0f293a", fg: "#38bdf8",
    path: "M12 2l8.5 5v10L12 22l-8.5-5V7L12 2zm0 3.2L6.5 8.4v7.2L12 18.8l5.5-3.2V8.4L12 5.2z"
  }
];

const FALLBACK_COLORS = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#db2777", "#0891b2"];

export function renderBrandAvatar(label) {
  const clean = (label || "?").trim();
  const servicePart = (clean.includes(":") ? clean.split(":")[0] : clean).toLowerCase();
  const fullLow = clean.toLowerCase();
  const brand =
    BRANDS.find(b => b.keys.some(k => servicePart.includes(k))) ||
    BRANDS.find(b => b.keys.some(k => fullLow.includes(k)));
  if (brand) {
    return `<div class="brand-avatar" style="background:${brand.bg};color:${brand.fg}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor">${`<path d="${brand.path}"/>`}</svg></div>`;
  }
  let hash = 0;
  for (let i = 0; i < servicePart.length; i++) hash = servicePart.charCodeAt(i) + ((hash << 5) - hash);
  const color = FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
  const letters = servicePart.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
  return `<div class="brand-avatar mono" style="background:${color}22;color:${color};border-color:${color}55" aria-hidden="true">${letters}</div>`;
}
