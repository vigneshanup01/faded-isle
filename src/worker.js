// Faded Isle server: static files come from /public, and each island code gets its own Room.
// A Room never runs the game. One player's browser is the host and owns the island; the Room
// passes messages between the host and the guests, and hands the island on if the host leaves.
import { DurableObject } from "cloudflare:workers";

const MAX_PLAYERS = 4;
const HOST_LIMIT = 65536, GUEST_LIMIT = 16; // bytes per message
const RATE = 60, BURST = 120;              // messages per second, per player
const STALE_MS = 45_000, SWEEP_MS = 20_000;
const CHAT_MAX = 120, CHAT_GAP_MS = 600;   // characters per chat line, and time between lines
const NOTE_MAX = 80;                        // characters in a note left on a table
const RTC_LIMIT = 12000;                   // characters per voice set-up message
// Characters that could hide text, fake line breaks or flip the direction of a line.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0]/g;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = /^\/ws\/([A-Z]{4})$/.exec(url.pathname);
    if (!m) return new Response("Not found", { status: 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    // Only pages served from this site may connect.
    const origin = req.headers.get("Origin");
    let host = null;
    try { host = new URL(origin).host; } catch {} // "null" and other odd origins are refused, not a crash
    if (!origin || host !== url.host) return new Response("Forbidden", { status: 403 });
    return env.ROOMS.getByName(m[1]).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.buckets = new WeakMap();
    this.lastChat = new WeakMap();
    // Answered by the platform without waking this object, so idle rooms cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("p", "P"));
  }

  // Everyone here, as {ws, slot, host, id}. State lives on the sockets, so it survives hibernation.
  here() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a && !a.gone) out.push({ ws, ...a });
    }
    return out;
  }

  async fetch(req) {
    const q = new URL(req.url).searchParams;
    const id = q.get("id") || "";
    const pair = new WebSocketPair();
    const [client, ws] = Object.values(pair);
    const refuse = (code, why) => { ws.accept(); ws.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!/^[a-z0-9]{8,32}$/.test(id)) return refuse(4400, "bad id");

    // The same browser tab coming back after a dropped connection takes its old place.
    let all = this.here();
    const old = all.find(p => p.id === id);
    if (old) {
      this.retire(old.ws, 4408, "replaced"); all = all.filter(p => p !== old);
      if (old.mic) this.everyone({ k: "mic", s: old.slot, on: false }, all);
    }

    let host = old ? old.host : false;
    if (!old) {
      const hosted = all.some(p => p.host);
      if (q.get("role") === "host") { if (hosted) return refuse(4409, "code in use"); host = true; }
      else if (!hosted) return refuse(4404, "nobody is hosting");
      if (all.length >= MAX_PLAYERS) return refuse(4403, "full");
    }
    const used = new Set(all.map(p => p.slot));
    const slot = old ? old.slot : [0, 1, 2, 3].find(n => !used.has(n));

    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ id, slot, host, at: Date.now() });
    ws.send(JSON.stringify({ k: "hi", slot, host, here: all.map(p => p.slot), mics: all.filter(p => p.mic).map(p => p.slot) }));
    if (!host) this.toHost({ k: "join", slot });
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  toHost(msg) { const h = this.here().find(p => p.host); if (h) this.send(h.ws, JSON.stringify(msg)); }
  send(ws, data) { try { ws.send(data); } catch {} }
  everyone(msg, list = this.here()) { const d = JSON.stringify(msg); for (const p of list) this.send(p.ws, d); }

  allowed(ws) {
    const now = Date.now(), b = this.buckets.get(ws) || { n: BURST, t: now };
    b.n = Math.min(BURST, b.n + (now - b.t) / 1000 * RATE); b.t = now;
    this.buckets.set(ws, b);
    if (b.n < 1) return false;
    b.n--; return true;
  }

  webSocketMessage(ws, msg) {
    const me = ws.deserializeAttachment();
    if (!me || me.gone || !this.allowed(ws)) return;
    if (typeof msg === "string" && msg.startsWith('{"k":"chat"')) return this.chat(ws, me, msg);
    if (typeof msg === "string" && msg.startsWith('{"k":"mic"')) return this.mic(ws, me, msg);
    if (typeof msg === "string" && msg.startsWith('{"k":"rtc"')) return this.rtc(me, msg);
    if (typeof msg === "string" && msg.startsWith('{"k":"note"')) return this.note(me, msg);
    if (me.host) {
      if ((typeof msg === "string" ? msg.length : msg.byteLength) > HOST_LIMIT) return;
      for (const p of this.here()) if (!p.host) this.send(p.ws, msg);
    } else {
      if (typeof msg === "string" || msg.byteLength > GUEST_LIMIT || !msg.byteLength) return;
      // The Room stamps the sender, so a guest cannot act as somebody else.
      const out = new Uint8Array(msg.byteLength + 1);
      out[0] = me.slot; out.set(new Uint8Array(msg), 1);
      const h = this.here().find(p => p.host);
      if (h) this.send(h.ws, out);
    }
  }

  // A chat line goes to everyone here, the sender too. The Room stamps who said it.
  chat(ws, me, msg) {
    if (msg.length > 1024) return;
    let t;
    try { t = JSON.parse(msg).t; } catch { return; }
    if (typeof t !== "string") return;
    t = Array.from(t.replace(HIDDEN, " ").replace(/\s+/g, " ").trim()).slice(0, CHAT_MAX).join("").trim();
    if (!t) return;
    const now = Date.now();
    if (now - (this.lastChat.get(ws) || 0) < CHAT_GAP_MS) return;
    this.lastChat.set(ws, now);
    const out = JSON.stringify({ k: "chat", s: me.slot, t });
    for (const p of this.here()) this.send(p.ws, out);
  }

  // A note a guest leaves on a table goes to the host, who keeps the island. The Room stamps who wrote it.
  // An empty note takes the one there away. The same way go a house's name (f 1), a pet's name (2), a tune (3) and a child's name (4).
  note(me, msg) {
    if (me.host || msg.length > 1024) return;
    let m;
    try { m = JSON.parse(msg); } catch { return; }
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > 65535 || typeof m.t !== "string") return;
    const t = Array.from(m.t.replace(HIDDEN, " ").replace(/\s+/g, " ").trim()).slice(0, NOTE_MAX).join("").trim();
    const f = Number.isInteger(m.f) && m.f >= 0 && m.f <= 4 ? m.f : 0;
    this.toHost({ k: "note", s: me.slot, i: m.i, t, f });
  }

  // Voice. Whether a player's mic is on is kept on their socket, so newcomers are told in "hi".
  mic(ws, me, msg) {
    if (msg.length > 64) return;
    let on;
    try { on = JSON.parse(msg).on === true; } catch { return; }
    if (!!me.mic === on) return;
    ws.serializeAttachment({ ...me, mic: on });
    this.everyone({ k: "mic", s: me.slot, on });
  }

  // A voice set-up message goes to the one player it is for, stamped with who sent it.
  // The sound itself never comes through here: it goes between the two browsers.
  rtc(me, msg) {
    if (msg.length > RTC_LIMIT || !me.mic) return;
    let m;
    try { m = JSON.parse(msg); } catch { return; }
    if (!Number.isInteger(m.to) || m.to === me.slot || !m.d || typeof m.d !== "object") return;
    const to = this.here().find(p => p.slot === m.to);
    if (to && to.mic) this.send(to.ws, JSON.stringify({ k: "rtc", s: me.slot, d: m.d }));
  }

  webSocketClose(ws, code) { this.leave(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {} }
  webSocketError(ws) { this.leave(ws); }

  retire(ws, code, why) {
    const a = ws.deserializeAttachment();
    if (a) ws.serializeAttachment({ ...a, gone: true });
    try { ws.close(code, why); } catch {}
  }

  leave(ws) {
    const a = ws.deserializeAttachment();
    if (!a || a.gone) return;
    ws.serializeAttachment({ ...a, gone: true });
    const rest = this.here();
    if (a.mic) this.everyone({ k: "mic", s: a.slot, on: false }, rest);
    if (a.host && rest.length) {
      const next = rest.sort((x, y) => x.slot - y.slot)[0];
      const { ws: nws, ...na } = next;
      nws.serializeAttachment({ ...na, host: true });
      this.send(nws, JSON.stringify({ k: "promote", left: a.slot, here: rest.map(p => p.slot) }));
    } else this.toHost({ k: "left", slot: a.slot });
  }

  // Drop players whose connection died without saying so.
  async alarm() {
    for (const p of this.here()) {
      const seen = Math.max(p.at, +(this.ctx.getWebSocketAutoResponseTimestamp(p.ws) || 0));
      if (Date.now() - seen > STALE_MS) { this.leave(p.ws); try { p.ws.close(4408, "timed out"); } catch {} }
    }
    if (this.here().length) await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
  }
}
