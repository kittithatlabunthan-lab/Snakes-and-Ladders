/**
 * บันไดงูผจญภัย — Core Game Engine
 */
(() => {
  "use strict";

  // ==================== ค่าคงที่และข้อมูลกระดาน ====================
  const AVATARS = ["🦊", "🐼", "🐸", "🦄", "🐱", "🐶", "🦁", "🐰"];
  const PLAYER_COLORS = ["#f97316", "#3b82f6", "#10b981", "#a855f7"];
  const CHOICE_LABELS = ["ก", "ข", "ค", "ง"];
  const HALL_STORAGE_KEY = "snakes_ladders_thai_hall_v1";

  const BOARD_CONFIGS = {
    64: {
      size: 64,
      cols: 8,
      ladders: {
        4: 22,
        11: 28,
        19: 37,
        31: 49,
        42: 59
      },
      snakes: {
        25: 8,
        39: 20,
        52: 34,
        57: 40,
        62: 45
      },
      quizTiles: [3, 7, 13, 17, 24, 30, 35, 44, 48, 54, 60],
      jumpTiles: [6, 23, 46],
      obstacleTiles: [14, 29, 43, 55],
      penaltyTiles: [16, 36, 51, 61]
    },
    100: {
      size: 100,
      cols: 10,
      ladders: {
        4: 25,
        13: 34,
        22: 43,
        38: 59,
        50: 69,
        64: 84,
        72: 91
      },
      snakes: {
        27: 9,
        46: 28,
        56: 35,
        68: 49,
        79: 60,
        88: 67,
        97: 76
      },
      quizTiles: [3, 8, 15, 21, 30, 37, 44, 52, 61, 70, 77, 85, 92, 95],
      jumpTiles: [6, 31, 53, 74],
      obstacleTiles: [17, 33, 48, 63, 81, 94],
      penaltyTiles: [19, 41, 58, 75, 89, 98]
    }
  };

  const SNAKE_PALETTES = [
    { body: "#ef4444", stripe: "#fca5a5", head: "#dc2626" },
    { body: "#8b5cf6", stripe: "#ddd6fe", head: "#7c3aed" },
    { body: "#06b6d4", stripe: "#a5f3fc", head: "#0891b2" },
    { body: "#ec4899", stripe: "#fbcfe8", head: "#db2777" },
    { body: "#16a34a", stripe: "#bbf7d0", head: "#15803d" },
    { body: "#ea580c", stripe: "#fed7aa", head: "#c2410c" },
    { body: "#6366f1", stripe: "#c7d2fe", head: "#4f46e5" }
  ];

  // ==================== สถานะหลักของเกม ====================
  const state = {
    mode: "ai", // "ai" | "pvp"
    boardSize: 64,
    pvpCount: 2,
    setupPlayers: [
      { name: "", avatar: "🦊", photo: null },
      { name: "", avatar: "🐼", photo: null },
      { name: "", avatar: "🐸", photo: null },
      { name: "", avatar: "🦄", photo: null }
    ],
    players: [],
    currentTurn: 0,
    isBusy: false,
    isGameOver: false,
    questionDeck: [],
    quizTimerId: null,
    confettiAnimId: null,
    toastTimerId: null,
    lastTurnFx: { sound: null, toast: null, logMsg: null },
    online: {
      active: false,
      client: null,
      roomCode: null,
      myPlayerId: null,
      isHost: false,
      backend: null,
      roomUrl: "",
      eventQueue: [],
      processingQueue: false
    }
  };

  // ==================== DOM References ====================
  const el = {
    setupScreen: document.getElementById("setupScreen"),
    onlineLobbyScreen: document.getElementById("onlineLobbyScreen"),
    gameScreen: document.getElementById("gameScreen"),
    modeAiBtn: document.getElementById("modeAiBtn"),
    modePvpBtn: document.getElementById("modePvpBtn"),
    modeOnlineBtn: document.getElementById("modeOnlineBtn"),
    joinInviteBanner: document.getElementById("joinInviteBanner"),
    joinInviteCodeLabel: document.getElementById("joinInviteCodeLabel"),
    size64Btn: document.getElementById("size64Btn"),
    size100Btn: document.getElementById("size100Btn"),
    playerCountControls: document.getElementById("playerCountControls"),
    removePlayerBtn: document.getElementById("removePlayerBtn"),
    addPlayerBtn: document.getElementById("addPlayerBtn"),
    playerCountLabel: document.getElementById("playerCountLabel"),
    playerInputsContainer: document.getElementById("playerInputsContainer"),
    setupError: document.getElementById("setupError"),
    startGameBtn: document.getElementById("startGameBtn"),
    onlineActionBox: document.getElementById("onlineActionBox"),
    createRoomBtn: document.getElementById("createRoomBtn"),
    joinRoomCodeInput: document.getElementById("joinRoomCodeInput"),
    joinRoomBtn: document.getElementById("joinRoomBtn"),
    openRulesFromSetupBtn: document.getElementById("openRulesFromSetupBtn"),
    openHallBtn: document.getElementById("openHallBtn"),
    openQrFromSetupBtn: document.getElementById("openQrFromSetupBtn"),

    leaveLobbyBtn: document.getElementById("leaveLobbyBtn"),
    lobbyTransportBadge: document.getElementById("lobbyTransportBadge"),
    lobbyRoomCode: document.getElementById("lobbyRoomCode"),
    copyLobbyLinkBtn: document.getElementById("copyLobbyLinkBtn"),
    copyLobbyCodeBtn: document.getElementById("copyLobbyCodeBtn"),
    lobbyQrCanvas: document.getElementById("lobbyQrCanvas"),
    lobbyPlayerCount: document.getElementById("lobbyPlayerCount"),
    lobbyPlayersList: document.getElementById("lobbyPlayersList"),
    lobbyError: document.getElementById("lobbyError"),
    lobbyHostControls: document.getElementById("lobbyHostControls"),
    lobbyStartBtn: document.getElementById("lobbyStartBtn"),
    lobbyStartWithBotBtn: document.getElementById("lobbyStartWithBotBtn"),
    lobbyGuestNotice: document.getElementById("lobbyGuestNotice"),

    boardModeBadge: document.getElementById("boardModeBadge"),
    qrTopBtn: document.getElementById("qrTopBtn"),
    rulesBtn: document.getElementById("rulesBtn"),
    soundToggleBtn: document.getElementById("soundToggleBtn"),
    homeBtn: document.getElementById("homeBtn"),
    playersStatusList: document.getElementById("playersStatusList"),
    eventLogList: document.getElementById("eventLogList"),
    gameBoard: document.getElementById("gameBoard"),
    boardOverlay: document.getElementById("boardOverlay"),
    tokensLayer: document.getElementById("tokensLayer"),
    boardToast: document.getElementById("boardToast"),
    statusText: document.getElementById("statusText"),
    turnAvatar: document.getElementById("turnAvatar"),
    turnName: document.getElementById("turnName"),
    diceTapArea: document.getElementById("diceTapArea"),
    diceFace: document.getElementById("diceFace"),
    rollDiceBtn: document.getElementById("rollDiceBtn"),

    quizModal: document.getElementById("quizModal"),
    quizContextBadge: document.getElementById("quizContextBadge"),
    quizCategoryPill: document.getElementById("quizCategoryPill"),
    quizTimerBar: document.getElementById("quizTimerBar"),
    quizSubHint: document.getElementById("quizSubHint"),
    quizTimerText: document.getElementById("quizTimerText"),
    quizQuestionText: document.getElementById("quizQuestionText"),
    quizChoices: document.getElementById("quizChoices"),
    quizResultBox: document.getElementById("quizResultBox"),
    quizVerdict: document.getElementById("quizVerdict"),
    quizExplanation: document.getElementById("quizExplanation"),
    quizOutcomeCard: document.getElementById("quizOutcomeCard"),
    quizContinueBtn: document.getElementById("quizContinueBtn"),

    eventModal: document.getElementById("eventModal"),
    eventIcon: document.getElementById("eventIcon"),
    eventTitle: document.getElementById("eventTitle"),
    eventDesc: document.getElementById("eventDesc"),
    eventOkBtn: document.getElementById("eventOkBtn"),

    winModal: document.getElementById("winModal"),
    winnerAvatar: document.getElementById("winnerAvatar"),
    winnerName: document.getElementById("winnerName"),
    winAwardsGrid: document.getElementById("winAwardsGrid"),
    winScoreboardList: document.getElementById("winScoreboardList"),
    playAgainBtn: document.getElementById("playAgainBtn"),
    backToSetupBtn: document.getElementById("backToSetupBtn"),

    rulesModal: document.getElementById("rulesModal"),
    hallModal: document.getElementById("hallModal"),
    qrModal: document.getElementById("qrModal"),
    qrCanvas: document.getElementById("qrCanvas"),
    qrModeHint: document.getElementById("qrModeHint"),
    qrUrlInput: document.getElementById("qrUrlInput"),
    copyQrUrlBtn: document.getElementById("copyQrUrlBtn"),
    downloadQrBtn: document.getElementById("downloadQrBtn"),
    hallList: document.getElementById("hallList"),
    clearHallBtn: document.getElementById("clearHallBtn"),
    confettiCanvas: document.getElementById("confettiCanvas")
  };

  // ==================== Helpers ====================
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAvatarMarkup(entity) {
    if (entity && entity.photo) {
      return `<img src="${entity.photo}" class="avatar-img" alt="${escapeHtml(entity.name || "โปรไฟล์")}" />`;
    }
    return escapeHtml((entity && entity.avatar) || "🦊");
  }

  function playerLabelText(player) {
    return `${player.photo ? "📷" : player.avatar} ${player.name}`;
  }

  function processProfileImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith("image/")) {
        reject(new Error("กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)"));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("ไฟล์รูปภาพไม่ถูกต้อง"));
        img.onload = () => {
          const targetSize = 160;
          const canvas = document.createElement("canvas");
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext("2d");

          // ครอปสี่เหลี่ยมจัตุรัสตรงกลางอัตโนมัติ (Center-cover)
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetSize, targetSize);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

          try {
            const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
            resolve(dataUrl);
          } catch (err) {
            reject(new Error("ไม่สามารถประมวลผลรูปภาพได้"));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getConfig() {
    return BOARD_CONFIGS[state.boardSize];
  }

  function getTileCoords(tileNum) {
    const { cols } = getConfig();
    const clamped = Math.max(1, Math.min(state.boardSize, tileNum));
    const idx = clamped - 1;
    const rowFromBottom = Math.floor(idx / cols);
    const colInRow = idx % cols;
    const col = rowFromBottom % 2 === 0 ? colInRow : cols - 1 - colInRow;
    const visualRow = cols - 1 - rowFromBottom;

    return {
      col,
      visualRow,
      xPct: ((col + 0.5) / cols) * 100,
      yPct: ((visualRow + 0.5) / cols) * 100,
      xSvg: ((col + 0.5) / cols) * 800,
      ySvg: ((visualRow + 0.5) / cols) * 800
    };
  }

  function getNextQuestion() {
    if (state.questionDeck.length === 0) {
      state.questionDeck = shuffleArray(QUIZ_QUESTIONS);
    }
    return state.questionDeck.pop();
  }

  // ==================== หน้าตั้งชื่อเข้าเล่น (Setup Screen) ====================
  function renderPlayerSetupInputs() {
    const isPvp = state.mode === "pvp";
    const isOnline = state.mode === "online";
    const count = isPvp ? state.pvpCount : 1;

    el.playerCountControls.classList.toggle("hidden", !isPvp);
    el.startGameBtn.classList.toggle("hidden", isOnline);
    el.onlineActionBox.classList.toggle("hidden", !isOnline);
    if (!isOnline) {
      el.joinInviteBanner.classList.add("hidden");
    }

    el.playerCountLabel.textContent = `${state.pvpCount} คน`;
    el.removePlayerBtn.disabled = state.pvpCount <= 2;
    el.addPlayerBtn.disabled = state.pvpCount >= 4;

    el.playerInputsContainer.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const p = state.setupPlayers[i];
      const color = PLAYER_COLORS[i];
      const card = document.createElement("div");
      card.className = "player-input-card";

      const defaultPlaceholder =
        !isPvp
          ? "พิมพ์ชื่อเข้าเล่น เช่น ต้นกล้า..."
          : `พิมพ์ชื่อผู้เล่นคนที่ ${i + 1}`;

      card.innerHTML = `
        <div class="player-input-top">
          <button
            type="button"
            class="player-color-dot"
            style="background:${color}"
            id="previewAvatar_${i}"
            title="แตะเพื่อนำเข้ารูปโปรไฟล์"
            aria-label="นำเข้ารูปโปรไฟล์ผู้เล่นคนที่ ${i + 1}"
          >${renderAvatarMarkup(p)}</button>
          <input
            type="text"
            class="name-input"
            id="playerNameInput_${i}"
            maxlength="18"
            placeholder="${defaultPlaceholder}"
            value="${escapeHtml(p.name)}"
            autocomplete="off"
          />
        </div>
        <div class="photo-upload-row">
          <input type="file" accept="image/*" class="hidden-file-input" id="photoInput_${i}" />
          <button type="button" class="btn-upload-photo" id="uploadPhotoBtn_${i}">
            📷 ${p.photo ? "เปลี่ยนรูปโปรไฟล์" : "นำเข้ารูปโปรไฟล์จากเครื่อง"}
          </button>
          ${p.photo ? `<button type="button" class="btn-clear-photo" id="clearPhotoBtn_${i}">✕ ลบรูป</button>` : ""}
        </div>
        <div class="avatar-picker-row" data-player-idx="${i}">
          ${AVATARS.map(
            (av) =>
              `<button type="button" class="avatar-opt ${!p.photo && av === p.avatar ? "selected" : ""}" data-avatar="${av}">${av}</button>`
          ).join("")}
        </div>
      `;

      const input = card.querySelector(`#playerNameInput_${i}`);
      input.addEventListener("input", (e) => {
        state.setupPlayers[i].name = e.target.value;
        el.setupError.classList.add("hidden");
      });

      const fileInput = card.querySelector(`#photoInput_${i}`);
      const previewBtn = card.querySelector(`#previewAvatar_${i}`);
      const uploadBtn = card.querySelector(`#uploadPhotoBtn_${i}`);
      const clearBtn = card.querySelector(`#clearPhotoBtn_${i}`);

      const triggerUpload = () => fileInput.click();
      previewBtn.addEventListener("click", triggerUpload);
      uploadBtn.addEventListener("click", triggerUpload);

      fileInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const dataUrl = await processProfileImage(file);
          state.setupPlayers[i].photo = dataUrl;
          el.setupError.classList.add("hidden");
          renderPlayerSetupInputs();
        } catch (err) {
          el.setupError.textContent = err.message || "ไม่สามารถนำเข้ารูปภาพได้";
          el.setupError.classList.remove("hidden");
        } finally {
          fileInput.value = "";
        }
      });

      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          state.setupPlayers[i].photo = null;
          renderPlayerSetupInputs();
        });
      }

      card.querySelectorAll(".avatar-opt").forEach((btn) => {
        btn.addEventListener("click", () => {
          const av = btn.dataset.avatar;
          state.setupPlayers[i].avatar = av;
          state.setupPlayers[i].photo = null;
          renderPlayerSetupInputs();
        });
      });

      el.playerInputsContainer.appendChild(card);
    }
  }

  function validateAndStartGame() {
    soundFX.init();
    const humanCount = state.mode === "ai" ? 1 : state.pvpCount;
    const builtPlayers = [];

    for (let i = 0; i < humanCount; i++) {
      const trimmed = (state.setupPlayers[i].name || "").trim();
      if (!trimmed) {
        el.setupError.textContent =
          humanCount === 1
            ? "กรุณาตั้งชื่อเข้าเล่นก่อนเริ่มเกมนะ!"
            : `กรุณาตั้งชื่อผู้เล่นคนที่ ${i + 1} ให้ครบก่อนเริ่มเกม`;
        el.setupError.classList.remove("hidden");
        const inputEl = document.getElementById(`playerNameInput_${i}`);
        if (inputEl) inputEl.focus();
        return;
      }

      builtPlayers.push({
        id: i,
        name: trimmed,
        avatar: state.setupPlayers[i].avatar,
        photo: state.setupPlayers[i].photo || null,
        color: PLAYER_COLORS[i],
        isBot: false,
        pos: 1,
        score: 0,
        shields: 0,
        skipTurns: 0,
        correctCount: 0,
        quizCount: 0
      });
    }

    if (state.mode === "ai") {
      const botAvatar = builtPlayers[0].avatar === "🤖" ? "🐼" : "🤖";
      builtPlayers.push({
        id: 1,
        name: "บอทจอมปราชญ์",
        avatar: botAvatar,
        photo: null,
        color: PLAYER_COLORS[1],
        isBot: true,
        pos: 1,
        score: 0,
        shields: 0,
        skipTurns: 0,
        correctCount: 0,
        quizCount: 0
      });
    }

    el.setupError.classList.add("hidden");
    startNewMatch(builtPlayers);
  }

  // ==================== เริ่มเกมและวาดกระดาน ====================
  function startNewMatch(players) {
    stopConfetti();
    state.players = players;
    state.currentTurn = 0;
    state.isBusy = false;
    state.isGameOver = false;
    state.lastTurnFx = { sound: null, toast: null, logMsg: null };
    state.questionDeck = shuffleArray(QUIZ_QUESTIONS);

    el.setupScreen.classList.remove("active");
    el.onlineLobbyScreen.classList.remove("active");
    el.gameScreen.classList.add("active");
    el.winModal.classList.add("hidden");
    el.boardModeBadge.textContent = state.online.active
      ? `🌐 #${state.online.roomCode} • ${state.boardSize} ช่อง`
      : `${state.boardSize} ช่อง`;

    el.eventLogList.innerHTML = "";
    addLog(
      state.online.active
        ? `🌐 เริ่มเกมออนไลน์ห้อง #${state.online.roomCode} (${state.boardSize} ช่อง)`
        : `🎉 เริ่มการผจญภัยบนกระดาน ${state.boardSize} ช่อง!`
    );

    buildBoardGrid();
    drawSnakesAndLaddersSVG();
    buildPlayerTokens();
    renderPlayersStatus();
    updateTurnUI();
    setStatus(`ตาของ ${playerLabelText(state.players[0])} กดทอยลูกเต๋าได้เลย!`);
  }

  function buildBoardGrid() {
    const cfg = getConfig();
    const { cols, size, quizTiles, jumpTiles, obstacleTiles, penaltyTiles } = cfg;

    el.gameBoard.innerHTML = "";
    el.gameBoard.className = `game-board size-${size}`;
    el.gameBoard.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    el.gameBoard.style.gridTemplateRows = `repeat(${cols}, 1fr)`;

    const paletteClasses = ["tile-a", "tile-b", "tile-c", "tile-d"];

    for (let visualRow = 0; visualRow < cols; visualRow++) {
      const rowFromBottom = cols - 1 - visualRow;
      for (let col = 0; col < cols; col++) {
        const colInRow = rowFromBottom % 2 === 0 ? col : cols - 1 - col;
        const tileNum = rowFromBottom * cols + colInRow + 1;

        const tile = document.createElement("div");
        tile.className = `board-tile ${paletteClasses[(visualRow + col) % paletteClasses.length]}`;
        tile.dataset.tile = tileNum;
        tile.id = `tile_${tileNum}`;

        let icon = "";
        if (tileNum === 1) {
          tile.classList.add("tile-start");
          icon = "🚩";
        } else if (tileNum === size) {
          tile.classList.add("tile-finish");
          icon = "🏆";
        } else if (quizTiles.includes(tileNum)) {
          tile.classList.add("tile-quiz");
          icon = "❓";
        } else if (jumpTiles.includes(tileNum)) {
          tile.classList.add("tile-jump");
          icon = "🚀";
        } else if (obstacleTiles.includes(tileNum)) {
          tile.classList.add("tile-obstacle");
          icon = "🚧";
        } else if (penaltyTiles.includes(tileNum)) {
          tile.classList.add("tile-penalty");
          icon = "⚡";
        }

        tile.innerHTML = `<span class="tile-num">${tileNum}</span>${
          icon ? `<span class="tile-icon">${icon}</span>` : ""
        }`;
        el.gameBoard.appendChild(tile);
      }
    }
  }

  function drawSnakesAndLaddersSVG() {
    const { ladders, snakes } = getConfig();
    const svgNS = "http://www.w3.org/2000/svg";
    el.boardOverlay.innerHTML = "";

    // Filter เงานุ่มๆ ให้บันไดและงูดูมีมิติ
    const defs = document.createElementNS(svgNS, "defs");
    defs.innerHTML = `
      <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0f172a" flood-opacity="0.22" />
      </filter>
    `;
    el.boardOverlay.appendChild(defs);

    // 1) วาดบันได (Ladders)
    Object.entries(ladders).forEach(([startStr, end]) => {
      const start = Number(startStr);
      const p1 = getTileCoords(start);
      const p2 = getTileCoords(end);

      const dx = p2.xSvg - p1.xSvg;
      const dy = p2.ySvg - p1.ySvg;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      // เวกเตอร์ตั้งฉากสำหรับราวบันได 2 ข้าง
      const px = -uy * 11;
      const py = ux * 11;

      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("filter", "url(#softShadow)");
      g.setAttribute("opacity", "0.92");

      // ราวซ้ายและขวา
      const rail1 = document.createElementNS(svgNS, "line");
      rail1.setAttribute("x1", p1.xSvg + px);
      rail1.setAttribute("y1", p1.ySvg + py);
      rail1.setAttribute("x2", p2.xSvg + px);
      rail1.setAttribute("y2", p2.ySvg + py);
      rail1.setAttribute("stroke", "#b45309");
      rail1.setAttribute("stroke-width", "6");
      rail1.setAttribute("stroke-linecap", "round");

      const rail2 = document.createElementNS(svgNS, "line");
      rail2.setAttribute("x1", p1.xSvg - px);
      rail2.setAttribute("y1", p1.ySvg - py);
      rail2.setAttribute("x2", p2.xSvg - px);
      rail2.setAttribute("y2", p2.ySvg - py);
      rail2.setAttribute("stroke", "#d97706");
      rail2.setAttribute("stroke-width", "6");
      rail2.setAttribute("stroke-linecap", "round");

      // ขั้นบันได
      const steps = Math.max(3, Math.floor(len / 28));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const cx = p1.xSvg + dx * t;
        const cy = p1.ySvg + dy * t;
        const rung = document.createElementNS(svgNS, "line");
        rung.setAttribute("x1", cx + px);
        rung.setAttribute("y1", cy + py);
        rung.setAttribute("x2", cx - px);
        rung.setAttribute("y2", cy - py);
        rung.setAttribute("stroke", "#f59e0b");
        rung.setAttribute("stroke-width", "4.5");
        rung.setAttribute("stroke-linecap", "round");
        g.appendChild(rung);
      }

      g.appendChild(rail1);
      g.appendChild(rail2);
      el.boardOverlay.appendChild(g);
    });

    // 2) วาดงู (Snakes) แบบเส้นโค้งน่ารัก
    Object.entries(snakes).forEach(([headStr, tail], idx) => {
      const head = Number(headStr);
      const p1 = getTileCoords(head); // หัวงูอยู่ด้านบน
      const p2 = getTileCoords(tail); // หางงูอยู่ด้านล่าง
      const palette = SNAKE_PALETTES[idx % SNAKE_PALETTES.length];

      const dx = p2.xSvg - p1.xSvg;
      const dy = p2.ySvg - p1.ySvg;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len;
      const ny = dx / len;
      const wave = Math.min(48, len * 0.22);

      const c1x = p1.xSvg + dx * 0.33 + nx * wave;
      const c1y = p1.ySvg + dy * 0.33 + ny * wave;
      const c2x = p1.xSvg + dx * 0.67 - nx * wave;
      const c2y = p1.ySvg + dy * 0.67 - ny * wave;

      const dPath = `M ${p1.xSvg} ${p1.ySvg} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.xSvg} ${p2.ySvg}`;

      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("filter", "url(#softShadow)");
      g.setAttribute("opacity", "0.92");

      // ลำตัวงูหลัก
      const body = document.createElementNS(svgNS, "path");
      body.setAttribute("d", dPath);
      body.setAttribute("fill", "none");
      body.setAttribute("stroke", palette.body);
      body.setAttribute("stroke-width", "12");
      body.setAttribute("stroke-linecap", "round");

      // ลายจุด/ลายปล้องบนตัวงู
      const stripe = document.createElementNS(svgNS, "path");
      stripe.setAttribute("d", dPath);
      stripe.setAttribute("fill", "none");
      stripe.setAttribute("stroke", palette.stripe);
      stripe.setAttribute("stroke-width", "5.5");
      stripe.setAttribute("stroke-dasharray", "6 12");
      stripe.setAttribute("stroke-linecap", "round");

      // ลิ้นงูสีแดงเล็กๆ
      const tongue = document.createElementNS(svgNS, "path");
      const tx = p1.xSvg - (dx / len) * 14;
      const ty = p1.ySvg - (dy / len) * 14;
      tongue.setAttribute("d", `M ${p1.xSvg} ${p1.ySvg} L ${tx} ${ty}`);
      tongue.setAttribute("stroke", "#ef4444");
      tongue.setAttribute("stroke-width", "2.6");
      tongue.setAttribute("stroke-linecap", "round");

      // หัวงู
      const headCircle = document.createElementNS(svgNS, "circle");
      headCircle.setAttribute("cx", p1.xSvg);
      headCircle.setAttribute("cy", p1.ySvg);
      headCircle.setAttribute("r", "11");
      headCircle.setAttribute("fill", palette.head);

      // ดวงตา 2 ข้าง
      const eyeOffset = 4.2;
      const ex1 = p1.xSvg + nx * eyeOffset;
      const ey1 = p1.ySvg + ny * eyeOffset;
      const ex2 = p1.xSvg - nx * eyeOffset;
      const ey2 = p1.ySvg - ny * eyeOffset;

      const makeEye = (x, y) => {
        const eg = document.createElementNS(svgNS, "g");
        const white = document.createElementNS(svgNS, "circle");
        white.setAttribute("cx", x);
        white.setAttribute("cy", y);
        white.setAttribute("r", "3.4");
        white.setAttribute("fill", "#ffffff");
        const pupil = document.createElementNS(svgNS, "circle");
        pupil.setAttribute("cx", x);
        pupil.setAttribute("cy", y);
        pupil.setAttribute("r", "1.7");
        pupil.setAttribute("fill", "#0f172a");
        eg.appendChild(white);
        eg.appendChild(pupil);
        return eg;
      };

      g.appendChild(tongue);
      g.appendChild(body);
      g.appendChild(stripe);
      g.appendChild(headCircle);
      g.appendChild(makeEye(ex1, ey1));
      g.appendChild(makeEye(ex2, ey2));
      el.boardOverlay.appendChild(g);
    });
  }

  function buildPlayerTokens() {
    el.tokensLayer.innerHTML = "";
    state.players.forEach((p) => {
      const token = document.createElement("div");
      token.className = `player-token ${p.photo ? "has-photo" : ""}`;
      token.id = `token_${p.id}`;
      token.style.background = p.color;
      if (p.photo) {
        token.style.borderColor = p.color;
      }
      token.innerHTML = renderAvatarMarkup(p);
      token.title = p.name;
      el.tokensLayer.appendChild(token);
    });
    positionAllTokens();
  }

  function positionAllTokens(glidingPlayerId = null) {
    // จัดกลุ่มผู้เล่นที่อยู่ช่องเดียวกันเพื่อขยับไม่ให้ทับกันมิด
    const groups = {};
    state.players.forEach((p) => {
      if (!groups[p.pos]) groups[p.pos] = [];
      groups[p.pos].push(p);
    });

    const offsets = [
      { dx: -1.6, dy: -1.4 },
      { dx: 1.6, dy: 1.4 },
      { dx: 1.6, dy: -1.4 },
      { dx: -1.6, dy: 1.4 }
    ];

    state.players.forEach((p) => {
      const token = document.getElementById(`token_${p.id}`);
      if (!token) return;

      const coords = getTileCoords(p.pos);
      const group = groups[p.pos];
      let offsetX = 0;
      let offsetY = 0;

      if (group.length > 1) {
        const idxInGroup = group.indexOf(p);
        const off = offsets[idxInGroup % offsets.length];
        offsetX = off.dx;
        offsetY = off.dy;
      }

      token.classList.toggle("gliding", glidingPlayerId === p.id);
      token.classList.toggle("active-token", p.id === state.players[state.currentTurn]?.id);
      token.style.left = `${coords.xPct + offsetX}%`;
      token.style.top = `${coords.yPct + offsetY}%`;
    });
  }

  // ==================== อัปเดต UI สถานะ ====================
  function renderPlayersStatus() {
    el.playersStatusList.innerHTML = "";
    state.players.forEach((p, idx) => {
      const card = document.createElement("div");
      card.className = `player-status-card ${idx === state.currentTurn ? "active-turn" : ""}`;
      card.innerHTML = `
        <div class="p-avatar-badge ${p.photo ? "has-photo" : ""}" style="background:${p.color}">${renderAvatarMarkup(p)}</div>
        <div class="p-info">
          <div class="p-name-row">
            <span class="p-name">${escapeHtml(p.name)}</span>
          </div>
          <div class="p-stats-row">
            <span class="p-stat-chip">📍 ${p.pos}</span>
            <span class="p-stat-chip">⭐ ${p.score}</span>
            ${p.shields > 0 ? `<span class="p-stat-chip">🛡️ ${p.shields}</span>` : ""}
          </div>
        </div>
        ${p.skipTurns > 0 ? `<span class="p-skip-badge">พัก ${p.skipTurns} ตา</span>` : ""}
      `;
      el.playersStatusList.appendChild(card);
    });
  }

  function updateTurnUI() {
    const active = state.players[state.currentTurn];
    if (!active) return;

    el.turnAvatar.innerHTML = renderAvatarMarkup(active);
    el.turnAvatar.style.borderColor = active.color;
    el.turnName.textContent = active.name;

    const isMyOnlineTurn = !state.online.active || active.id === state.online.myPlayerId;
    const canHumanRoll = !state.isBusy && !state.isGameOver && !active.isBot && isMyOnlineTurn;
    el.rollDiceBtn.disabled = !canHumanRoll;
    el.diceTapArea.disabled = !canHumanRoll;

    if (active.isBot) {
      el.rollDiceBtn.textContent = "🤖 บอทกำลังเล่น...";
    } else if (state.online.active && !isMyOnlineTurn) {
      el.rollDiceBtn.textContent = `⏳ รอ ${active.name}...`;
    } else if (state.online.active) {
      el.rollDiceBtn.textContent = "🎲 ทอยลูกเต๋า (ตาคุณ!)";
    } else {
      el.rollDiceBtn.textContent = "🎲 ทอยลูกเต๋า";
    }

    renderPlayersStatus();
    positionAllTokens();
  }

  function setStatus(msg) {
    el.statusText.textContent = msg;
  }

  function addLog(msg) {
    const li = document.createElement("li");
    li.textContent = msg;
    el.eventLogList.prepend(li);
    while (el.eventLogList.children.length > 20) {
      el.eventLogList.removeChild(el.eventLogList.lastChild);
    }
  }

  function showBoardToast(msg, duration = 1700) {
    clearTimeout(state.toastTimerId);
    el.boardToast.textContent = msg;
    el.boardToast.classList.remove("hidden");
    state.toastTimerId = setTimeout(() => {
      el.boardToast.classList.add("hidden");
    }, duration);
  }

  function highlightTile(tileNum) {
    document.querySelectorAll(".tile-highlight").forEach((t) => t.classList.remove("tile-highlight"));
    const tile = document.getElementById(`tile_${tileNum}`);
    if (tile) tile.classList.add("tile-highlight");
  }

  function clonePlayers(list = state.players) {
    return list.map((p) => ({ ...p }));
  }

  function recordTurnFx(sound, toast, logMsg) {
    state.lastTurnFx = { sound, toast, logMsg };
  }

  async function broadcastOnline(event) {
    if (!state.online.active || !state.online.client) return;
    try {
      await state.online.client.sendEvent(event);
    } catch (_) {}
  }

  // ==================== ระบบทอยลูกเต๋าและเดินหมาก ====================
  async function handleRollDice() {
    if (state.isBusy || state.isGameOver) return;
    const player = state.players[state.currentTurn];
    if (!player) return;

    if (state.online.active) {
      const canAct =
        player.id === state.online.myPlayerId || (player.isBot && state.online.isHost);
      if (!canAct) return;
    }

    state.isBusy = true;
    state.lastTurnFx = { sound: null, toast: null, logMsg: null };
    el.rollDiceBtn.disabled = true;
    el.diceTapArea.disabled = true;

    // ตรวจสอบว่าติดสถานะพักเดินหรือไม่
    if (player.skipTurns > 0) {
      player.skipTurns -= 1;
      const skipMsg = `😴 ${playerLabelText(player)} ต้องหยุดพักตานี้!`;
      setStatus(skipMsg);
      addLog(skipMsg);
      showBoardToast(skipMsg, 1500);
      renderPlayersStatus();
      recordTurnFx("penalty", skipMsg, skipMsg);
      await sleep(1400);
      await advanceTurn(false);
      return;
    }

    // สุ่มแต้มลูกเต๋าและแจ้งผู้เล่นคนอื่นในห้องทันที
    const rolled = Math.floor(Math.random() * 6) + 1;
    const fromPos = player.pos;
    const targetPos = Math.min(state.boardSize, player.pos + rolled);

    broadcastOnline({
      type: "ROLL_START",
      playerId: player.id,
      rolled,
      fromPos,
      toPos: targetPos
    });

    // แอนิเมชันทอยลูกเต๋า
    soundFX.playDiceRoll();
    soundFX.vibrate(40);
    setStatus(`${playerLabelText(player)} กำลังทอยลูกเต๋า...`);
    el.diceFace.classList.add("rolling");

    const rollTicks = 9;
    for (let i = 0; i < rollTicks; i++) {
      const tempFace = Math.floor(Math.random() * 6) + 1;
      el.diceFace.className = `dice-face rolling face-${tempFace}`;
      await sleep(60);
    }

    el.diceFace.className = `dice-face face-${rolled}`;
    soundFX.vibrate([25, 30, 25]);

    const rollMsg = `${playerLabelText(player)} ทอยได้ ${rolled} แต้ม!`;
    setStatus(rollMsg);
    addLog(`🎲 ${rollMsg}`);

    await sleep(320);

    // เดินทีละช่องแบบกระโดด
    await animateStepByStep(player, targetPos);

    // ตรวจชัยชนะ
    if (player.pos >= state.boardSize) {
      await handlePlayerWin(player, false);
      return;
    }

    // ตรวจเหตุการณ์บนช่องที่ตก
    const extraTurn = await resolveTileEvent(player);

    // ตรวจชัยชนะอีกครั้ง (กรณีได้รางวัลกระโดดข้ามขั้นถึงเส้นชัย)
    if (player.pos >= state.boardSize) {
      await handlePlayerWin(player, false);
      return;
    }

    // ทอยได้ 6 รับโบนัส +5 แต้ม
    if (rolled === 6 && !extraTurn) {
      player.score += 5;
      addLog(`✨ ${player.name} ทอยได้ 6 รับโบนัส +5 แต้ม!`);
    }

    await advanceTurn(extraTurn);
  }

  async function animateStepByStep(player, targetPos) {
    const step = targetPos >= player.pos ? 1 : -1;
    let count = 0;
    while (player.pos !== targetPos) {
      player.pos += step;
      count++;
      const token = document.getElementById(`token_${player.id}`);
      positionAllTokens();
      highlightTile(player.pos);
      if (token) {
        token.classList.remove("hopping");
        void token.offsetWidth;
        token.classList.add("hopping");
      }
      soundFX.playStep(count);
      renderPlayersStatus();
      await sleep(230);
    }
  }

  async function glidePlayerTo(player, destPos) {
    player.pos = Math.max(1, Math.min(state.boardSize, destPos));
    positionAllTokens(player.id);
    highlightTile(player.pos);
    renderPlayersStatus();
    await sleep(700);
    positionAllTokens(null);
  }

  // ==================== เหตุการณ์พิเศษบนกระดาน ====================
  async function resolveTileEvent(player) {
    const cfg = getConfig();
    const pos = player.pos;
    let grantExtraTurn = false;

    // 1. บันได (Ladder)
    if (cfg.ladders[pos]) {
      const dest = cfg.ladders[pos];
      player.score += 15;
      const msg = `🪜 ยอดเยี่ยม! ${player.name} ปีนบันไดจากช่อง ${pos} ขึ้นไปช่อง ${dest} (+15 แต้ม)`;
      setStatus(msg);
      addLog(msg);
      showBoardToast(`🪜 ปีนบันไดขึ้นช่อง ${dest}!`, 1600);
      recordTurnFx("ladder", `🪜 ${player.name} ปีนบันไดขึ้นช่อง ${dest}!`, msg);
      soundFX.playLadder();
      soundFX.vibrate([30, 40, 60]);
      await sleep(380);
      await glidePlayerTo(player, dest);
      return false;
    }

    // 2. งู (Snake)
    if (cfg.snakes[pos]) {
      const dest = cfg.snakes[pos];
      if (player.shields > 0) {
        player.shields -= 1;
        soundFX.playShieldBlock();
        const msg = `🛡️ โล่พิทักษ์ช่วย ${player.name} ป้องกันงูที่ช่อง ${pos} ไว้ได้!`;
        setStatus(msg);
        addLog(msg);
        recordTurnFx("shield", msg, msg);
        renderPlayersStatus();
        if (player.isBot) {
          showBoardToast(msg, 1700);
          await sleep(1400);
        } else {
          await showEventModal(
            "🛡️",
            "โล่พิทักษ์ทำงาน!",
            `เกือบโดนงูที่ช่อง ${pos} กัดแล้ว แต่โล่พิทักษ์ช่วยป้องกันไว้ได้อย่างหวุดหวิด! (ไม่หล่นลงช่อง ${dest})`
          );
        }
        return false;
      }

      const msg = `🐍 โอ๊ะโอ! ${player.name} โดนงูที่ช่อง ${pos} เลื้อยลงไปช่อง ${dest}`;
      setStatus(msg);
      addLog(msg);
      showBoardToast(`🐍 โดนงูกัด! ไหลลงช่อง ${dest}`, 1600);
      recordTurnFx("snake", `🐍 ${player.name} โดนงูกัด! ไหลลงช่อง ${dest}`, msg);
      soundFX.playSnake();
      soundFX.vibrate([80, 40, 80]);
      await sleep(420);
      await glidePlayerTo(player, dest);
      return false;
    }

    // 3. สปริงกระโดดข้ามขั้น (Spring Jump)
    if (cfg.jumpTiles.includes(pos)) {
      const dest = Math.min(state.boardSize, pos + 4);
      player.score += 20;
      const msg = `🚀 สปริงกระโดดข้ามขั้น! ${player.name} พุ่งจากช่อง ${pos} ไปช่อง ${dest} (+20 แต้ม)`;
      setStatus(msg);
      addLog(msg);
      showBoardToast(`🚀 กระโดดข้ามขั้น +4 ช่อง!`, 1500);
      recordTurnFx("jump", `🚀 ${player.name} กระโดดข้ามขั้นไปช่อง ${dest}!`, msg);
      soundFX.playJump();
      soundFX.vibrate([30, 30, 50]);
      await sleep(360);
      await glidePlayerTo(player, dest);
      return false;
    }

    // 4. ช่องคำถามความรู้ทั่วไป (Quiz Tile)
    if (cfg.quizTiles.includes(pos)) {
      const q = getNextQuestion();
      if (player.isBot) {
        grantExtraTurn = await resolveBotQuiz(player, q, "quiz", null);
      } else {
        broadcastOnline({
          type: "QUIZ_START",
          playerId: player.id,
          category: q.category,
          mode: "quiz"
        });
        grantExtraTurn = await runHumanQuiz(player, q, "quiz", null);
      }
      return grantExtraTurn;
    }

    // 5. ด่านอุปสรรค (Obstacle Tile)
    if (cfg.obstacleTiles.includes(pos)) {
      const obs = OBSTACLE_EVENTS[Math.floor(Math.random() * OBSTACLE_EVENTS.length)];
      const q = getNextQuestion();
      if (player.isBot) {
        await resolveBotQuiz(player, q, "obstacle", obs);
      } else {
        broadcastOnline({
          type: "QUIZ_START",
          playerId: player.id,
          category: q.category,
          mode: "obstacle"
        });
        await runHumanQuiz(player, q, "obstacle", obs);
      }
      return false;
    }

    // 6. ช่องบทลงโทษ (Penalty Tile)
    if (cfg.penaltyTiles.includes(pos)) {
      const pen = PENALTY_EVENTS[Math.floor(Math.random() * PENALTY_EVENTS.length)];

      if (player.shields > 0) {
        player.shields -= 1;
        soundFX.playShieldBlock();
        const msg = `🛡️ โล่พิทักษ์ช่วย ${player.name} รอดพ้นจาก "${pen.title}"!`;
        setStatus(msg);
        addLog(msg);
        recordTurnFx("shield", msg, msg);
        renderPlayersStatus();
        if (player.isBot) {
          showBoardToast(msg, 1600);
          await sleep(1400);
        } else {
          await showEventModal("🛡️", "โล่พิทักษ์ป้องกันบทลงโทษ!", `โล่ของคุณช่วยยกเลิก "${pen.title}" ได้สำเร็จ!`);
        }
        return false;
      }

      soundFX.playPenalty();
      soundFX.vibrate(100);
      recordTurnFx("penalty", `⚡ ${player.name} โดน ${pen.title}`, `⚡ ${player.name} โดน ${pen.title}`);
      if (player.isBot) {
        showBoardToast(`${pen.title}`, 1600);
        await sleep(1100);
      } else {
        await showEventModal("⚡", pen.title, pen.desc);
      }

      await applyPenalty(player, pen);
      return false;
    }

    return false;
  }

  async function applyPenalty(player, pen) {
    if (pen.type === "back" || pen.type === "back_points") {
      if (pen.pointsLost) {
        player.score = Math.max(0, player.score - pen.pointsLost);
      }
      const dest = Math.max(1, player.pos - pen.amount);
      const msg = `⚡ ${player.name} โดนบทลงโทษ ถอยหลังไปช่อง ${dest}`;
      setStatus(msg);
      addLog(msg);
      await animateStepByStep(player, dest);
    } else if (pen.type === "skip") {
      player.skipTurns += pen.amount || 1;
      const msg = `😴 ${player.name} โดนบทลงโทษ หยุดเดิน 1 ตา`;
      setStatus(msg);
      addLog(msg);
      renderPlayersStatus();
    }
  }

  // ==================== ระบบคำถาม & รางวัล ====================
  function runHumanQuiz(player, question, mode, obstacleInfo) {
    return new Promise((resolve) => {
      const TIME_LIMIT = 25;
      let remaining = TIME_LIMIT;
      let answered = false;
      let pendingExtraTurn = false;
      let pendingPostAction = null;

      // ตั้งค่าหัวข้อ Modal
      if (mode === "obstacle") {
        el.quizContextBadge.textContent = obstacleInfo.title;
        el.quizContextBadge.classList.add("obstacle-mode");
        el.quizSubHint.textContent = obstacleInfo.desc;
      } else {
        el.quizContextBadge.textContent = "❓ ช่องคำถามรับรางวัล";
        el.quizContextBadge.classList.remove("obstacle-mode");
        el.quizSubHint.textContent = "ตอบถูกสุ่มรับรางวัลสุดพิเศษ!";
      }

      el.quizCategoryPill.textContent = `${question.icon} ${question.category}`;
      el.quizQuestionText.textContent = question.question;
      el.quizResultBox.classList.add("hidden");
      el.quizTimerBar.style.width = "100%";
      el.quizTimerBar.classList.remove("urgent");
      el.quizTimerText.textContent = `⏱️ ${remaining} วิ`;

      // สร้างตัวเลือก
      el.quizChoices.innerHTML = "";
      question.choices.forEach((choiceText, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.innerHTML = `
          <span class="choice-letter">${CHOICE_LABELS[idx]}</span>
          <span>${escapeHtml(choiceText)}</span>
        `;
        btn.addEventListener("click", () => finishAnswer(idx));
        el.quizChoices.appendChild(btn);
      });

      el.quizModal.classList.remove("hidden");

      // เริ่มนับเวลาถอยหลัง
      clearInterval(state.quizTimerId);
      state.quizTimerId = setInterval(() => {
        remaining -= 1;
        const pct = Math.max(0, (remaining / TIME_LIMIT) * 100);
        el.quizTimerBar.style.width = `${pct}%`;
        el.quizTimerText.textContent = `⏱️ ${remaining} วิ`;
        if (remaining <= 7) {
          el.quizTimerBar.classList.add("urgent");
        }
        if (remaining <= 0) {
          finishAnswer(-1); // หมดเวลา
        }
      }, 1000);

      function finishAnswer(selectedIdx) {
        if (answered) return;
        answered = true;
        clearInterval(state.quizTimerId);

        player.quizCount += 1;
        const isCorrect = selectedIdx === question.answer;
        const buttons = el.quizChoices.querySelectorAll(".choice-btn");
        buttons.forEach((b, i) => {
          b.disabled = true;
          if (i === question.answer) b.classList.add("correct");
          if (i === selectedIdx && !isCorrect) b.classList.add("wrong");
        });

        el.quizExplanation.innerHTML = `<strong>💡 เกร็ดความรู้:</strong> ${escapeHtml(question.explanation)}`;

        if (isCorrect) {
          player.correctCount += 1;
          soundFX.playCorrect();
          soundFX.vibrate([30, 40, 30]);
          el.quizVerdict.className = "quiz-verdict ok";
          el.quizVerdict.textContent = "🎉 ตอบถูกต้อง! เก่งมาก!";

          if (mode === "obstacle") {
            player.score += 20;
            el.quizOutcomeCard.className = "quiz-outcome-card reward";
            el.quizOutcomeCard.innerHTML = `
              <div class="outcome-icon">🏅</div>
              <div>
                <div class="outcome-title">ฝ่าด่านอุปสรรคสำเร็จ!</div>
                <div class="outcome-desc">ปลอดภัยไร้รอยขีดข่วน พร้อมรับคะแนนความรู้ +20 แต้ม</div>
              </div>
            `;
            addLog(`✅ ${player.name} ตอบถูกฝ่าด่านอุปสรรค (+20 แต้ม)`);
            recordTurnFx("correct", `✅ ${player.name} ตอบถูกฝ่าด่านอุปสรรค!`, `✅ ${player.name} ตอบถูกฝ่าด่านอุปสรรค (+20 แต้ม)`);
          } else {
            // สุ่มรางวัลสำหรับคนตอบถูก!
            const reward = QUIZ_REWARDS[Math.floor(Math.random() * QUIZ_REWARDS.length)];
            player.score += reward.points;
            el.quizOutcomeCard.className = "quiz-outcome-card reward";
            el.quizOutcomeCard.innerHTML = `
              <div class="outcome-icon">${reward.icon}</div>
              <div>
                <div class="outcome-title">🎁 รางวัล: ${reward.name}</div>
                <div class="outcome-desc">${reward.desc}</div>
              </div>
            `;
            addLog(`🎁 ${player.name} ตอบถูก! ได้รับ "${reward.name}"`);
            recordTurnFx("correct", `🎁 ${player.name} ตอบถูก! ได้รับ ${reward.icon} ${reward.name}`, `🎁 ${player.name} ตอบถูก! ได้รับ "${reward.name}"`);

            if (reward.type === "jump" || reward.type === "bonus_step") {
              pendingPostAction = async () => {
                const dest = Math.min(state.boardSize, player.pos + reward.value);
                showBoardToast(`${reward.icon} พุ่งไปข้างหน้า +${reward.value} ช่อง!`, 1500);
                soundFX.playJump();
                await animateStepByStep(player, dest);
              };
            } else if (reward.type === "shield") {
              player.shields += reward.value;
            } else if (reward.type === "extra_turn") {
              pendingExtraTurn = true;
            }
          }
        } else {
          soundFX.playWrong();
          soundFX.vibrate(110);
          el.quizVerdict.className = "quiz-verdict bad";
          el.quizVerdict.textContent =
            selectedIdx === -1 ? "⏰ หมดเวลาแล้ว!" : "❌ เสียดาย ตอบยังไม่ถูกนะ!";

          if (mode === "obstacle") {
            const fp = obstacleInfo.failPenalty;
            el.quizOutcomeCard.className = "quiz-outcome-card penalty";
            el.quizOutcomeCard.innerHTML = `
              <div class="outcome-icon">💥</div>
              <div>
                <div class="outcome-title">บทลงโทษด่านอุปสรรค</div>
                <div class="outcome-desc">${fp.text}</div>
              </div>
            `;
            addLog(`❌ ${player.name} ตอบผิดที่ด่านอุปสรรค — ${fp.text}`);
            recordTurnFx("wrong", `❌ ${player.name} ตอบผิด! ${fp.text}`, `❌ ${player.name} ตอบผิดที่ด่านอุปสรรค — ${fp.text}`);
            pendingPostAction = async () => {
              await applyPenalty(player, fp);
            };
          } else {
            el.quizOutcomeCard.className = "quiz-outcome-card penalty";
            el.quizOutcomeCard.innerHTML = `
              <div class="outcome-icon">↩️</div>
              <div>
                <div class="outcome-title">บทลงโทษ: ถอยหลัง 2 ช่อง</div>
                <div class="outcome-desc">ไม่เป็นไร จำเกร็ดความรู้ไว้แล้วลุยต่อรอบหน้านะ!</div>
              </div>
            `;
            addLog(`❌ ${player.name} ตอบคำถามผิด ถอยหลัง 2 ช่อง`);
            recordTurnFx("wrong", `❌ ${player.name} ตอบคำถามผิด ถอยหลัง 2 ช่อง`, `❌ ${player.name} ตอบคำถามผิด ถอยหลัง 2 ช่อง`);
            pendingPostAction = async () => {
              const dest = Math.max(1, player.pos - 2);
              await animateStepByStep(player, dest);
            };
          }
        }

        renderPlayersStatus();
        el.quizResultBox.classList.remove("hidden");
        // เลื่อนลงให้เห็นปุ่มดำเนินการต่อบนจอมือถือเล็ก
        el.quizContinueBtn.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      el.quizContinueBtn.onclick = async () => {
        el.quizModal.classList.add("hidden");
        if (pendingPostAction) {
          await pendingPostAction();
        }
        resolve(pendingExtraTurn);
      };
    });
  }

  async function resolveBotQuiz(bot, question, mode, obstacleInfo) {
    setStatus(`🤖 ${bot.name} กำลังตอบคำถามหมวด ${question.category}...`);
    showBoardToast(`🤖 ${bot.name} กำลังคิดคำตอบ...`, 1100);
    await sleep(1100);

    bot.quizCount += 1;
    const isCorrect = Math.random() < 0.68;

    if (isCorrect) {
      bot.correctCount += 1;
      soundFX.playCorrect();
      if (mode === "obstacle") {
        bot.score += 20;
        const msg = `🤖 ${bot.name} ตอบถูก! ฝ่าด่านอุปสรรคสำเร็จ (+20 แต้ม)`;
        setStatus(msg);
        addLog(msg);
        showBoardToast(msg, 1400);
        renderPlayersStatus();
        await sleep(1200);
        return false;
      }

      const reward = QUIZ_REWARDS[Math.floor(Math.random() * QUIZ_REWARDS.length)];
      bot.score += reward.points;
      const msg = `🤖 ${bot.name} ตอบถูก! รับรางวัล ${reward.icon} ${reward.name}`;
      setStatus(msg);
      addLog(msg);
      showBoardToast(msg, 1500);
      renderPlayersStatus();
      await sleep(1100);

      if (reward.type === "jump" || reward.type === "bonus_step") {
        const dest = Math.min(state.boardSize, bot.pos + reward.value);
        await animateStepByStep(bot, dest);
        return false;
      }
      if (reward.type === "shield") {
        bot.shields += reward.value;
        renderPlayersStatus();
        return false;
      }
      if (reward.type === "extra_turn") {
        return true;
      }
      return false;
    } else {
      soundFX.playWrong();
      if (mode === "obstacle") {
        const fp = obstacleInfo.failPenalty;
        const msg = `🤖 ${bot.name} ตอบผิด! ${fp.text}`;
        setStatus(msg);
        addLog(msg);
        showBoardToast(msg, 1400);
        await sleep(1100);
        await applyPenalty(bot, fp);
      } else {
        const msg = `🤖 ${bot.name} ตอบคำถามผิด ถอยหลัง 2 ช่อง`;
        setStatus(msg);
        addLog(msg);
        showBoardToast(msg, 1400);
        await sleep(1000);
        await animateStepByStep(bot, Math.max(1, bot.pos - 2));
      }
      return false;
    }
  }

  function showEventModal(icon, title, desc) {
    return new Promise((resolve) => {
      el.eventIcon.textContent = icon;
      el.eventTitle.textContent = title;
      el.eventDesc.textContent = desc;
      el.eventModal.classList.remove("hidden");

      el.eventOkBtn.onclick = () => {
        el.eventModal.classList.add("hidden");
        resolve();
      };
    });
  }

  // ==================== สลับตาผู้เล่น ====================
  async function advanceTurn(keepSamePlayer) {
    if (state.isGameOver) return;
    const actedPlayer = state.players[state.currentTurn];

    if (keepSamePlayer) {
      const msg = `🎲 ${playerLabelText(actedPlayer)} ได้สิทธิ์ทอยลูกเต๋าต่ออีก 1 ตา!`;
      setStatus(msg);
      showBoardToast(msg, 1500);
    } else {
      state.currentTurn = (state.currentTurn + 1) % state.players.length;
      const next = state.players[state.currentTurn];
      setStatus(`ตาของ ${playerLabelText(next)} แล้ว!`);
    }

    if (state.online.active) {
      await broadcastOnline({
        type: "TURN_END",
        playerId: actedPlayer.id,
        players: clonePlayers(),
        currentTurn: state.currentTurn,
        keepSamePlayer: Boolean(keepSamePlayer),
        sound: state.lastTurnFx.sound,
        toast: state.lastTurnFx.toast,
        logMsg: state.lastTurnFx.logMsg
      });
    }

    state.isBusy = false;
    updateTurnUI();

    const activeNow = state.players[state.currentTurn];
    const shouldDriveBot =
      activeNow && activeNow.isBot && !state.isGameOver && (!state.online.active || state.online.isHost);
    if (shouldDriveBot) {
      setTimeout(() => {
        if (!state.isGameOver && !state.isBusy && state.players[state.currentTurn]?.isBot) {
          handleRollDice();
        }
      }, 850);
    }
  }

  // ==================== ฉลองชัยชนะ & ทำเนียบผู้ชนะ ====================
  async function handlePlayerWin(winner, fromRemote = false) {
    state.isGameOver = true;
    state.isBusy = false;
    if (!fromRemote) {
      winner.score += 100; // โบนัสเข้าเส้นชัย
      if (state.online.active) {
        await broadcastOnline({
          type: "GAME_WIN",
          winnerId: winner.id,
          players: clonePlayers()
        });
      }
    }
    renderPlayersStatus();

    soundFX.playWin();
    soundFX.vibrate([60, 50, 60, 50, 120]);
    startConfetti();

    addLog(`🏆 ${playerLabelText(winner)} เข้าเส้นชัยเป็นผู้ชนะ! (+100 แต้มโบนัส)`);
    setStatus(`🏆 ยินดีด้วย! ${winner.name} ชนะเกมบันไดงูผจญภัย!`);

    // บันทึกลงทำเนียบผู้ชนะ
    saveToHallOfFame(winner);

    await sleep(650);

    el.winnerAvatar.innerHTML = renderAvatarMarkup(winner);
    el.winnerName.textContent = winner.name;

    // ปรับปุ่มเล่นอีกครั้งสำหรับห้องออนไลน์
    if (state.online.active && !state.online.isHost) {
      el.playAgainBtn.disabled = true;
      el.playAgainBtn.textContent = "⏳ รอหัวหน้าห้องเริ่มรอบใหม่";
    } else {
      el.playAgainBtn.disabled = false;
      el.playAgainBtn.textContent = state.online.active ? "🔄 เริ่มรอบใหม่ทั้งห้อง" : "🔄 เล่นอีกครั้ง";
    }

    // หารางวัลพิเศษท้ายเกม
    const topScholar = [...state.players].sort((a, b) => b.correctCount - a.correctCount)[0];
    const topScorer = [...state.players].sort((a, b) => b.score - a.score)[0];

    el.winAwardsGrid.innerHTML = `
      <div class="award-chip">
        <div class="award-chip-icon">🧠</div>
        <div class="award-chip-title">ปราชญ์ความรู้รอบตัว</div>
        <div class="award-chip-winner"><span class="mini-avatar-inline">${renderAvatarMarkup(topScholar)}</span> ${escapeHtml(topScholar.name)} (${topScholar.correctCount} ข้อ)</div>
      </div>
      <div class="award-chip">
        <div class="award-chip-icon">🌟</div>
        <div class="award-chip-title">ราชาคะแนนสะสม</div>
        <div class="award-chip-winner"><span class="mini-avatar-inline">${renderAvatarMarkup(topScorer)}</span> ${escapeHtml(topScorer.name)} (${topScorer.score} แต้ม)</div>
      </div>
    `;

    const ranked = [...state.players].sort((a, b) => {
      if (b.pos !== a.pos) return b.pos - a.pos;
      return b.score - a.score;
    });

    el.winScoreboardList.innerHTML = ranked
      .map(
        (p, idx) => `
        <div class="score-row">
          <div class="score-row-left">
            <span>${idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : "🎯"}</span>
            <span class="mini-avatar-inline">${renderAvatarMarkup(p)}</span>
            <span>${escapeHtml(p.name)}</span>
          </div>
          <div class="score-row-right">
            ช่อง ${p.pos} • ⭐ ${p.score} • ตอบถูก ${p.correctCount}/${p.quizCount}
          </div>
        </div>
      `
      )
      .join("");

    el.winModal.classList.remove("hidden");
  }

  function loadHallOfFame() {
    try {
      const raw = localStorage.getItem(HALL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveToHallOfFame(winner) {
    const entry = {
      name: winner.name,
      avatar: winner.avatar,
      photo: winner.photo || null,
      score: winner.score,
      correct: winner.correctCount,
      total: winner.quizCount,
      boardSize: state.boardSize,
      date: new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short" })
    };
    try {
      const list = loadHallOfFame();
      list.unshift(entry);
      localStorage.setItem(HALL_STORAGE_KEY, JSON.stringify(list.slice(0, 10)));
    } catch (_) {
      try {
        // กรณีพื้นที่เต็ม ให้บันทึกโดยไม่เก็บรูป
        const list = loadHallOfFame();
        entry.photo = null;
        list.unshift(entry);
        localStorage.setItem(HALL_STORAGE_KEY, JSON.stringify(list.slice(0, 10)));
      } catch (__) {}
    }
  }

  function renderHallOfFame() {
    const list = loadHallOfFame();
    if (list.length === 0) {
      el.hallList.innerHTML = `<div class="hall-empty">ยังไม่มีสถิติผู้ชนะ ลองเริ่มเล่นเกมแรกกันเลย! 🎲</div>`;
      return;
    }

    el.hallList.innerHTML = list
      .map(
        (item, idx) => `
        <div class="score-row">
          <div class="score-row-left">
            <span>${idx === 0 ? "👑" : `#${idx + 1}`}</span>
            <span class="mini-avatar-inline">${renderAvatarMarkup(item)}</span>
            <span>${escapeHtml(item.name)}</span>
          </div>
          <div class="score-row-right">
            ⭐ ${item.score} แต้ม • ถูก ${item.correct}/${item.total} • ${item.boardSize} ช่อง (${item.date})
          </div>
        </div>
      `
      )
      .join("");
  }

  // ==================== ระบบสร้าง QR Code ทางเข้าเล่น ====================
  let cachedLanUrl = null;

  function drawQrForUrl(url) {
    const clean = (url || "").trim();
    if (!clean || typeof QRCodeGen === "undefined") return;
    try {
      QRCodeGen.renderToCanvas(el.qrCanvas, clean, {
        pixelSize: 260,
        quietZone: 4
      });
    } catch (_) {}
  }

  async function resolveShareableUrl() {
    const proto = window.location.protocol;
    const host = window.location.hostname;
    const isLocal =
      proto === "file:" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]";

    if (!isLocal) {
      el.qrModeHint.textContent = "🌐 ใช้กล้องสมาร์ทโฟนสแกน QR Code เพื่อเข้าเล่นเกมได้ทันทีจากทุกที่";
      return window.location.origin + window.location.pathname;
    }

    el.qrModeHint.textContent =
      "📶 เชื่อมต่อ Wi-Fi วงเดียวกับเครื่องนี้ แล้วใช้กล้องมือถือสแกน QR Code เพื่อเข้าเล่นได้เลย";

    if (cachedLanUrl) return cachedLanUrl;

    try {
      const res = await fetch("/api/network-info");
      if (res.ok) {
        const info = await res.json();
        if (info.lanUrl) {
          cachedLanUrl = info.lanUrl;
          return cachedLanUrl;
        }
      }
    } catch (_) {}

    cachedLanUrl = "http://192.168.1.38:8765/";
    return cachedLanUrl;
  }

  async function openQrModal() {
    el.qrModal.classList.remove("hidden");
    const baseUrl = await resolveShareableUrl();
    const targetUrl =
      state.online.active && state.online.roomCode
        ? `${baseUrl.split("?")[0]}?room=${encodeURIComponent(state.online.roomCode)}`
        : baseUrl;
    el.qrUrlInput.value = targetUrl;
    drawQrForUrl(targetUrl);
  }

  // ==================== ระบบห้องออนไลน์หลายเครื่อง (Online Multiplayer) ====================
  function getLocalPlayerProfile() {
    const p = state.setupPlayers[0];
    const name = (p.name || "").trim();
    if (!name) {
      el.setupError.textContent = "กรุณาตั้งชื่อเข้าเล่นก่อนสร้างหรือเข้าร่วมห้องออนไลน์นะ!";
      el.setupError.classList.remove("hidden");
      const inputEl = document.getElementById("playerNameInput_0");
      if (inputEl) inputEl.focus();
      return null;
    }
    el.setupError.classList.add("hidden");
    return {
      name,
      avatar: p.avatar,
      photo: p.photo || null
    };
  }

  function renderOnlineLobby(room) {
    if (!room) return;
    el.lobbyRoomCode.textContent = room.code;
    el.lobbyPlayerCount.textContent = `${room.players.length} / 4 คน`;
    el.lobbyTransportBadge.textContent =
      state.online.backend === "server"
        ? `📶 ออนไลน์ Wi-Fi • ${room.boardSize} ช่อง`
        : `🌐 ออนไลน์ P2P • ${room.boardSize} ช่อง`;

    el.lobbyPlayersList.innerHTML = room.players
      .map((p) => {
        const isMe = p.id === state.online.myPlayerId;
        const isHostRow = p.id === 0;
        return `
          <div class="lobby-player-item">
            <div class="lobby-player-left">
              <span class="p-avatar-badge ${p.photo ? "has-photo" : ""}" style="background:${p.color}">${renderAvatarMarkup(p)}</span>
              <span>${escapeHtml(p.name)}</span>
            </div>
            <div>
              ${isHostRow ? `<span class="lobby-role-tag">👑 หัวหน้าห้อง</span>` : ""}
              ${isMe ? `<span class="lobby-role-tag is-me">คุณ</span>` : ""}
            </div>
          </div>
        `;
      })
      .join("");

    if (state.online.isHost) {
      el.lobbyHostControls.classList.remove("hidden");
      el.lobbyGuestNotice.classList.add("hidden");
      const ready = room.players.length >= 2;
      el.lobbyStartBtn.disabled = !ready;
      el.lobbyStartBtn.textContent = ready
        ? `🚀 เริ่มเกมออนไลน์ (${room.players.length} คน)!`
        : `⏳ รอเพื่อนเข้าห้อง (${room.players.length}/4 คน)`;
      el.lobbyStartWithBotBtn.classList.toggle("hidden", ready);
    } else {
      el.lobbyHostControls.classList.add("hidden");
      el.lobbyGuestNotice.classList.remove("hidden");
    }
  }

  async function enterOnlineLobby(result) {
    state.online.active = true;
    state.online.roomCode = result.code;
    state.online.myPlayerId = result.playerId;
    state.online.isHost = result.playerId === 0;
    state.online.backend = result.backend;
    state.online.eventQueue = [];
    state.online.processingQueue = false;
    state.boardSize = result.room.boardSize;

    const baseUrl = await resolveShareableUrl();
    const roomUrl = `${baseUrl.split("?")[0]}?room=${encodeURIComponent(result.code)}`;
    state.online.roomUrl = roomUrl;

    if (typeof QRCodeGen !== "undefined") {
      try {
        QRCodeGen.renderToCanvas(el.lobbyQrCanvas, roomUrl, { pixelSize: 220, quietZone: 4 });
      } catch (_) {}
    }

    el.lobbyError.classList.add("hidden");
    renderOnlineLobby(result.room);

    el.setupScreen.classList.remove("active");
    el.gameScreen.classList.remove("active");
    el.onlineLobbyScreen.classList.add("active");
  }

  function setupOnlineClientCallbacks(client) {
    client.onRoomUpdate = (room) => {
      if (el.onlineLobbyScreen.classList.contains("active")) {
        renderOnlineLobby(room);
      }
    };

    client.onEvent = (ev) => {
      state.online.eventQueue.push(ev);
      drainRemoteEventQueue();
    };

    client.onError = (msg) => {
      setStatus(`⚠️ ${msg}`);
      showBoardToast(`⚠️ ${msg}`, 2400);
    };
  }

  async function drainRemoteEventQueue() {
    if (state.online.processingQueue) return;
    state.online.processingQueue = true;
    while (state.online.eventQueue.length > 0) {
      const ev = state.online.eventQueue.shift();
      try {
        await handleRemoteEvent(ev);
      } catch (_) {}
    }
    state.online.processingQueue = false;
  }

  function playNamedSound(name) {
    if (name === "ladder") soundFX.playLadder();
    else if (name === "snake") soundFX.playSnake();
    else if (name === "jump") soundFX.playJump();
    else if (name === "correct") soundFX.playCorrect();
    else if (name === "wrong") soundFX.playWrong();
    else if (name === "shield") soundFX.playShieldBlock();
    else if (name === "penalty") soundFX.playPenalty();
  }

  async function handleRemoteEvent(ev) {
    if (!ev || !ev.type) return;

    if (ev.type === "GAME_START") {
      state.boardSize = ev.boardSize || state.boardSize;
      startNewMatch(clonePlayers(ev.players));
      return;
    }

    // ข้ามเหตุการณ์ที่เครื่องนี้เป็นคนส่งเอง (เล่นแอนิเมชันไปแล้ว)
    if (ev.senderId === state.online.myPlayerId) return;

    if (ev.type === "ROLL_START") {
      state.isBusy = true;
      updateTurnUI();
      const actor = state.players[ev.playerId];
      if (!actor) return;

      soundFX.playDiceRoll();
      setStatus(`${playerLabelText(actor)} กำลังทอยลูกเต๋า...`);
      el.diceFace.classList.add("rolling");
      for (let i = 0; i < 7; i++) {
        el.diceFace.className = `dice-face rolling face-${Math.floor(Math.random() * 6) + 1}`;
        await sleep(55);
      }
      el.diceFace.className = `dice-face face-${ev.rolled}`;
      const rollMsg = `${playerLabelText(actor)} ทอยได้ ${ev.rolled} แต้ม!`;
      setStatus(rollMsg);
      addLog(`🎲 ${rollMsg}`);
      await sleep(220);
      await animateStepByStep(actor, ev.toPos);
      return;
    }

    if (ev.type === "QUIZ_START") {
      const actor = state.players[ev.playerId];
      if (!actor) return;
      const label = ev.mode === "obstacle" ? "🚧 กำลังตอบคำถามฝ่าอุปสรรค" : "❓ กำลังตอบคำถามรับรางวัล";
      const msg = `${label}: ${actor.name} (${ev.category})`;
      setStatus(msg);
      showBoardToast(msg, 2200);
      return;
    }

    if (ev.type === "TURN_END") {
      if (ev.sound) playNamedSound(ev.sound);
      if (ev.toast) showBoardToast(ev.toast, 1700);
      if (ev.logMsg) addLog(ev.logMsg);

      const actor = state.players[ev.playerId];
      const updatedActor = Array.isArray(ev.players)
        ? ev.players.find((p) => p.id === ev.playerId)
        : null;

      if (actor && updatedActor && actor.pos !== updatedActor.pos) {
        await glidePlayerTo(actor, updatedActor.pos);
      }

      if (Array.isArray(ev.players)) {
        state.players = clonePlayers(ev.players);
      }
      state.currentTurn = typeof ev.currentTurn === "number" ? ev.currentTurn : state.currentTurn;
      state.isBusy = false;

      const next = state.players[state.currentTurn];
      if (next) {
        setStatus(
          ev.keepSamePlayer
            ? `🎲 ${playerLabelText(next)} ได้สิทธิ์ทอยต่ออีก 1 ตา!`
            : `ตาของ ${playerLabelText(next)} แล้ว!`
        );
      }
      updateTurnUI();
      return;
    }

    if (ev.type === "GAME_WIN") {
      if (Array.isArray(ev.players)) {
        state.players = clonePlayers(ev.players);
      }
      const winner = state.players.find((p) => p.id === ev.winnerId) || state.players[0];
      if (winner) {
        await handlePlayerWin(winner, true);
      }
    }
  }

  async function handleCreateOnlineRoom() {
    soundFX.init();
    const profile = getLocalPlayerProfile();
    if (!profile) return;

    el.createRoomBtn.disabled = true;
    el.createRoomBtn.textContent = "⏳ กำลังสร้างห้องออนไลน์...";
    try {
      const client = new OnlineClient();
      state.online.client = client;
      setupOnlineClientCallbacks(client);
      const res = await client.createRoom({ boardSize: state.boardSize, player: profile });
      await enterOnlineLobby(res);
    } catch (err) {
      el.setupError.textContent = err.message || "ไม่สามารถสร้างห้องออนไลน์ได้";
      el.setupError.classList.remove("hidden");
    } finally {
      el.createRoomBtn.disabled = false;
      el.createRoomBtn.textContent = "🏠 สร้างห้องออนไลน์ (ชวนเพื่อนสแกนเข้า)";
    }
  }

  async function handleJoinOnlineRoom() {
    soundFX.init();
    const profile = getLocalPlayerProfile();
    if (!profile) return;

    const code = (el.joinRoomCodeInput.value || "").trim();
    if (!code) {
      el.setupError.textContent = "กรุณากรอกรหัสห้อง 4 หลักของเพื่อน";
      el.setupError.classList.remove("hidden");
      el.joinRoomCodeInput.focus();
      return;
    }

    el.joinRoomBtn.disabled = true;
    el.joinRoomBtn.textContent = "⏳ กำลังเข้า...";
    try {
      const client = new OnlineClient();
      state.online.client = client;
      setupOnlineClientCallbacks(client);
      const res = await client.joinRoom({ code, player: profile });
      await enterOnlineLobby(res);
    } catch (err) {
      el.setupError.textContent = err.message || "ไม่สามารถเข้าร่วมห้องได้";
      el.setupError.classList.remove("hidden");
    } finally {
      el.joinRoomBtn.disabled = false;
      el.joinRoomBtn.textContent = "🔗 เข้าร่วมห้อง";
    }
  }

  function leaveOnlineRoom() {
    if (state.online.client) {
      state.online.client.leave();
    }
    state.online.active = false;
    state.online.client = null;
    state.online.roomCode = null;
    state.online.myPlayerId = null;
    state.online.isHost = false;
    state.online.eventQueue = [];
    state.online.processingQueue = false;
  }

  function checkInviteUrlParam() {
    try {
      const params = new URLSearchParams(window.location.search);
      const room = (params.get("room") || "").trim();
      if (room) {
        state.mode = "online";
        el.modeAiBtn.classList.remove("active");
        el.modePvpBtn.classList.remove("active");
        el.modeOnlineBtn.classList.add("active");
        el.joinRoomCodeInput.value = room;
        el.joinInviteCodeLabel.textContent = room;
        el.joinInviteBanner.classList.remove("hidden");
        renderPlayerSetupInputs();
      }
    } catch (_) {}
  }

  // ==================== Confetti Animation ====================
  function startConfetti() {
    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#ff7b29", "#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6"];
    const pieces = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 7 + Math.random() * 6,
      h: 10 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      vy: 2.2 + Math.random() * 3.2,
      vx: (Math.random() - 0.5) * 2.2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14
    }));

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > canvas.height + 20) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      state.confettiAnimId = requestAnimationFrame(frame);
    }
    frame();
  }

  function stopConfetti() {
    if (state.confettiAnimId) {
      cancelAnimationFrame(state.confettiAnimId);
      state.confettiAnimId = null;
    }
    const ctx = el.confettiCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, el.confettiCanvas.width, el.confettiCanvas.height);
  }

  // ==================== Event Listeners ====================
  function bindEvents() {
    // เลือกโหมด
    el.modeAiBtn.addEventListener("click", () => {
      state.mode = "ai";
      el.modeAiBtn.classList.add("active");
      el.modePvpBtn.classList.remove("active");
      el.modeOnlineBtn.classList.remove("active");
      renderPlayerSetupInputs();
    });

    el.modePvpBtn.addEventListener("click", () => {
      state.mode = "pvp";
      el.modePvpBtn.classList.add("active");
      el.modeAiBtn.classList.remove("active");
      el.modeOnlineBtn.classList.remove("active");
      renderPlayerSetupInputs();
    });

    el.modeOnlineBtn.addEventListener("click", () => {
      state.mode = "online";
      el.modeOnlineBtn.classList.add("active");
      el.modeAiBtn.classList.remove("active");
      el.modePvpBtn.classList.remove("active");
      renderPlayerSetupInputs();
    });

    // ปุ่มห้องออนไลน์
    el.createRoomBtn.addEventListener("click", handleCreateOnlineRoom);
    el.joinRoomBtn.addEventListener("click", handleJoinOnlineRoom);
    el.leaveLobbyBtn.addEventListener("click", () => {
      leaveOnlineRoom();
      el.onlineLobbyScreen.classList.remove("active");
      el.setupScreen.classList.add("active");
    });

    el.lobbyStartBtn.addEventListener("click", async () => {
      if (!state.online.client) return;
      el.lobbyStartBtn.disabled = true;
      try {
        await state.online.client.startGame(false);
      } catch (err) {
        el.lobbyError.textContent = err.message || "เริ่มเกมไม่สำเร็จ";
        el.lobbyError.classList.remove("hidden");
        el.lobbyStartBtn.disabled = false;
      }
    });

    el.lobbyStartWithBotBtn.addEventListener("click", async () => {
      if (!state.online.client) return;
      el.lobbyStartWithBotBtn.disabled = true;
      try {
        await state.online.client.startGame(true);
      } catch (err) {
        el.lobbyError.textContent = err.message || "เริ่มเกมไม่สำเร็จ";
        el.lobbyError.classList.remove("hidden");
      } finally {
        el.lobbyStartWithBotBtn.disabled = false;
      }
    });

    el.copyLobbyLinkBtn.addEventListener("click", async () => {
      if (!state.online.roomUrl) return;
      try {
        await navigator.clipboard.writeText(state.online.roomUrl);
      } catch (_) {}
      el.copyLobbyLinkBtn.textContent = "✅ คัดลอกลิงก์แล้ว!";
      setTimeout(() => (el.copyLobbyLinkBtn.textContent = "📋 คัดลอกลิงก์ชวนเพื่อน"), 1800);
    });

    el.copyLobbyCodeBtn.addEventListener("click", async () => {
      if (!state.online.roomCode) return;
      try {
        await navigator.clipboard.writeText(state.online.roomCode);
      } catch (_) {}
      el.copyLobbyCodeBtn.textContent = "✅ คัดลอกรหัสแล้ว!";
      setTimeout(() => (el.copyLobbyCodeBtn.textContent = "🔢 คัดลอกรหัส"), 1800);
    });

    // เลือกขนาดกระดาน
    el.size64Btn.addEventListener("click", () => {
      state.boardSize = 64;
      el.size64Btn.classList.add("active");
      el.size100Btn.classList.remove("active");
    });

    el.size100Btn.addEventListener("click", () => {
      state.boardSize = 100;
      el.size100Btn.classList.add("active");
      el.size64Btn.classList.remove("active");
    });

    // จำนวนผู้เล่น
    el.removePlayerBtn.addEventListener("click", () => {
      if (state.pvpCount > 2) {
        state.pvpCount--;
        renderPlayerSetupInputs();
      }
    });

    el.addPlayerBtn.addEventListener("click", () => {
      if (state.pvpCount < 4) {
        state.pvpCount++;
        renderPlayerSetupInputs();
      }
    });

    // เริ่มเกม
    el.startGameBtn.addEventListener("click", validateAndStartGame);

    // ทอยลูกเต๋า (กดปุ่มหรือกดตัวลูกเต๋าก็ได้)
    el.rollDiceBtn.addEventListener("click", handleRollDice);
    el.diceTapArea.addEventListener("click", handleRollDice);

    // ปุ่มแถบด้านบน
    el.soundToggleBtn.addEventListener("click", () => {
      const on = soundFX.toggle();
      el.soundToggleBtn.textContent = on ? "🔊" : "🔇";
    });

    el.rulesBtn.addEventListener("click", () => el.rulesModal.classList.remove("hidden"));
    el.openRulesFromSetupBtn.addEventListener("click", () => el.rulesModal.classList.remove("hidden"));
    el.openQrFromSetupBtn.addEventListener("click", openQrModal);
    el.qrTopBtn.addEventListener("click", openQrModal);

    el.qrUrlInput.addEventListener("input", (e) => {
      drawQrForUrl(e.target.value);
    });

    el.copyQrUrlBtn.addEventListener("click", async () => {
      const val = el.qrUrlInput.value.trim();
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        el.copyQrUrlBtn.textContent = "✅ คัดลอกแล้ว!";
      } catch {
        el.qrUrlInput.select();
        document.execCommand("copy");
        el.copyQrUrlBtn.textContent = "✅ คัดลอกแล้ว!";
      }
      setTimeout(() => {
        el.copyQrUrlBtn.textContent = "📋 คัดลอกลิงก์";
      }, 1800);
    });

    el.downloadQrBtn.addEventListener("click", () => {
      const a = document.createElement("a");
      a.download = "bandai-ngu-qr.png";
      a.href = el.qrCanvas.toDataURL("image/png");
      a.click();
    });

    el.openHallBtn.addEventListener("click", () => {
      renderHallOfFame();
      el.hallModal.classList.remove("hidden");
    });

    el.clearHallBtn.addEventListener("click", () => {
      localStorage.removeItem(HALL_STORAGE_KEY);
      renderHallOfFame();
    });

    el.homeBtn.addEventListener("click", () => {
      clearInterval(state.quizTimerId);
      stopConfetti();
      leaveOnlineRoom();
      state.isGameOver = true;
      el.quizModal.classList.add("hidden");
      el.eventModal.classList.add("hidden");
      el.winModal.classList.add("hidden");
      el.gameScreen.classList.remove("active");
      el.onlineLobbyScreen.classList.remove("active");
      el.setupScreen.classList.add("active");
    });

    // ปุ่มหลังจบเกม
    el.playAgainBtn.addEventListener("click", async () => {
      if (state.online.active) {
        if (state.online.isHost && state.online.client) {
          el.playAgainBtn.disabled = true;
          try {
            await state.online.client.startGame(false);
          } catch (_) {
            el.playAgainBtn.disabled = false;
          }
        }
        return;
      }

      const resetPlayers = state.players.map((p) => ({
        ...p,
        pos: 1,
        score: 0,
        shields: 0,
        skipTurns: 0,
        correctCount: 0,
        quizCount: 0
      }));
      startNewMatch(resetPlayers);
    });

    el.backToSetupBtn.addEventListener("click", () => {
      stopConfetti();
      leaveOnlineRoom();
      el.winModal.classList.add("hidden");
      el.gameScreen.classList.remove("active");
      el.onlineLobbyScreen.classList.remove("active");
      el.setupScreen.classList.add("active");
    });

    // ปิด Modal ทั่วไป
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.close;
        const target = document.getElementById(id);
        if (target) target.classList.add("hidden");
      });
    });

    // ปิดเมื่อแตะพื้นหลังสำหรับ Rules / Hall / QR
    [el.rulesModal, el.hallModal, el.qrModal].forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.add("hidden");
      });
    });
  }

  // ==================== เริ่มต้นแอป ====================
  renderPlayerSetupInputs();
  bindEvents();
  checkInviteUrlParam();
})();
