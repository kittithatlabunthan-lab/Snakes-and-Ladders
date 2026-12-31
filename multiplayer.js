/**
 * ระบบเชื่อมต่อเล่นออนไลน์หลายเครื่อง (Hybrid Multiplayer Client)
 * - โหมด Local/LAN Server: ใช้ /api/rooms บน server.py (เสถียร ทำงานได้แม้ไม่มีเน็ต)
 * - โหมด Static Hosting (เช่น GitHub Pages / Vercel / Netlify): ใช้ PeerJS WebRTC P2P อัตโนมัติ
 */
(function (global) {
  "use strict";

  const PLAYER_COLORS = ["#f97316", "#3b82f6", "#10b981", "#a855f7"];
  const PEER_PREFIX = "bandai-ngu-th-room-";

  function makePlayerRecord(id, raw) {
    return {
      id,
      name: String((raw && raw.name) || `ผู้เล่น ${id + 1}`).slice(0, 18),
      avatar: String((raw && raw.avatar) || "🦊").slice(0, 8),
      photo: (raw && raw.photo) || null,
      color: PLAYER_COLORS[id % PLAYER_COLORS.length],
      isBot: Boolean(raw && raw.isBot),
      pos: 1,
      score: 0,
      shields: 0,
      skipTurns: 0,
      correctCount: 0,
      quizCount: 0
    };
  }

  function loadPeerJSLibrary() {
    if (typeof global.Peer !== "undefined") return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("ไม่สามารถโหลดระบบเชื่อมต่อออนไลน์ (PeerJS) ได้ กรุณาตรวจสอบอินเทอร์เน็ต"));
      document.head.appendChild(script);
    });
  }

  class OnlineClient {
    constructor() {
      this.backend = null; // "server" | "peerjs"
      this.roomCode = null;
      this.playerId = null;
      this.isHost = false;
      this.lastSeq = 0;
      this.pollTimer = null;

      // สำหรับโหมด PeerJS
      this.peer = null;
      this.hostConn = null;
      this.guestConns = new Map();
      this.hostRoom = null;

      // Callbacks
      this.onRoomUpdate = null;
      this.onEvent = null;
      this.onError = null;
    }

    async detectBackend() {
      if (window.location.protocol === "file:") {
        return "peerjs";
      }
      try {
        const res = await fetch("/api/network-info", { cache: "no-store" });
        if (res.ok) {
          const info = await res.json();
          if (info && info.supportsRoomApi) return "server";
        }
      } catch (_) {}
      return "peerjs";
    }

    async createRoom({ boardSize, player }) {
      this.leave();
      this.backend = await this.detectBackend();
      this.isHost = true;

      if (this.backend === "server") {
        const res = await fetch("/api/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ boardSize, player })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "ไม่สามารถสร้างห้องได้");
        this.roomCode = data.room.code;
        this.playerId = data.playerId;
        this.lastSeq = data.room.lastSeq || 0;
        this.startServerPolling();
        return { code: this.roomCode, playerId: this.playerId, room: data.room, backend: "server" };
      }

      // PeerJS P2P Host
      await loadPeerJSLibrary();
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const peerId = PEER_PREFIX + code;

      const hostPlayer = makePlayerRecord(0, player);
      this.hostRoom = {
        code,
        boardSize: boardSize === 100 ? 100 : 64,
        status: "lobby",
        players: [hostPlayer],
        currentTurn: 0,
        lastSeq: 0
      };

      await new Promise((resolve, reject) => {
        const peer = new global.Peer(peerId);
        this.peer = peer;
        const timeout = setTimeout(() => reject(new Error("เชื่อมต่อเซิร์ฟเวอร์ห้องออนไลน์ไม่ทันเวลา")), 12000);

        peer.on("open", () => {
          clearTimeout(timeout);
          resolve();
        });
        peer.on("error", (err) => {
          clearTimeout(timeout);
          reject(new Error("สร้างห้องออนไลน์ไม่สำเร็จ: " + (err.type || err.message)));
        });
        peer.on("connection", (conn) => this.handlePeerGuestConnection(conn));
      });

      this.roomCode = code;
      this.playerId = 0;
      this.lastSeq = 0;
      return { code, playerId: 0, room: this.hostRoom, backend: "peerjs" };
    }

    async joinRoom({ code, player }) {
      this.leave();
      const cleanCode = String(code || "").trim().toUpperCase();
      if (!cleanCode) throw new Error("กรุณากรอกรหัสห้อง 4 หลัก");

      this.backend = await this.detectBackend();
      this.isHost = false;

      if (this.backend === "server") {
        const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ player })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "ไม่สามารถเข้าร่วมห้องได้");
        this.roomCode = data.room.code;
        this.playerId = data.playerId;
        this.lastSeq = data.room.lastSeq || 0;
        this.startServerPolling();
        return { code: this.roomCode, playerId: this.playerId, room: data.room, backend: "server" };
      }

      // PeerJS P2P Guest
      await loadPeerJSLibrary();
      const hostPeerId = PEER_PREFIX + cleanCode;

      const joinedData = await new Promise((resolve, reject) => {
        const peer = new global.Peer();
        this.peer = peer;
        let settled = false;
        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error("ไม่พบห้องนี้ หรือหัวหน้าห้องปิดหน้าเว็บไปแล้ว"));
          }
        }, 12000);

        peer.on("error", (err) => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            reject(new Error("เชื่อมต่อห้องไม่สำเร็จ (" + (err.type || err.message) + ")"));
          }
        });

        peer.on("open", () => {
          const conn = peer.connect(hostPeerId, { reliable: true });
          this.hostConn = conn;

          conn.on("open", () => {
            conn.send({ kind: "JOIN", player });
          });

          conn.on("data", (msg) => {
            if (!msg || typeof msg !== "object") return;
            if (msg.kind === "JOIN_OK" && !settled) {
              settled = true;
              clearTimeout(timeout);
              resolve(msg);
              return;
            }
            if (msg.kind === "JOIN_ERR" && !settled) {
              settled = true;
              clearTimeout(timeout);
              reject(new Error(msg.error || "ไม่สามารถเข้าร่วมห้องได้"));
              return;
            }
            if (msg.kind === "ROOM_UPDATE") {
              if (this.onRoomUpdate) this.onRoomUpdate(msg.room);
            } else if (msg.kind === "EVENT") {
              if (msg.room && this.onRoomUpdate) this.onRoomUpdate(msg.room);
              if (msg.event && msg.event.seq > this.lastSeq) {
                this.lastSeq = msg.event.seq;
                if (this.onEvent) this.onEvent(msg.event);
              }
            }
          });

          conn.on("close", () => {
            if (this.onError) this.onError("ขาดการเชื่อมต่อจากหัวหน้าห้อง");
          });
        });
      });

      this.roomCode = joinedData.room.code;
      this.playerId = joinedData.playerId;
      this.lastSeq = joinedData.room.lastSeq || 0;
      return { code: this.roomCode, playerId: this.playerId, room: joinedData.room, backend: "peerjs" };
    }

    handlePeerGuestConnection(conn) {
      conn.on("data", (msg) => {
        if (!msg || typeof msg !== "object" || !this.hostRoom) return;

        if (msg.kind === "JOIN") {
          if (this.hostRoom.status !== "lobby") {
            conn.send({ kind: "JOIN_ERR", error: "ห้องนี้เริ่มเล่นเกมไปแล้ว" });
            return;
          }
          if (this.hostRoom.players.length >= 4) {
            conn.send({ kind: "JOIN_ERR", error: "ห้องเต็มแล้ว (สูงสุด 4 คน)" });
            return;
          }
          const pid = this.hostRoom.players.length;
          const guest = makePlayerRecord(pid, msg.player);
          this.hostRoom.players.push(guest);
          this.guestConns.set(pid, conn);

          conn.send({ kind: "JOIN_OK", playerId: pid, room: this.hostRoom });
          this.broadcastPeer({ kind: "ROOM_UPDATE", room: this.hostRoom });
          if (this.onRoomUpdate) this.onRoomUpdate(this.hostRoom);
          return;
        }

        if (msg.kind === "CLIENT_EVENT") {
          this.hostProcessAndBroadcastEvent(msg.event);
        }
      });

      conn.on("close", () => {
        for (const [pid, c] of this.guestConns.entries()) {
          if (c === conn) this.guestConns.delete(pid);
        }
      });
    }

    broadcastPeer(payload) {
      for (const conn of this.guestConns.values()) {
        if (conn.open) {
          try {
            conn.send(payload);
          } catch (_) {}
        }
      }
    }

    hostProcessAndBroadcastEvent(rawEvent) {
      if (!this.hostRoom) return;
      this.hostRoom.lastSeq += 1;
      const ev = Object.assign({}, rawEvent, { seq: this.hostRoom.lastSeq });
      if (Array.isArray(rawEvent.players)) {
        this.hostRoom.players = rawEvent.players;
      }
      if (typeof rawEvent.currentTurn === "number") {
        this.hostRoom.currentTurn = rawEvent.currentTurn;
      }
      if (rawEvent.type === "GAME_WIN") {
        this.hostRoom.status = "finished";
      }
      this.broadcastPeer({ kind: "EVENT", event: ev, room: this.hostRoom });
      if (this.onRoomUpdate) this.onRoomUpdate(this.hostRoom);
      if (ev.seq > this.lastSeq) {
        this.lastSeq = ev.seq;
        if (this.onEvent) this.onEvent(ev);
      }
    }

    async startGame(addBotIfSingle = false) {
      if (!this.isHost || !this.roomCode) return;

      if (this.backend === "server") {
        const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ addBotIfSingle })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "ไม่สามารถเริ่มเกมได้");
        if (data.event && data.event.seq > this.lastSeq) {
          this.lastSeq = data.event.seq;
          if (this.onRoomUpdate) this.onRoomUpdate(data.room);
          if (this.onEvent) this.onEvent(data.event);
        }
        return data.room;
      }

      // PeerJS Host
      if (addBotIfSingle && this.hostRoom.players.length === 1) {
        const botAvatar = this.hostRoom.players[0].avatar === "🤖" ? "🐼" : "🤖";
        this.hostRoom.players.push(
          makePlayerRecord(1, { name: "บอทจอมปราชญ์", avatar: botAvatar, isBot: true })
        );
      }
      if (this.hostRoom.players.length < 2) {
        throw new Error("ต้องมีผู้เล่นอย่างน้อย 2 คนจึงจะเริ่มเกมได้");
      }
      this.hostRoom.players.forEach((p) => {
        p.pos = 1;
        p.score = 0;
        p.shields = 0;
        p.skipTurns = 0;
        p.correctCount = 0;
        p.quizCount = 0;
      });
      this.hostRoom.status = "playing";
      this.hostRoom.currentTurn = 0;
      this.hostProcessAndBroadcastEvent({
        type: "GAME_START",
        players: this.hostRoom.players,
        boardSize: this.hostRoom.boardSize,
        currentTurn: 0
      });
      return this.hostRoom;
    }

    async sendEvent(event) {
      if (!this.roomCode) return;
      const payload = Object.assign({ senderId: this.playerId }, event);

      if (this.backend === "server") {
        const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/event`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.seq) {
          // จดจำ seq ที่ส่งเองเพื่อไม่ให้เล่นแอนิเมชันซ้ำตอน poll
          if (data.seq === this.lastSeq + 1) {
            this.lastSeq = data.seq;
          }
        }
        return;
      }

      if (this.isHost) {
        this.hostProcessAndBroadcastEvent(payload);
      } else if (this.hostConn && this.hostConn.open) {
        this.hostConn.send({ kind: "CLIENT_EVENT", event: payload });
      }
    }

    startServerPolling() {
      this.stopServerPolling();
      const poll = async () => {
        if (!this.roomCode || this.backend !== "server") return;
        try {
          const res = await fetch(
            `/api/rooms/${encodeURIComponent(this.roomCode)}?since=${this.lastSeq}`,
            { cache: "no-store" }
          );
          if (!res.ok) return;
          const data = await res.json();
          if (data.room && this.onRoomUpdate) {
            this.onRoomUpdate(data.room);
          }
          if (Array.isArray(data.events) && data.events.length > 0) {
            for (const ev of data.events) {
              if (ev.seq > this.lastSeq) {
                this.lastSeq = ev.seq;
                if (this.onEvent) this.onEvent(ev);
              }
            }
          }
        } catch (_) {}
      };
      this.pollTimer = setInterval(poll, 450);
    }

    stopServerPolling() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    }

    leave() {
      this.stopServerPolling();
      if (this.hostConn) {
        try { this.hostConn.close(); } catch (_) {}
        this.hostConn = null;
      }
      for (const c of this.guestConns.values()) {
        try { c.close(); } catch (_) {}
      }
      this.guestConns.clear();
      if (this.peer) {
        try { this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      this.roomCode = null;
      this.playerId = null;
      this.isHost = false;
      this.lastSeq = 0;
      this.hostRoom = null;
    }
  }

  global.OnlineClient = OnlineClient;
})(typeof window !== "undefined" ? window : globalThis);
