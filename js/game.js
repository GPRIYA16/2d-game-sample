// Main Game Controller, Renderer, and Input Handler
(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const wrapper = document.getElementById("canvas-wrapper");

  // HUD Elements
  const elLevelNum = document.getElementById("level-number");
  const elLevelName = document.getElementById("level-name");
  const elHint = document.getElementById("hint-banner");
  const elStarsDisplay = document.getElementById("stars-display");
  const elInventoryBar = document.getElementById("inventory-bar");
  const elSelectionControls = document.getElementById("selection-controls");
  const btnLaunch = document.getElementById("btn-launch");
  const elLaunchLabel = document.getElementById("launch-label");
  const btnClear = document.getElementById("btn-clear");
  const btnMute = document.getElementById("btn-mute");
  const iconSoundOn = document.getElementById("icon-sound-on");
  const iconSoundOff = document.getElementById("icon-sound-off");
  const btnLevels = document.getElementById("btn-levels");
  const btnMenu = document.getElementById("btn-menu");
  const btnRotLeft = document.getElementById("btn-rot-left");
  const btnRotRight = document.getElementById("btn-rot-right");
  const btnDelete = document.getElementById("btn-delete");

  // Main Menu & Extra Modals
  const mainMenu = document.getElementById("main-menu");
  const menuPlay = document.getElementById("menu-play");
  const menuLevels = document.getElementById("menu-levels");
  const menuInstructions = document.getElementById("menu-instructions");
  const menuSettings = document.getElementById("menu-settings");
  const menuMusic = document.getElementById("menu-music");
  const menuSound = document.getElementById("menu-sound");
  const menuExit = document.getElementById("menu-exit");

  const modalInstructions = document.getElementById("modal-instructions");
  const btnCloseInstructions = document.getElementById("btn-close-instructions");

  const modalSettings = document.getElementById("modal-settings");
  const btnCloseSettings = document.getElementById("btn-close-settings");
  const settingMusic = document.getElementById("setting-music");
  const settingSound = document.getElementById("setting-sound");
  const settingReset = document.getElementById("setting-reset");

  const modalExit = document.getElementById("modal-exit");
  const btnReturnMenu = document.getElementById("btn-return-menu");

  // Modals
  const modalResult = document.getElementById("modal-result");
  const elResultTitle = document.getElementById("result-title");
  const elResultStars = document.getElementById("result-stars");
  const elResultSub = document.getElementById("result-subtitle");
  const btnRetry = document.getElementById("btn-retry");
  const btnNext = document.getElementById("btn-next");

  const modalLevels = document.getElementById("modal-levels");
  const btnCloseLevels = document.getElementById("btn-close-levels");
  const elLevelsGrid = document.getElementById("levels-grid");

  // Game State
  let currentLevelIdx = 0;
  let state = null;
  let selectedId = null;
  let selectedEnv = null; // { type: 'bridge'|'flywheel'|'coil'|'string'|'monochord', index: number, end?: 1|2 }
  let dragMode = null; // "move" | "rotate" | "env-move" | "string-end"
  let dragOffset = { x: 0, y: 0 };
  let trail = [];
  let animTime = 0;
  let torqueTimer = 6.0;
  let torqueWarning = 0; // > 0 means warning active
  let bestStars = loadProgress();

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem("kinetic_lab_stars") || "{}");
    } catch {
      return {};
    }
  }

  function saveProgress(levelId, stars) {
    bestStars[levelId] = Math.max(bestStars[levelId] || 0, stars);
    try {
      localStorage.setItem("kinetic_lab_stars", JSON.stringify(bestStars));
    } catch {}
  }

  function createItemFromKind(kind, x, y) {
    const id = "item_" + Math.random().toString(36).slice(2, 9);
    if (kind === "plank") {
      return { id, kind, x, y, w: 150, h: 16, angle: 0, restitution: 0.65, friction: 0.03, _flash: 0 };
    }
    if (kind === "bouncyPlank") {
      return { id, kind, x, y, w: 140, h: 16, angle: 0, restitution: 1.15, friction: 0.01, _flash: 0 };
    }
    if (kind === "bumper") {
      return { id, kind, x, y, r: 24, restitution: 1.25, minPop: 360, _flash: 0 };
    }
    return null;
  }

  function loadLevel(idx, keepPlaced = false) {
    currentLevelIdx = idx;
    const lvl = LEVELS[idx];
    const prevPlaced = keepPlaced && state ? state.placedItems : [];

    state = {
      level: lvl,
      status: "editing", // "editing" | "running" | "won" | "failed"
      failReason: "",
      timeLeft: lvl.timeLimit || null,
      ball: {
        x: lvl.spawn.x,
        y: lvl.spawn.y,
        vx: lvl.spawn.vx,
        vy: lvl.spawn.vy,
        r: 14,
      },
      walls: lvl.walls.map((w) => ({ ...w })),
      hazards: lvl.hazards.map((h) => ({ ...h })),
      boostZones: lvl.boostZones.map((b) => ({ ...b, _cooldown: 0 })),
      flywheels: (lvl.flywheels || []).map((f) => ({ ...f })),
      bridges: (lvl.bridges || []).map((b) => ({
        ...b,
        x: b.baseX,
        y: b.baseY,
        angle: b.baseAngle || 0,
        _t: 0,
      })),
      strings: (lvl.strings || []).map((s) => ({ ...s, _amp: 0, _phase: 0, _cooldown: 0 })),
      monochords: (lvl.monochords || []).map((m) => ({ ...m, _amp: 0, _phase: 0 })),
      stars: lvl.stars.map((s) => ({ ...s, collected: false })),
      goal: { ...lvl.goal },
      placedItems: prevPlaced.map((p) => ({ ...p, _flash: 0 })),
    };

    trail = [];
    if (!keepPlaced) selectedId = null;
    modalResult.classList.add("hidden");
    updateHUD();
  }

  function resetSimulation() {
    loadLevel(currentLevelIdx, true);
  }

  function toggleLaunch() {
    if (!state) return;
    if (state.status === "editing") {
      selectedId = null;
      state.status = "running";
      trail = [];
      updateHUD();
    } else {
      resetSimulation();
    }
  }

  function updateHUD() {
    const lvl = state.level;
    elLevelNum.textContent = `LEVEL ${lvl.id}/${LEVELS.length}`;
    elLevelName.textContent = lvl.name;
    elHint.textContent = lvl.hint;
    elHint.classList.toggle("hidden", state.status !== "editing");

    // Stars display
    const earnedCount = state.stars.filter((s) => s.collected).length;
    const starEls = elStarsDisplay.querySelectorAll(".star");
    starEls.forEach((el, i) => {
      el.classList.toggle("earned", i < earnedCount);
    });

    // Launch button
    if (state.status === "editing") {
      elLaunchLabel.textContent = "Launch";
      btnLaunch.classList.remove("running");
    } else {
      elLaunchLabel.textContent = "Reset";
      btnLaunch.classList.add("running");
    }

    // Inventory bar
    elInventoryBar.innerHTML = "";
    lvl.inventory.forEach((inv) => {
      const used = state.placedItems.filter((p) => p.kind === inv.kind).length;
      const remaining = inv.count - used;

      const btn = document.createElement("button");
      btn.className = "tool-btn";
      btn.disabled = remaining <= 0 || state.status !== "editing";
      btn.innerHTML = `<span>+ ${inv.label}</span><span class="tool-count">${remaining}</span>`;
      btn.addEventListener("click", () => {
        if (state.status !== "editing" || remaining <= 0) return;
        const offset = (state.placedItems.length % 5) * 18;
        const newItem = createItemFromKind(inv.kind, Physics.WORLD_W / 2 + offset, Physics.WORLD_H / 2 + offset);
        state.placedItems.push(newItem);
        selectedId = newItem.id;
        updateHUD();
      });
      elInventoryBar.appendChild(btn);
    });

    // Selection controls
    const sel = state.placedItems.find((p) => p.id === selectedId);
    const showSel = Boolean(sel) && state.status === "editing";
    elSelectionControls.classList.toggle("hidden", !showSel);
    if (sel) {
      const canRotate = sel.kind !== "bumper";
      btnRotLeft.disabled = !canRotate;
      btnRotRight.disabled = !canRotate;
    }
  }

  function showResultModal(won) {
    modalResult.classList.remove("hidden");
    if (won) {
      const earned = state.stars.filter((s) => s.collected).length;
      const finalStars = Math.max(1, earned);
      saveProgress(state.level.id, finalStars);
      elResultTitle.textContent = "Level Complete!";
      elResultTitle.style.color = "#10b981";
      elResultStars.textContent = "★".repeat(finalStars) + "☆".repeat(3 - finalStars);
      elResultSub.textContent =
        finalStars === 3 ? "Perfect trajectory! All stars collected." : "Nice! Try collecting all 3 stars.";
      btnNext.classList.toggle("hidden", currentLevelIdx >= LEVELS.length - 1);
    } else {
      elResultTitle.textContent = "Try Again";
      elResultTitle.style.color = "#f43f5e";
      elResultStars.textContent = "☆☆☆";
      elResultSub.textContent = state.failReason || "Adjust your setup and relaunch.";
      btnNext.classList.add("hidden");
    }
  }

  function openLevelSelect() {
    elLevelsGrid.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const stars = bestStars[lvl.id] || 0;
      const tile = document.createElement("button");
      tile.className = "level-tile" + (idx === currentLevelIdx ? " active" : "");
      tile.innerHTML = `
        <span class="level-tile-num">LEVEL ${lvl.id}</span>
        <span class="level-tile-name">${lvl.name}</span>
        <span class="level-tile-stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>
      `;
      tile.addEventListener("click", () => {
        modalLevels.classList.add("hidden");
        mainMenu.classList.add("hidden");
        loadLevel(idx, false);
        resizeCanvas();
      });
      elLevelsGrid.appendChild(tile);
    });
    modalLevels.classList.remove("hidden");
  }

  // Responsive Canvas Sizing
  function resizeCanvas() {
    const rect = wrapper.getBoundingClientRect();
    const targetRatio = Physics.WORLD_W / Physics.WORLD_H;
    let w = rect.width;
    let h = rect.height;

    if (w / h > targetRatio) {
      w = h * targetRatio;
    } else {
      h = w / targetRatio;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${Math.floor(w)}px`;
    canvas.style.height = `${Math.floor(h)}px`;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // Coordinate Conversion
  function getWorldPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * Physics.WORLD_W,
      y: ((e.clientY - rect.top) / rect.height) * Physics.WORLD_H,
    };
  }

  function getRotationHandlePos(item) {
    const dist = item.w / 2 + 26;
    return {
      x: item.x + Math.cos(item.angle) * dist,
      y: item.y + Math.sin(item.angle) * dist,
    };
  }

  function hitTestItem(item, wx, wy) {
    if (item.kind === "bumper") {
      return Math.hypot(wx - item.x, wy - item.y) <= item.r + 8;
    }
    const cos = Math.cos(-item.angle);
    const sin = Math.sin(-item.angle);
    const dx = wx - item.x;
    const dy = wy - item.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return Math.abs(lx) <= item.w / 2 + 10 && Math.abs(ly) <= item.h / 2 + 14;
  }

  // Pointer Events
  canvas.addEventListener("pointerdown", (e) => {
    if (!state || state.status !== "editing") return;
    canvas.setPointerCapture(e.pointerId);
    const pos = getWorldPos(e);

    // Check rotation handle of currently selected item first
    if (selectedId) {
      const sel = state.placedItems.find((p) => p.id === selectedId);
      if (sel && sel.kind !== "bumper") {
        const handle = getRotationHandlePos(sel);
        if (Math.hypot(pos.x - handle.x, pos.y - handle.y) <= 18) {
          dragMode = "rotate";
          return;
        }
      }
    }

    // Check placed items (top-most first)
    for (let i = state.placedItems.length - 1; i >= 0; i--) {
      const item = state.placedItems[i];
      if (hitTestItem(item, pos.x, pos.y)) {
        selectedId = item.id;
        selectedEnv = null;
        dragMode = "move";
        dragOffset.x = pos.x - item.x;
        dragOffset.y = pos.y - item.y;
        updateHUD();
        return;
      }
    }

    // Check monochord assemblies (movable bridge handle first, then chassis)
    if (state.monochords) {
      for (let i = state.monochords.length - 1; i >= 0; i--) {
        const mc = state.monochords[i];
        const ratio = mc.bridgeRatio ?? 0.5;
        const strStart = -mc.w / 2 + 16;
        const strEnd = mc.w / 2 - 10;
        const localBX = strStart + (strEnd - strStart) * ratio;
        const localBY = -mc.h / 2 - 5;
        const cos = Math.cos(mc.angle);
        const sin = Math.sin(mc.angle);
        const bx = mc.x + localBX * cos - localBY * sin;
        const by = mc.y + localBX * sin + localBY * cos;

        if (Math.hypot(pos.x - bx, pos.y - by) <= 14) {
          selectedEnv = { type: "monochord", index: i };
          selectedId = null;
          dragMode = "mc-bridge";
          updateHUD();
          return;
        }

        if (hitTestItem(mc, pos.x, pos.y)) {
          selectedEnv = { type: "monochord", index: i };
          selectedId = null;
          dragMode = "env-move";
          dragOffset.x = pos.x - mc.x;
          dragOffset.y = pos.y - mc.y;
          mc._amp = 10;
          mc._phase = 0;
          SoundFX.pluck();
          updateHUD();
          return;
        }
      }
    }

    // Check movable bridges
    if (state.bridges) {
      for (let i = state.bridges.length - 1; i >= 0; i--) {
        const br = state.bridges[i];
        if (hitTestItem(br, pos.x, pos.y)) {
          selectedEnv = { type: "bridge", index: i };
          selectedId = null;
          dragMode = "env-move";
          dragOffset.x = pos.x - br.baseX;
          dragOffset.y = pos.y - br.baseY;
          updateHUD();
          return;
        }
      }
    }

    // Check vibrating strings (endpoints first, then body)
    if (state.strings) {
      for (let i = state.strings.length - 1; i >= 0; i--) {
        const str = state.strings[i];
        if (Math.hypot(pos.x - str.x1, pos.y - str.y1) <= 16) {
          selectedEnv = { type: "string", index: i, end: 1 };
          selectedId = null;
          dragMode = "string-end";
          return;
        }
        if (Math.hypot(pos.x - str.x2, pos.y - str.y2) <= 16) {
          selectedEnv = { type: "string", index: i, end: 2 };
          selectedId = null;
          dragMode = "string-end";
          return;
        }
        const midX = (str.x1 + str.x2) / 2;
        const midY = (str.y1 + str.y2) / 2;
        if (Math.hypot(pos.x - midX, pos.y - midY) <= Math.hypot(str.x2 - str.x1, str.y2 - str.y1) / 2) {
          selectedEnv = { type: "string", index: i };
          selectedId = null;
          dragMode = "env-move";
          dragOffset.x = pos.x - midX;
          dragOffset.y = pos.y - midY;
          str._amp = 12;
          str._phase = 0;
          SoundFX.pluck();
          return;
        }
      }
    }

    // Check coils (boostZones)
    for (let i = state.boostZones.length - 1; i >= 0; i--) {
      const z = state.boostZones[i];
      if (Math.abs(pos.x - z.x) <= z.w / 2 && Math.abs(pos.y - z.y) <= z.h / 2) {
        selectedEnv = { type: "coil", index: i };
        selectedId = null;
        dragMode = "env-move";
        dragOffset.x = pos.x - z.x;
        dragOffset.y = pos.y - z.y;
        return;
      }
    }

    // Check flywheels
    if (state.flywheels) {
      for (let i = state.flywheels.length - 1; i >= 0; i--) {
        const fw = state.flywheels[i];
        if (Math.hypot(pos.x - fw.x, pos.y - fw.y) <= fw.r) {
          selectedEnv = { type: "flywheel", index: i };
          selectedId = null;
          dragMode = "env-move";
          dragOffset.x = pos.x - fw.x;
          dragOffset.y = pos.y - fw.y;
          return;
        }
      }
    }

    selectedId = null;
    selectedEnv = null;
    dragMode = null;
    updateHUD();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!dragMode || state.status !== "editing") return;
    const pos = getWorldPos(e);

    if (dragMode === "mc-bridge" && selectedEnv && selectedEnv.type === "monochord") {
      const mc = state.monochords[selectedEnv.index];
      const cos = Math.cos(-mc.angle);
      const sin = Math.sin(-mc.angle);
      const lx = (pos.x - mc.x) * cos - (pos.y - mc.y) * sin;
      const strStart = -mc.w / 2 + 16;
      const strEnd = mc.w / 2 - 10;
      let ratio = Math.max(0.15, Math.min(0.85, (lx - strStart) / (strEnd - strStart)));

      // Snap to exact fractional ratios
      for (const tick of [0.25, 0.333, 0.5, 0.667, 0.75]) {
        if (Math.abs(ratio - tick) < 0.025) {
          ratio = tick;
          break;
        }
      }
      mc.bridgeRatio = ratio;
      return;
    }

    if (dragMode === "env-move" && selectedEnv) {
      if (selectedEnv.type === "monochord") {
        const mc = state.monochords[selectedEnv.index];
        mc.x = Math.max(40, Math.min(Physics.WORLD_W - 40, pos.x - dragOffset.x));
        mc.y = Math.max(40, Math.min(Physics.WORLD_H - 40, pos.y - dragOffset.y));
      } else if (selectedEnv.type === "bridge") {
        const br = state.bridges[selectedEnv.index];
        br.baseX = Math.max(40, Math.min(Physics.WORLD_W - 40, pos.x - dragOffset.x));
        br.baseY = Math.max(40, Math.min(Physics.WORLD_H - 40, pos.y - dragOffset.y));
        br.x = br.baseX;
        br.y = br.baseY;
      } else if (selectedEnv.type === "coil") {
        const z = state.boostZones[selectedEnv.index];
        z.x = Math.max(40, Math.min(Physics.WORLD_W - 40, pos.x - dragOffset.x));
        z.y = Math.max(40, Math.min(Physics.WORLD_H - 40, pos.y - dragOffset.y));
      } else if (selectedEnv.type === "flywheel") {
        const fw = state.flywheels[selectedEnv.index];
        fw.x = Math.max(40, Math.min(Physics.WORLD_W - 40, pos.x - dragOffset.x));
        fw.y = Math.max(40, Math.min(Physics.WORLD_H - 40, pos.y - dragOffset.y));
      } else if (selectedEnv.type === "string") {
        const str = state.strings[selectedEnv.index];
        const midX = (str.x1 + str.x2) / 2;
        const midY = (str.y1 + str.y2) / 2;
        const dx = pos.x - dragOffset.x - midX;
        const dy = pos.y - dragOffset.y - midY;
        str.x1 += dx;
        str.y1 += dy;
        str.x2 += dx;
        str.y2 += dy;
      }
      return;
    }

    if (dragMode === "string-end" && selectedEnv && selectedEnv.type === "string") {
      const str = state.strings[selectedEnv.index];
      if (selectedEnv.end === 1) {
        str.x1 = pos.x;
        str.y1 = pos.y;
      } else {
        str.x2 = pos.x;
        str.y2 = pos.y;
      }
      return;
    }

    if (!selectedId) return;
    const sel = state.placedItems.find((p) => p.id === selectedId);
    if (!sel) return;

    if (dragMode === "move") {
      sel.x = Math.max(30, Math.min(Physics.WORLD_W - 30, pos.x - dragOffset.x));
      sel.y = Math.max(30, Math.min(Physics.WORLD_H - 30, pos.y - dragOffset.y));
    } else if (dragMode === "rotate") {
      sel.angle = Math.atan2(pos.y - sel.y, pos.x - sel.x);
    }
  });

  canvas.addEventListener("pointerup", () => {
    dragMode = null;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (state.status !== "editing") return;
      const delta = Math.sign(e.deltaY);
      if (selectedEnv) {
        e.preventDefault();
        if (selectedEnv.type === "monochord") {
          state.monochords[selectedEnv.index].angle += delta * 0.1;
        } else if (selectedEnv.type === "bridge") {
          const br = state.bridges[selectedEnv.index];
          br.baseAngle = (br.baseAngle || 0) + delta * 0.1;
          br.angle = br.baseAngle;
        } else if (selectedEnv.type === "flywheel") {
          const fw = state.flywheels[selectedEnv.index];
          fw.angularVel = (fw.angularVel ?? (fw.speed || 0.5) * 2.5) + delta * 0.8;
        } else if (selectedEnv.type === "coil") {
          const z = state.boostZones[selectedEnv.index];
          z.fy = Math.max(-3200, Math.min(-600, (z.fy || -1950) - delta * 150));
        } else if (selectedEnv.type === "string") {
          const str = state.strings[selectedEnv.index];
          const cx = (str.x1 + str.x2) / 2;
          const cy = (str.y1 + str.y2) / 2;
          const ang = delta * 0.1;
          const cos = Math.cos(ang), sin = Math.sin(ang);
          const dx1 = str.x1 - cx, dy1 = str.y1 - cy;
          const dx2 = str.x2 - cx, dy2 = str.y2 - cy;
          str.x1 = cx + dx1 * cos - dy1 * sin;
          str.y1 = cy + dx1 * sin + dy1 * cos;
          str.x2 = cx + dx2 * cos - dy2 * sin;
          str.y2 = cy + dx2 * sin + dy2 * cos;
        }
        return;
      }
      if (!selectedId) return;
      const sel = state.placedItems.find((p) => p.id === selectedId);
      if (!sel || sel.kind === "bumper") return;
      e.preventDefault();
      sel.angle += delta * 0.1;
    },
    { passive: false }
  );

  // Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      toggleLaunch();
      return;
    }
    if (state.status !== "editing") return;

    if (selectedEnv) {
      const step = 10;
      const moveX = e.key === "ArrowLeft" || e.key === "a" || e.key === "A" ? -step : e.key === "ArrowRight" || e.key === "d" || e.key === "D" ? step : 0;
      const moveY = e.key === "ArrowUp" || e.key === "w" || e.key === "W" ? -step : e.key === "ArrowDown" || e.key === "s" || e.key === "S" ? step : 0;
      const rot = e.key === "q" || e.key === "Q" ? -0.12 : e.key === "e" || e.key === "E" ? 0.12 : 0;

      if (selectedEnv.type === "bridge") {
        const br = state.bridges[selectedEnv.index];
        br.baseX += moveX; br.baseY += moveY; br.x = br.baseX; br.y = br.baseY;
        br.baseAngle = (br.baseAngle || 0) + rot; br.angle = br.baseAngle;
      } else if (selectedEnv.type === "flywheel") {
        const fw = state.flywheels[selectedEnv.index];
        fw.x += moveX; fw.y += moveY;
        fw.angularVel = (fw.angularVel ?? (fw.speed || 0.5) * 2.5) + rot * 12;
        if (e.key === "r" || e.key === "R") fw.angularVel = -(fw.angularVel || 2);
        if (e.key === "b" || e.key === "B") fw.angularVel = 0;
      } else if (selectedEnv.type === "coil") {
        const z = state.boostZones[selectedEnv.index];
        z.x += moveX; z.y += moveY;
        if (rot !== 0) z.fy = Math.max(-3200, Math.min(-600, (z.fy || -1950) - rot * 1200));
      } else if (selectedEnv.type === "monochord") {
        const mc = state.monochords[selectedEnv.index];
        mc.x += moveX; mc.y += moveY; mc.angle += rot;
        if (e.key === "z" || e.key === "Z") mc.bridgeRatio = Math.max(0.15, (mc.bridgeRatio ?? 0.5) - 0.02);
        if (e.key === "x" || e.key === "X") mc.bridgeRatio = Math.min(0.85, (mc.bridgeRatio ?? 0.5) + 0.02);
        if (e.key === "p" || e.key === "P") {
          mc._amp = 12; mc._phase = 0;
          SoundFX.pluck(330 / (mc.bridgeRatio ?? 0.5));
        }
      } else if (selectedEnv.type === "string") {
        const str = state.strings[selectedEnv.index];
        str.x1 += moveX; str.y1 += moveY; str.x2 += moveX; str.y2 += moveY;
        if (e.key === "p" || e.key === "P") { str._amp = 12; str._phase = 0; SoundFX.pluck(); }
      }
      return;
    }

    if (!selectedId) return;
    const sel = state.placedItems.find((p) => p.id === selectedId);
    if (!sel) return;

    if (e.key === "q" || e.key === "Q") {
      if (sel.kind !== "bumper") sel.angle -= 0.12;
    } else if (e.key === "e" || e.key === "E") {
      if (sel.kind !== "bumper") sel.angle += 0.12;
    } else if (e.key === "Delete" || e.key === "Backspace") {
      state.placedItems = state.placedItems.filter((p) => p.id !== selectedId);
      selectedId = null;
      updateHUD();
    }
  });

  // Button Listeners
  btnLaunch.addEventListener("click", toggleLaunch);
  btnClear.addEventListener("click", () => {
    if (state.status !== "editing") resetSimulation();
    state.placedItems = [];
    selectedId = null;
    updateHUD();
  });

  btnMute.addEventListener("click", () => {
    toggleSoundFX();
  });

  function syncAudioUI() {
    const soundOff = SoundFX.isMuted();
    const musicOff = SoundFX.isMusicMuted();
    iconSoundOn.classList.toggle("hidden", soundOff);
    iconSoundOff.classList.toggle("hidden", !soundOff);
    menuSound.textContent = `Sound: ${soundOff ? "OFF" : "ON"}`;
    settingSound.textContent = soundOff ? "OFF" : "ON";
    menuMusic.textContent = `Music: ${musicOff ? "OFF" : "ON"}`;
    settingMusic.textContent = musicOff ? "OFF" : "ON";
  }

  function toggleSoundFX() {
    SoundFX.initOnGesture();
    SoundFX.setMuted(!SoundFX.isMuted());
    SoundFX.click();
    syncAudioUI();
  }

  function toggleMusic() {
    SoundFX.initOnGesture();
    SoundFX.setMusicMuted(!SoundFX.isMusicMuted());
    SoundFX.click();
    syncAudioUI();
  }

  // Main Menu & Modal Listeners
  btnMenu.addEventListener("click", () => {
    SoundFX.click();
    mainMenu.classList.remove("hidden");
  });

  menuPlay.addEventListener("click", () => {
    SoundFX.initOnGesture();
    SoundFX.click();
    mainMenu.classList.add("hidden");
    resizeCanvas();
  });

  menuLevels.addEventListener("click", () => {
    SoundFX.initOnGesture();
    SoundFX.click();
    openLevelSelect();
  });

  menuInstructions.addEventListener("click", () => {
    SoundFX.initOnGesture();
    SoundFX.click();
    modalInstructions.classList.remove("hidden");
  });

  btnCloseInstructions.addEventListener("click", () => {
    SoundFX.click();
    modalInstructions.classList.add("hidden");
  });

  menuSettings.addEventListener("click", () => {
    SoundFX.initOnGesture();
    SoundFX.click();
    modalSettings.classList.remove("hidden");
  });

  btnCloseSettings.addEventListener("click", () => {
    SoundFX.click();
    modalSettings.classList.add("hidden");
  });

  menuMusic.addEventListener("click", toggleMusic);
  settingMusic.addEventListener("click", toggleMusic);
  menuSound.addEventListener("click", toggleSoundFX);
  settingSound.addEventListener("click", toggleSoundFX);

  settingReset.addEventListener("click", () => {
    SoundFX.click();
    bestStars = {};
    try {
      localStorage.removeItem("kinetic_lab_stars");
    } catch {}
    settingReset.textContent = "Cleared!";
    setTimeout(() => {
      settingReset.textContent = "Reset Stars";
    }, 1200);
  });

  menuExit.addEventListener("click", () => {
    SoundFX.click();
    modalExit.classList.remove("hidden");
    window.close();
  });

  btnReturnMenu.addEventListener("click", () => {
    SoundFX.click();
    modalExit.classList.add("hidden");
    mainMenu.classList.remove("hidden");
  });

  btnRotLeft.addEventListener("click", () => {
    const sel = state.placedItems.find((p) => p.id === selectedId);
    if (sel && sel.kind !== "bumper") sel.angle -= 0.15;
  });

  btnRotRight.addEventListener("click", () => {
    const sel = state.placedItems.find((p) => p.id === selectedId);
    if (sel && sel.kind !== "bumper") sel.angle += 0.15;
  });

  btnDelete.addEventListener("click", () => {
    if (!selectedId) return;
    state.placedItems = state.placedItems.filter((p) => p.id !== selectedId);
    selectedId = null;
    updateHUD();
  });

  btnRetry.addEventListener("click", () => resetSimulation());
  btnNext.addEventListener("click", () => {
    if (currentLevelIdx < LEVELS.length - 1) {
      loadLevel(currentLevelIdx + 1, false);
    }
  });

  btnLevels.addEventListener("click", openLevelSelect);
  btnCloseLevels.addEventListener("click", () => modalLevels.classList.add("hidden"));

  // Atmospheric Hydroelectric Turbine Pit Renderers
  function drawIndustrialMachinery() {
    ctx.save();
    // Vertical steel columns & overhead pipes
    ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
    for (let x = 90; x < Physics.WORLD_W; x += 260) {
      ctx.fillRect(x - 10, 0, 20, Physics.WORLD_H);
      ctx.fillStyle = "rgba(51, 65, 85, 0.35)";
      ctx.fillRect(x - 2, 0, 4, Physics.WORLD_H);
      ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
    }
    // Overhead conduit pipe
    ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
    ctx.fillRect(0, 18, Physics.WORLD_W, 14);
    ctx.strokeStyle = "rgba(100, 116, 139, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, 18, Physics.WORLD_W, 14);
    ctx.restore();
  }

  function drawFlywheels() {
    if (!state.flywheels) return;
    for (let i = 0; i < state.flywheels.length; i++) {
      const fw = state.flywheels[i];
      const isSel = selectedEnv && selectedEnv.type === "flywheel" && selectedEnv.index === i;
      if (state.status !== "running") {
        fw.angularVel = fw.angularVel ?? (fw.speed || 0.5) * 2.5;
        fw.angle = (fw.angle || 0) + fw.angularVel * 0.016;
      }
      const wobbleX = state.level.unstableFlywheels ? Math.sin(animTime * 5 + i) * 3 : 0;
      const wobbleY = state.level.unstableFlywheels ? Math.cos(animTime * 4.3 + i) * 3 : 0;
      ctx.save();
      ctx.translate(fw.x + wobbleX, fw.y + wobbleY);
      ctx.rotate(fw.angle || 0);
      ctx.strokeStyle = isSel ? "rgba(56, 189, 248, 0.75)" : "rgba(71, 85, 105, 0.45)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, fw.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 4;
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * fw.r, Math.sin(a) * fw.r);
        ctx.stroke();
      }

      ctx.fillStyle = isSel ? "#38bdf8" : "rgba(51, 65, 85, 0.65)";
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isSel) {
        const rpm = Math.round(((fw.angularVel || 0) * 60) / (Math.PI * 2));
        ctx.save();
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillStyle = "#7dd3fc";
        ctx.textAlign = "center";
        ctx.fillText(`${rpm} RPM`, fw.x, fw.y - fw.r - 10);
        ctx.restore();
      }
    }
  }

  function drawWaterChannel() {
    ctx.save();
    const waterY = Physics.WORLD_H - 46;
    const grad = ctx.createLinearGradient(0, waterY, 0, Physics.WORLD_H);
    grad.addColorStop(0, "rgba(14, 116, 144, 0.28)");
    grad.addColorStop(1, "rgba(8, 47, 73, 0.65)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, Physics.WORLD_H);
    for (let x = 0; x <= Physics.WORLD_W; x += 24) {
      const wave = Math.sin(x * 0.03 + animTime * 3.2) * 4;
      ctx.lineTo(x, waterY + wave);
    }
    ctx.lineTo(Physics.WORLD_W, Physics.WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Shimmering water surface line
    ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= Physics.WORLD_W; x += 24) {
      const wave = Math.sin(x * 0.03 + animTime * 3.2) * 4;
      if (x === 0) ctx.moveTo(x, waterY + wave);
      else ctx.lineTo(x, waterY + wave);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawVibratingStrings() {
    if (!state.strings) return;
    for (let i = 0; i < state.strings.length; i++) {
      const str = state.strings[i];
      const isSel = selectedEnv && selectedEnv.type === "string" && selectedEnv.index === i;
      const tension = str.tension || 1.0;
      const freq = str.freq || 330;

      if (str._amp > 0.1) {
        str._phase += 0.45 * tension;
        str._amp *= 0.94;
      } else {
        str._amp = 0;
      }

      const midX = (str.x1 + str.x2) / 2;
      const midY = (str.y1 + str.y2) / 2;
      const dx = str.x2 - str.x1;
      const dy = str.y2 - str.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const vib = Math.sin(str._phase) * str._amp;

      ctx.save();
      ctx.strokeStyle = isSel ? "#38bdf8" : str._amp > 0.5 ? "#7dd3fc" : "rgba(148, 163, 184, 0.65)";
      ctx.lineWidth = isSel || str._amp > 0.5 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(str.x1, str.y1);
      ctx.quadraticCurveTo(midX + nx * vib, midY + ny * vib, str.x2, str.y2);
      ctx.stroke();

      // Adjustable measurement markers (tick marks every 30px)
      ctx.strokeStyle = isSel ? "rgba(56, 189, 248, 0.65)" : "rgba(148, 163, 184, 0.3)";
      ctx.lineWidth = 1;
      const steps = Math.floor(len / 30);
      for (let s = 1; s < steps; s++) {
        const t = (s * 30) / len;
        const px = str.x1 + dx * t;
        const py = str.y1 + dy * t;
        ctx.beginPath();
        ctx.moveTo(px - nx * 4, py - ny * 4);
        ctx.lineTo(px + nx * 4, py + ny * 4);
        ctx.stroke();
      }

      // Interactive endpoints
      for (const [ex, ey, endIdx] of [[str.x1, str.y1, 1], [str.x2, str.y2, 2]]) {
        const activeEnd = isSel && selectedEnv.end === endIdx;
        ctx.fillStyle = activeEnd ? "#f59e0b" : isSel ? "#38bdf8" : "#64748b";
        ctx.beginPath();
        ctx.arc(ex, ey, isSel ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Measurement readout badge when selected or vibrating
      if (isSel || str._amp > 0.5) {
        const label = `L:${Math.round(len)}px | ${Math.round(freq * tension)}Hz | T:${tension.toFixed(1)}x`;
        ctx.font = "600 11px Inter, sans-serif";
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.beginPath();
        ctx.roundRect(midX - tw / 2, midY - 24, tw, 18, 4);
        ctx.fill();
        ctx.fillStyle = "#7dd3fc";
        ctx.textAlign = "center";
        ctx.fillText(label, midX, midY - 11);
      }

      ctx.restore();
    }
  }

  function drawDriftingFog() {
    ctx.save();
    const fogMult = state.level.fogSpeed || 1;
    for (let i = 0; i < 3; i++) {
      const x = ((animTime * (14 + i * 7) * fogMult + i * 320) % (Physics.WORLD_W + 400)) - 200;
      const y = 140 + i * 165;
      const grad = ctx.createRadialGradient(x, y, 20, x, y, 220);
      grad.addColorStop(0, "rgba(148, 163, 184, 0.09)");
      grad.addColorStop(1, "rgba(148, 163, 184, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, 220, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Rendering
  function drawGrid() {
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    const step = 40;
    ctx.beginPath();
    for (let x = step; x < Physics.WORLD_W; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, Physics.WORLD_H);
    }
    for (let y = step; y < Physics.WORLD_H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(Physics.WORLD_W, y);
    }
    ctx.stroke();
  }

  function drawBoostZones() {
    for (const z of state.boostZones) {
      ctx.save();
      ctx.translate(z.x, z.y);
      const grad = ctx.createLinearGradient(0, z.h / 2, 0, -z.h / 2);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.05)");
      grad.addColorStop(0.5, "rgba(56, 189, 248, 0.18)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0.05)");
      ctx.fillStyle = grad;
      ctx.fillRect(-z.w / 2, -z.h / 2, z.w, z.h);

      ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(-z.w / 2, -z.h / 2, z.w, z.h);
      ctx.setLineDash([]);

      // Animated upward chevrons
      ctx.strokeStyle = "rgba(125, 211, 252, 0.55)";
      ctx.lineWidth = 2;
      const offset = (animTime * 80) % 40;
      for (let y = z.h / 2 - 20 - offset; y > -z.h / 2 + 10; y -= 40) {
        ctx.beginPath();
        ctx.moveTo(-14, y + 8);
        ctx.lineTo(0, y - 4);
        ctx.lineTo(14, y + 8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawBox(box, fill, stroke) {
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.rotate(box.angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-box.w / 2, -box.h / 2, box.w, box.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(x, y, r, collected) {
    if (collected) return;
    const bob = Math.sin(animTime * 3 + x) * 3;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = "#f59e0b";
    ctx.shadowColor = "rgba(245, 158, 11, 0.7)";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * (r * 0.45), Math.sin(a2) * (r * 0.45));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawGoal() {
    const g = state.goal;
    ctx.save();
    if (state.level.changingTargetVisibility) {
      ctx.globalAlpha = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(animTime * 2.2));
    }
    ctx.translate(g.x, g.y);

    // Outer glow
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, g.r + 12);
    grad.addColorStop(0, "rgba(16, 185, 129, 0.65)");
    grad.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, g.r + 12, 0, Math.PI * 2);
    ctx.fill();

    // Rotating ring
    ctx.rotate(animTime * 1.8);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, g.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner core
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(0, 0, g.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    const scaleX = canvas.width / Physics.WORLD_W;
    const scaleY = canvas.height / Physics.WORLD_H;

    ctx.save();
    ctx.scale(scaleX, scaleY);
    ctx.clearRect(0, 0, Physics.WORLD_W, Physics.WORLD_H);

    drawGrid();
    drawIndustrialMachinery();
    drawFlywheels();
    drawWaterChannel();
    drawBoostZones();
    drawVibratingStrings();

    // Static walls
    for (const w of state.walls) {
      drawBox(w, "#334155", "#64748b");
    }

    // Movable bridges
    if (state.bridges) {
      for (let i = 0; i < state.bridges.length; i++) {
        const br = state.bridges[i];
        const isSel = selectedEnv && selectedEnv.type === "bridge" && selectedEnv.index === i;
        drawBox(br, "#475569", isSel ? "#38bdf8" : "#f59e0b");
      }
    }

    // Animated Flywheel-Coil Monochord Assemblies
    if (state.monochords) {
      for (let i = 0; i < state.monochords.length; i++) {
        const mc = state.monochords[i];
        const isSel = selectedEnv && selectedEnv.type === "monochord" && selectedEnv.index === i;
        if (mc._amp > 0.1) { mc._phase += 0.55; mc._amp *= 0.93; } else { mc._amp = 0; }
        mc._fwAngle = (mc._fwAngle || 0) + 0.04 + mc._amp * 0.015;

        // Main resonant chassis
        drawBox(mc, "#451a03", isSel ? "#38bdf8" : "#d97706");

        ctx.save();
        ctx.translate(mc.x, mc.y);
        ctx.rotate(mc.angle);

        const halfW = mc.w / 2;
        const halfH = mc.h / 2;

        // 1. Rotating Flywheel on left end
        const fwX = -halfW + 16;
        const fwY = -halfH - 2;
        ctx.save();
        ctx.translate(fwX, fwY);
        ctx.rotate(mc._fwAngle);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
        for (let s = 0; s < 4; s++) {
          const a = (s * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
          ctx.stroke();
        }
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. Magnetic Coil under the string
        const coilW = 30;
        const coilH = 10;
        ctx.fillStyle = "#b45309";
        ctx.fillRect(-coilW / 2, -halfH - coilH + 2, coilW, coilH);
        ctx.strokeStyle = mc._amp > 0.5 ? "#38bdf8" : "#f59e0b";
        ctx.lineWidth = 1.2;
        for (let wx = -coilW / 2 + 4; wx < coilW / 2; wx += 5) {
          ctx.beginPath();
          ctx.moveTo(wx, -halfH - coilH + 2);
          ctx.lineTo(wx, -halfH + 2);
          ctx.stroke();
        }

        // 3. Movable Bridge Support (positioned by bridgeRatio)
        const ratio = mc.bridgeRatio ?? 0.5;
        const target = mc.targetRatio ?? 0.5;
        const isExact = Math.abs(ratio - target) <= 0.03;
        const strStart = -halfW + 16;
        const strEnd = halfW - 10;
        const bridgeX = strStart + (strEnd - strStart) * ratio;

        // Measurement tick marks along the monochord (1/4, 1/3, 1/2, 2/3, 3/4)
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1;
        for (const tick of [0.25, 0.333, 0.5, 0.667, 0.75]) {
          const tx = strStart + (strEnd - strStart) * tick;
          ctx.beginPath();
          ctx.moveTo(tx, -halfH);
          ctx.lineTo(tx, -halfH + 5);
          ctx.stroke();
        }

        ctx.fillStyle = isExact ? "#10b981" : "#f59e0b";
        ctx.beginPath();
        ctx.moveTo(bridgeX - 7, -halfH);
        ctx.lineTo(bridgeX + 7, -halfH);
        ctx.lineTo(bridgeX, -halfH - 10);
        ctx.closePath();
        ctx.fill();

        // 4. Vibrating String
        ctx.strokeStyle = isExact ? "#34d399" : mc._amp > 0.5 ? "#7dd3fc" : "#fde68a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fwX, -halfH - 8);
        ctx.quadraticCurveTo(0, -halfH - 8 + Math.sin(mc._phase) * mc._amp, halfW - 10, -halfH - 8);
        ctx.stroke();

        // Ratio readout badge
        if (isSel || isExact) {
          const badge = isExact
            ? `Ratio ${ratio.toFixed(2)} (${mc.targetLabel || "1:2"}) ✓`
            : `Target ${mc.targetLabel || "1:2"} (${target.toFixed(2)}) | Now: ${ratio.toFixed(2)} [Z/X]`;
          ctx.font = "600 10px Inter, sans-serif";
          ctx.fillStyle = isExact ? "#34d399" : "#fbbf24";
          ctx.textAlign = "center";
          ctx.fillText(badge, 0, -halfH - 18);
        }

        // 5. Mechanical Indicator (gauge dial + needle + status LED)
        const gaugeX = halfW - 18;
        const gaugeY = 0;
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(gaugeX, gaugeY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.stroke();

        const needleAng = -Math.PI * 0.75 + (mc._amp / 12) * Math.PI * 0.9 + Math.sin(animTime * 3) * 0.12;
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gaugeX, gaugeY);
        ctx.lineTo(gaugeX + Math.cos(needleAng) * 5.5, gaugeY + Math.sin(needleAng) * 5.5);
        ctx.stroke();

        // Status LED
        ctx.fillStyle = mc._amp > 0.5 ? "#38bdf8" : "#10b981";
        ctx.beginPath();
        ctx.arc(-halfW + 14, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    // Hazards
    for (const h of state.hazards) {
      ctx.save();
      ctx.shadowColor = "rgba(244, 63, 94, 0.6)";
      ctx.shadowBlur = 12;
      drawBox(h, "#be123c", "#fb7185");
      ctx.restore();
    }

    // Placed items
    for (const item of state.placedItems) {
      const isSelected = item.id === selectedId && state.status === "editing";
      if (item._flash > 0) item._flash = Math.max(0, item._flash - 0.06);

      if (item.kind === "plank") {
        drawBox(item, item._flash > 0 ? "#60a5fa" : "#1e3a8a", isSelected ? "#38bdf8" : "#60a5fa");
      } else if (item.kind === "bouncyPlank") {
        drawBox(item, item._flash > 0 ? "#a78bfa" : "#5b21b6", isSelected ? "#38bdf8" : "#c084fc");
      } else if (item.kind === "bumper") {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.fillStyle = item._flash > 0 ? "#fde047" : "#d97706";
        ctx.strokeStyle = isSelected ? "#38bdf8" : "#fbbf24";
        ctx.lineWidth = isSelected ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, item.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Rotation handle for selected plank
      if (isSelected && item.kind !== "bumper") {
        const handle = getRotationHandlePos(item);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.6)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y);
        ctx.lineTo(handle.x, handle.y);
        ctx.stroke();

        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(handle.x, handle.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stars
    for (const s of state.stars) {
      drawStar(s.x, s.y, 13, s.collected);
    }

    // Goal
    drawGoal();

    // Ball trail
    if (trail.length > 1) {
      for (let i = 0; i < trail.length; i++) {
        const t = trail[i];
        const alpha = (i / trail.length) * 0.45;
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, state.ball.r * (i / trail.length) * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ball
    const b = state.ball;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.shadowColor = "rgba(56, 189, 248, 0.85)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(-4, -4, b.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawDriftingFog();

    // Countdown Timer Display
    if (state.timeLeft !== null) {
      ctx.save();
      ctx.font = "700 14px Inter, sans-serif";
      ctx.fillStyle = state.timeLeft <= 15 ? "#f43f5e" : "#e2e8f0";
      ctx.textAlign = "right";
      ctx.fillText(`⏱ ${Math.ceil(state.timeLeft)}s`, Physics.WORLD_W - 20, 48);
      ctx.restore();
    }

    // Sudden Backspin Torque Spike Warning Indicator
    if (torqueWarning > 0) {
      ctx.save();
      const pulse = 0.55 + Math.sin(animTime * 18) * 0.45;
      ctx.fillStyle = `rgba(244, 63, 94, ${0.18 * pulse})`;
      ctx.fillRect(0, 0, Physics.WORLD_W, Physics.WORLD_H);
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.beginPath();
      ctx.roundRect(Physics.WORLD_W / 2 - 165, 42, 330, 30, 8);
      ctx.fill();
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#fda4af";
      ctx.font = "700 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`⚠ BACKSPIN TORQUE SPIKE IN ${torqueWarning.toFixed(1)}s — REPOSITION!`, Physics.WORLD_W / 2, 61);
      ctx.restore();
    }

    ctx.restore();
  }

  // Main Loop
  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_DT = 1 / 60;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    animTime += dt;

    // Countdown Timer
    if (state && state.timeLeft !== null && (state.status === "editing" || state.status === "running")) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.status = "failed";
        state.failReason = "Time's up!";
        SoundFX.shatter();
        updateHUD();
        showResultModal(false);
      }
    }

    // Sudden Backspin Torque Spike Scheduler (disabled in Level 1 for calm practice)
    if (state && state.level.id > 1 && (state.status === "editing" || state.status === "running")) {
      torqueTimer -= dt;
      if (torqueTimer <= 1.6 && torqueTimer > 0) {
        torqueWarning = torqueTimer;
      } else if (torqueTimer <= 0) {
        torqueWarning = 0;
        torqueTimer = 8.5 + Math.random() * 3.5;
        // Apply sudden backspin torque to flywheels & shift monochord bridges
        const tMult = state.level.torqueMultiplier || 1;
        if (state.flywheels) {
          for (const fw of state.flywheels) {
            fw.angularVel = (fw.angularVel ?? 1.5) - 6.5 * tMult;
          }
        }
        if (state.monochords) {
          for (const mc of state.monochords) {
            const shift = (Math.random() > 0.5 ? 1 : -1) * 0.14;
            mc.bridgeRatio = Math.max(0.15, Math.min(0.85, (mc.bridgeRatio ?? 0.5) + shift));
            mc._amp = 10;
            mc._phase = 0;
          }
        }
        SoundFX.shatter();
      }
    }

    if (state && state.status === "running") {
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        Physics.step(state, FIXED_DT);
        accumulator -= FIXED_DT;
        if (state.status !== "running") break;
      }

      trail.push({ x: state.ball.x, y: state.ball.y });
      if (trail.length > 20) trail.shift();

      if (state.status === "won") {
        updateHUD();
        showResultModal(true);
      } else if (state.status === "failed") {
        updateHUD();
        showResultModal(false);
      }
    }

    if (state) render();
    requestAnimationFrame(loop);
  }

  // Initialize Level 1
  loadLevel(0, false);
  requestAnimationFrame(loop);
})();
