(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const WIDTH = 960;
  const HEIGHT = 540;
  const FLOOR_Y = 420;
  const GROUND_Y = 500;
  const PLAYER_WIDTH = 38;
  const PLAYER_HEIGHT = 78;
  const MOVE_ACCELERATION = 1900;
  const AIR_ACCELERATION = 1100;
  const MAX_RUN_SPEED = 300;
  const FRICTION = 2100;
  const AIR_FRICTION = 700;
  const GRAVITY = 1500;
  const JUMP_HOLD_GRAVITY = 1050;
  const JUMP_RELEASE_MULTIPLIER = 0.45;
  const JUMP_VELOCITY = -650;
  const JUMP_KEYS = new Set(["ArrowUp", "w", " "]);
  const GAME_STATES = Object.freeze({
    INTRO: "INTRO",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    BOOK_COLLECTED: "BOOK_COLLECTED",
    LEVEL_COMPLETED: "LEVEL_COMPLETED",
    GAME_OVER: "GAME_OVER",
  });
  const BOOK_COLLECTED_DURATION = 0.65;
  const AUDIO_MUTE_BOUNDS = { left: 608, right: 640, top: 32, bottom: 54 };
  const AUDIO_SLIDER_BOUNDS = { left: 650, right: 722, top: 35, bottom: 49 };
  const ROUND_LENGTH = 60;
  const MOVE_WARNING_DURATION = 1.5;

  const bookColors = ["#b44b39", "#d4a348", "#496e64", "#405c7b", "#8d5b79"];
  const collectibleBooks = [
    { id: "red-atlas", label: "Red Atlas", shortLabel: "ATLAS", x: 185, y: 382, color: "#b44b39", phase: 0, collected: false },
    { id: "green-ledger", label: "Green Ledger", shortLabel: "LEDGER", x: 430, y: 337, color: "#496e64", phase: 2.1, requiredSwitchId: "west-switch", collected: false },
    { id: "golden-volume", label: "Golden Volume", shortLabel: "GOLD", x: 900, y: 182, color: "#d4a348", phase: 4.2, requiredSwitchId: "east-switch", collected: false },
  ];
  const REQUIRED_BOOKS = collectibleBooks.length;
  const collectedBookIds = new Set();
  const decorativeElements = [
    { type: "wall" },
    { ...createBookcase(28, 54, 904, 2, 52, 1), solid: false },
    createBookcase(35, 198, 520, 1, 52, 4),
    createBookcase(600, 198, 40, 1, 52, 7),
    { type: "clock", x: 480, y: 33, radius: 22 },
    { type: "portrait", x: 76, y: 267, width: 68, height: 83 },
    { type: "wallLamp", x: 789, y: 256 },
    { type: "ladder", x: 754, y: 116, height: 169 },
    { type: "floorTiles" },
    { type: "rug", x: 280, y: 452, width: 400, height: 68 },
  ];
  const middleMovableShelf = createMovableBookcase(480, 345, 50, 34, 13, [480, 650], 0, 0, 30, true);
  const lowerRightMovableShelf = createMovableBookcase(520, 438, 60, 50, 6, [520, 760], 3.5, 2.5, 42);
  const lowerLeftMovableShelf = createMovableBookcase(80, 445, 90, 43, 9, [80, 210], 6, 3, 36);
  [middleMovableShelf, lowerLeftMovableShelf].forEach((shelf) => {
    shelf.switchControlled = true;
    shelf.switchTargetX = shelf.x;
    shelf.switchMoving = false;
    shelf.switchVelocity = 0;
    shelf.switchAcceleration = 180;
    shelf.switchTrailTimer = 0;
  });
  const leftPlatformRoutes = [
    [{ x: 40, y: 368 }, { x: 160, y: 368 }],
    [{ x: 160, y: 368 }, { x: 280, y: 344 }],
  ];
  const rightPlatformRoutes = [
    [{ x: 790, y: 286 }, { x: 790, y: 200 }],
    [{ x: 790, y: 200 }, { x: 790, y: 140 }],
  ];
  const leftMovingPlatform = createMovingPlatform(90, 14, leftPlatformRoutes[0], 2.5, 2.5, 78, 260);
  const rightMovingPlatform = createMovingPlatform(50, 14, rightPlatformRoutes[0], 4, 2.5, 64, 240);
  const puzzleSwitches = [
    {
      type: "switch",
      id: "west-switch",
      label: "WEST LEVER",
      x: 330,
      y: 454,
      state: "idle",
      requiredBookCount: 1,
      requiredBookLabel: "Red Atlas",
      shelf: lowerLeftMovableShelf,
      shelfPositions: [80, 210],
      platform: leftMovingPlatform,
      platformRoutes: leftPlatformRoutes,
    },
    {
      type: "switch",
      id: "east-switch",
      label: "EAST LEVER",
      x: 640,
      y: 454,
      state: "idle",
      requiredBookCount: 2,
      requiredBookLabel: "Green Ledger",
      shelf: middleMovableShelf,
      shelfPositions: [480, 650],
      platform: rightMovingPlatform,
      platformRoutes: rightPlatformRoutes,
    },
  ];
  const interactiveElements = [
    ...puzzleSwitches,
    { type: "platform", x: 110, y: 400, width: 150, height: 18 },
    { type: "platform", x: 390, y: 365, width: 80, height: 18 },
    { type: "platform", x: 875, y: 200, width: 50, height: 18 },
    leftMovingPlatform,
    rightMovingPlatform,
    createRotatingBookshelf(265, 345, 100, 46, 12, [0, Math.PI / 2], 3, 2.5, 1.25, 2.2),
    {
      type: "pathway",
      x: 260,
      y: 400,
      width: 130,
      height: 14,
      sourceShelf: lowerLeftMovableShelf,
      activeShelfX: 210,
      state: "inactive",
    },
    {
      type: "pathway",
      x: 700,
      y: 345,
      width: 90,
      height: 14,
      sourceShelf: middleMovableShelf,
      activeShelfX: 650,
      state: "inactive",
    },
    middleMovableShelf,
    lowerRightMovableShelf,
    lowerLeftMovableShelf,
    { type: "obstacle", x: 300, y: 476, width: 42, height: 24 },
    { type: "obstacle", x: 840, y: 472, width: 46, height: 28 },
    { type: "exit", x: 846, y: 278, width: 74, height: 142, open: false, locked: true },
  ];
  const exitDoor = interactiveElements.find((element) => element.type === "exit");
  const movingHazards = [
    {
      ...createMovingHazard("cart", 355, 466, 48, 34, [355, 460], 78, 210),
      patternRoutes: [
        [355, 460],
        [460, 355],
        [370, 445, 400],
        [445, 370, 430],
      ],
      pendingRoute: null,
      warningActive: false,
      warningTimer: 0,
    },
    {
      ...createMovingHazard("shelfBlocker", 700, 285, 42, 60, [700, 730], 42, 170),
      patternRoutes: [
        [700, 730],
        [730, 700],
        [700, 718, 690],
        [718, 690, 730],
      ],
      pendingRoute: null,
      warningActive: false,
      warningTimer: 0,
    },
  ];
  const fallingBooks = [];
  const keys = new Set();
  const items = [];
  const particles = [];
  const playerTrail = [];
  let gameState = GAME_STATES.INTRO;
  let stateTimer = 0;
  let uiTransitionAlpha = 1;
  let screenFlash = 0;
  let trailEmissionTimer = 0;
  let audioContext = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let musicStarted = false;
  let audioMuted = false;
  let audioVolume = 0.38;
  let adjustingVolume = false;
  let completionTime = 0;
  let completionScore = 0;
  let completionBooks = 0;
  let completionLives = 0;
  let score = 0;
  let lives = 3;
  let timeLeft = ROUND_LENGTH;
  let spawnClock = 0;
  let fallingBookClock = 1.4;
  let elapsed = 0;
  let previousTime = 0;
  let pointerX = null;
  let leftThroughExit = false;
  let lastCollectedBookLabel = "";
  let wrongOrderFeedback = 0;
  let wrongBookId = null;
  const player = {
    x: WIDTH / 2,
    y: GROUND_Y - PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
    onGround: true,
    jumpReady: true,
    carriedByPlatform: null,
    facing: 1,
    state: "idle",
    animTime: 0,
    invulnerabilityTime: 0,
    damageFlash: 0,
  };

  function transitionTo(nextState, duration) {
    if (gameState === nextState) return;
    gameState = nextState;
    stateTimer = duration || 0;
    uiTransitionAlpha = 0;
    if (nextState !== GAME_STATES.PLAYING) {
      keys.clear();
      pointerX = null;
    }
    if (musicGain && audioContext) {
      const target = nextState === GAME_STATES.PAUSED ? 0 : 0.18;
      musicGain.gain.setTargetAtTime(target, audioContext.currentTime, 0.12);
    }
  }

  function initializeAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioContext) {
      audioContext = new AudioContextClass();
      masterGain = audioContext.createGain();
      musicGain = audioContext.createGain();
      sfxGain = audioContext.createGain();
      masterGain.gain.value = audioMuted ? 0 : audioVolume;
      musicGain.gain.value = 0.18;
      sfxGain.gain.value = 0.65;
      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(audioContext.destination);
    }
    if (audioContext.state === "suspended") audioContext.resume();
    if (musicStarted) return;
    const notes = [110, 164.81, 220];
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const noteGain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      noteGain.gain.value = index === 0 ? 0.17 : 0.07;
      oscillator.connect(noteGain);
      noteGain.connect(musicGain);
      oscillator.start();
    });
    musicStarted = true;
  }

  function updateAudioOutput() {
    if (!audioContext || !masterGain) return;
    masterGain.gain.setTargetAtTime(
      audioMuted ? 0 : audioVolume,
      audioContext.currentTime,
      0.04
    );
  }

  function playSound(effect) {
    if (!audioContext || !sfxGain || audioMuted) return;
    const sounds = {
      jump: [300, 470, 0.12, 0.12],
      land: [145, 85, 0.11, 0.14],
      book: [520, 920, 0.24, 0.16],
      switch: [260, 520, 0.18, 0.14],
      shelf: [120, 72, 0.34, 0.18],
      hit: [180, 62, 0.24, 0.22],
      complete: [440, 880, 0.55, 0.2],
    };
    const sound = sounds[effect];
    if (!sound) return;
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = effect === "hit" || effect === "shelf" ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(sound[0], now);
    oscillator.frequency.exponentialRampToValueAtTime(sound[1], now + sound[2]);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(sound[3], now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + sound[2]);
    oscillator.connect(gain);
    gain.connect(sfxGain);
    oscillator.start(now);
    oscillator.stop(now + sound[2] + 0.02);
  }

  function adjustAudioAt(x) {
    audioVolume = Math.max(0, Math.min(1, (x - AUDIO_SLIDER_BOUNDS.left) / (
      AUDIO_SLIDER_BOUNDS.right - AUDIO_SLIDER_BOUNDS.left
    )));
    updateAudioOutput();
  }

  function handleAudioControl(point) {
    if (point.x >= AUDIO_MUTE_BOUNDS.left && point.x <= AUDIO_MUTE_BOUNDS.right
      && point.y >= AUDIO_MUTE_BOUNDS.top && point.y <= AUDIO_MUTE_BOUNDS.bottom) {
      initializeAudio();
      audioMuted = !audioMuted;
      updateAudioOutput();
      return true;
    }
    if (point.x >= AUDIO_SLIDER_BOUNDS.left && point.x <= AUDIO_SLIDER_BOUNDS.right
      && point.y >= AUDIO_SLIDER_BOUNDS.top && point.y <= AUDIO_SLIDER_BOUNDS.bottom) {
      initializeAudio();
      adjustingVolume = true;
      adjustAudioAt(point.x);
      return true;
    }
    return false;
  }

  function spawnParticles(x, y, count, colors, speed, life) {
    for (let index = 0; index < count && particles.length < 120; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.65);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - speed * 0.2,
        life: life * (0.65 + Math.random() * 0.35),
        maxLife: life,
        size: 2 + Math.random() * 3,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  function updateParticles(delta) {
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.life -= delta;
      if (particle.life <= 0) {
        particles.splice(index, 1);
        continue;
      }
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 360 * delta;
      particle.vx *= Math.max(0, 1 - delta * 1.4);
    }
  }

  function updatePlayerTrail(delta) {
    trailEmissionTimer = Math.max(0, trailEmissionTimer - delta);
    for (let index = playerTrail.length - 1; index >= 0; index -= 1) {
      playerTrail[index].life -= delta;
      if (playerTrail[index].life <= 0) playerTrail.splice(index, 1);
    }
    if (gameState !== GAME_STATES.PLAYING
      || trailEmissionTimer > 0
      || (Math.abs(player.vx) < 120 && Math.abs(player.vy) < 280)) return;
    playerTrail.push({
      x: player.x - player.vx * 0.035,
      y: player.y + PLAYER_HEIGHT * 0.55 - player.vy * 0.035,
      life: 0.22,
      maxLife: 0.22,
      size: 2 + Math.min(3, Math.abs(player.vx) / 120),
    });
    if (playerTrail.length > 28) playerTrail.shift();
    trailEmissionTimer = 0.045;
  }

  function drawEffects() {
    ctx.save();
    playerTrail.forEach((trail) => {
      ctx.globalAlpha = Math.max(0, trail.life / trail.maxLife) * 0.24;
      ctx.fillStyle = "#9bcbb7";
      ctx.beginPath();
      ctx.ellipse(trail.x, trail.y, trail.size * 1.8, trail.size, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function roundedRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawTargetIndicator(x, y, book, order) {
    const collected = book.collected && collectedBookIds.has(book.id);
    ctx.fillStyle = collected ? book.color : "rgba(15, 11, 9, 0.8)";
    roundedRect(x, y, 12, 12, 3);
    ctx.fill();
    ctx.strokeStyle = book.color;
    ctx.lineWidth = 1.5;
    roundedRect(x, y, 12, 12, 3);
    ctx.stroke();
    if (collected) {
      ctx.strokeStyle = "#fff0ce";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 6);
      ctx.lineTo(x + 5, y + 9);
      ctx.lineTo(x + 10, y + 3);
      ctx.stroke();
    }
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 9px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(`${order + 1} ${book.shortLabel}`, x + 15, y + 10);
  }

  function makeAABB(x, y, width, height) {
    return { left: x, right: x + width, top: y, bottom: y + height };
  }

  function intersectsAABB(first, second) {
    return first.left < second.x + second.width
      && first.right > second.x
      && first.top < second.y + second.height
      && first.bottom > second.y;
  }

  function playerAABB() {
    return {
      left: player.x - PLAYER_WIDTH / 2,
      right: player.x + PLAYER_WIDTH / 2,
      top: player.y,
      bottom: player.y + PLAYER_HEIGHT,
    };
  }

  function updatePathwayStates() {
    interactiveElements.forEach((element) => {
      if (element.type !== "pathway") return;
      element.state = Math.abs(element.sourceShelf.x - element.activeShelfX) <= 8
        ? "active"
        : "inactive";
    });
  }

  function updateSwitchControlledShelves(delta) {
    const solids = getSolidObjects();
    interactiveElements.forEach((shelf) => {
      if (shelf.type !== "movableShelf" || !shelf.switchControlled || !shelf.switchMoving) return;
      const distance = shelf.switchTargetX - shelf.x;
      if (Math.abs(distance) < 0.5) {
        shelf.x = shelf.switchTargetX;
        shelf.switchMoving = false;
        shelf.switchVelocity = 0;
        updatePathwayStates();
        playSound("shelf");
        scheduleHazardPattern();
        return;
      }
      const next = advancePlatformAxis(
        shelf.x,
        shelf.switchTargetX,
        shelf.switchVelocity,
        shelf.autoSpeed,
        shelf.switchAcceleration,
        delta
      );
      if (!tryMoveShelfAutomatically(shelf, next.position - shelf.x, solids)) {
        shelf.switchVelocity = 0;
        return;
      }
      shelf.switchVelocity = next.velocity;
      shelf.switchTrailTimer = Math.max(0, shelf.switchTrailTimer - delta);
      if (shelf.switchTrailTimer === 0) {
        spawnParticles(shelf.x + shelf.width / 2, shelf.y + shelf.height, 2, ["#c08b52", "#d4a348"], 34, 0.24);
        shelf.switchTrailTimer = 0.12;
      }
      if (Math.abs(shelf.switchTargetX - shelf.x) < 0.5) {
        shelf.x = shelf.switchTargetX;
        shelf.switchMoving = false;
        shelf.switchVelocity = 0;
        updatePathwayStates();
        playSound("shelf");
        scheduleHazardPattern();
      }
    });
  }

  function getSolidObjects() {
    updatePathwayStates();
    const solids = decorativeElements
      .filter((element) => (element.type === "bookcase" || element.type === "ladder")
        && element.solid !== false)
      .map((element) => ({
        type: element.type,
        x: element.type === "ladder" ? element.x - 8 : element.x,
        y: element.y,
        width: element.type === "ladder" ? 39 : element.width,
        height: element.type === "ladder"
          ? element.height
          : element.rows.length * (element.rowHeight + 12),
      }));

    interactiveElements.forEach((element) => {
      if (element.type === "pathway") {
        if (element.state === "active") {
          solids.push({
            type: "pathway",
            x: element.x,
            y: element.y,
            width: element.width,
            height: element.height,
            oneWayTop: true,
            noHorizontal: true,
          });
        }
      } else if (element.type === "platform") {
        // Platforms block from above so the player can jump through their undersides.
        solids.push({ ...element, oneWayTop: true, noHorizontal: true });
      } else if (element.type === "movingPlatform") {
        solids.push(element);
      } else if (element.type === "rotatingShelf") {
        solids.push({ ...getRotatingShelfBounds(element), type: "rotatingShelf", source: element });
      } else if (element.type === "obstacle") {
        solids.push({ ...element, oneWayTop: true });
      } else if (element.type === "movableShelf") {
        solids.push(element);
      } else if (element.type === "exit" && !element.open) {
        solids.push(element);
      }
    });
    movingHazards.forEach((hazard) => solids.push(hazard));

    solids.push(
      { type: "wall", x: -64, y: -HEIGHT, width: 64, height: HEIGHT * 3 },
      { type: "wall", x: WIDTH, y: -HEIGHT, width: 64, height: HEIGHT * 3 },
      { type: "wall", x: 0, y: -64, width: WIDTH, height: 64 }
    );
    return solids;
  }

  function createMovableBookcase(x, y, width, rowHeight, seed, positions, initialDelay, interval, speed, manualOnly) {
    const section = createBookcase(x, y, width, 1, rowHeight, seed);
    return {
      ...section,
      type: "movableShelf",
      mobility: "movable",
      height: rowHeight + 12,
      autoPositions: positions,
      autoTargetIndex: 1,
      autoWait: initialDelay,
      autoInitialDelay: initialDelay,
      autoInterval: interval,
      autoSpeed: speed,
      autoMoving: false,
      warningActive: false,
      warningTimer: 0,
      manualOnly: Boolean(manualOnly),
      manualMoveReady: false,
    };
  }

  function createBookcase(x, y, width, rowCount, rowHeight, seed) {
    const rows = [];
    for (let row = 0; row < rowCount; row += 1) {
      const shelfY = y + row * (rowHeight + 12) + rowHeight;
      const books = [];
      let bookX = x + 12;
      let index = 0;
      while (bookX < x + width - 14) {
        const bookWidth = 17 + ((seed * 7 + row * 5 + index * 11) % 13);
        const bookHeight = 32 + ((seed * 3 + row * 9 + index * 7) % (rowHeight - 30));
        books.push({
          x: bookX,
          y: shelfY - bookHeight,
          width: bookWidth,
          height: bookHeight,
          color: bookColors[(seed + row + index) % bookColors.length],
        });
        bookX += bookWidth + 3;
        index += 1;
      }
      rows.push({ shelfY, books });
    }
    return { type: "bookcase", mobility: "static", x, y, width, rowHeight, rows };
  }

  function createMovingPlatform(width, height, route, initialDelay, interval, speed, acceleration) {
    return {
      type: "movingPlatform",
      x: route[0].x,
      y: route[0].y,
      width,
      height,
      route,
      routeIndex: 1,
      targetX: route[1].x,
      targetY: route[1].y,
      vx: 0,
      vy: 0,
      autoWait: initialDelay,
      autoInitialDelay: initialDelay,
      autoInterval: interval,
      autoSpeed: speed,
      autoAcceleration: acceleration,
      autoMoving: false,
      warningActive: false,
      warningTimer: 0,
      oneWayTop: true,
      noHorizontal: true,
    };
  }

  function createMovingHazard(kind, x, y, width, height, route, speed, acceleration) {
    return {
      type: "movingHazard",
      kind,
      x,
      y,
      width,
      height,
      route,
      targetIndex: 1,
      targetX: route[1],
      vx: 0,
      speed,
      acceleration,
    };
  }

  function createRotatingBookshelf(x, y, width, height, seed, orientations, initialDelay, interval, speed, acceleration) {
    const shelf = createBookcase(-width / 2, -height / 2, width, 1, height - 12, seed);
    return {
      ...shelf,
      type: "rotatingShelf",
      x,
      y,
      height,
      angle: orientations[0],
      orientations,
      orientationIndex: 0,
      targetOrientationIndex: 1,
      targetAngle: orientations[1],
      angularVelocity: 0,
      rotationWait: initialDelay,
      rotationInitialDelay: initialDelay,
      rotationInterval: interval,
      rotationSpeed: speed,
      rotationAcceleration: acceleration,
      rotating: false,
      warningActive: false,
      warningTimer: 0,
    };
  }

  function getRotatingShelfBounds(shelf, angle) {
    const rotation = angle === undefined ? shelf.angle : angle;
    const cosine = Math.abs(Math.cos(rotation));
    const sine = Math.abs(Math.sin(rotation));
    const width = shelf.width * cosine + shelf.height * sine;
    const height = shelf.width * sine + shelf.height * cosine;
    const centerX = shelf.x + shelf.width / 2;
    const centerY = shelf.y + shelf.height / 2;
    return {
      x: centerX - width / 2,
      y: centerY - height / 2,
      width,
      height,
    };
  }

  function tryMoveShelf(shelf, amount, solids) {
    const nextX = shelf.x + amount;
    if (nextX < 0 || nextX + shelf.width > WIDTH) return false;
    if (shelf.manualOnly
      && (nextX < Math.min(...shelf.autoPositions) || nextX > Math.max(...shelf.autoPositions))) {
      return false;
    }

    const proposedBounds = makeAABB(nextX, shelf.y, shelf.width, shelf.height);
    const blocked = solids.some((other) => other !== shelf && intersectsAABB(proposedBounds, other));
    if (blocked) return false;
    shelf.x = nextX;
    updatePathwayStates();
    return true;
  }

  function tryMoveShelfAutomatically(shelf, amount, solids) {
    const nextX = shelf.x + amount;
    if (nextX < 0 || nextX + shelf.width > WIDTH) return false;

    const proposedShelf = { x: nextX, y: shelf.y, width: shelf.width, height: shelf.height };
    const proposedBounds = makeAABB(nextX, shelf.y, shelf.width, shelf.height);
    if (solids.some((other) => other !== shelf && intersectsAABB(proposedBounds, other))) return false;

    const playerBounds = playerAABB();
    const playerOnShelf = player.onGround
      && Math.abs(playerBounds.bottom - shelf.y) < 1
      && playerBounds.right > shelf.x
      && playerBounds.left < shelf.x + shelf.width;
    const nextPlayerBounds = makeAABB(
      player.x + amount - PLAYER_WIDTH / 2,
      player.y,
      PLAYER_WIDTH,
      PLAYER_HEIGHT
    );
    if (nextPlayerBounds.left < 0 || nextPlayerBounds.right > WIDTH) return false;
    if (!playerOnShelf && intersectsAABB(nextPlayerBounds, proposedShelf)) return false;
    if (playerOnShelf && solids.some((other) => other !== shelf && intersectsAABB(nextPlayerBounds, other))) {
      return false;
    }

    shelf.x = nextX;
    if (playerOnShelf) player.x += amount;
    updatePathwayStates();
    return true;
  }

  function updateAutomaticShelves(delta) {
    const solids = getSolidObjects();
    interactiveElements.forEach((shelf) => {
      if (shelf.type !== "movableShelf" || shelf.manualOnly || shelf.switchControlled) return;
      if (!prepareScheduledMovement(shelf, "autoWait", "autoMoving", delta)) return;

      const targetX = shelf.autoPositions[shelf.autoTargetIndex];
      const distance = targetX - shelf.x;
      if (Math.abs(distance) < 0.5) {
        shelf.x = targetX;
        shelf.autoMoving = false;
        shelf.autoTargetIndex = (shelf.autoTargetIndex + 1) % shelf.autoPositions.length;
        shelf.autoWait = shelf.autoInterval;
        shelf.warningActive = false;
        shelf.warningTimer = 0;
        return;
      }

      const amount = Math.sign(distance) * Math.min(Math.abs(distance), shelf.autoSpeed * delta);
      if (!tryMoveShelfAutomatically(shelf, amount, solids)) {
        shelf.autoMoving = false;
        shelf.autoWait = 0.25;
        shelf.warningActive = false;
        shelf.warningTimer = 0;
      }
    });
  }

  function prepareScheduledMovement(mover, waitKey, movingKey, delta) {
    if (mover[movingKey]) return true;
    if (mover[waitKey] > 0) {
      mover[waitKey] = Math.max(0, mover[waitKey] - delta);
      if (mover[waitKey] > 0) return false;
    }

    if (!mover.warningActive) {
      mover.warningActive = true;
      mover.warningTimer = MOVE_WARNING_DURATION;
      return false;
    }
    mover.warningTimer = Math.max(0, mover.warningTimer - delta);
    if (mover.warningTimer > 0) return false;

    mover.warningActive = false;
    mover[movingKey] = true;
    return true;
  }

  function updateManualShelfWarnings(delta) {
    interactiveElements.forEach((shelf) => {
      if (shelf.type !== "movableShelf" || !shelf.manualOnly || !shelf.warningActive) return;
      shelf.warningTimer = Math.max(0, shelf.warningTimer - delta);
      if (shelf.warningTimer === 0) {
        shelf.warningActive = false;
        shelf.manualMoveReady = true;
      }
    });
  }

  function advancePlatformAxis(position, target, velocity, speed, acceleration, delta, tolerance) {
    const distance = target - position;
    if (Math.abs(distance) < (tolerance === undefined ? 0.5 : tolerance)) {
      return { position: target, velocity: 0 };
    }

    const brakingSpeed = Math.sqrt(2 * acceleration * Math.abs(distance));
    const desiredVelocity = Math.sign(distance) * Math.min(speed, brakingSpeed);
    const velocityStep = acceleration * delta;
    const nextVelocity = velocity < desiredVelocity
      ? Math.min(desiredVelocity, velocity + velocityStep)
      : Math.max(desiredVelocity, velocity - velocityStep);
    const movement = nextVelocity * delta;
    if (Math.sign(movement) === Math.sign(distance) && Math.abs(movement) >= Math.abs(distance)) {
      return { position: target, velocity: 0 };
    }
    return { position: position + movement, velocity: nextVelocity };
  }

  function updateRotatingBookshelves(delta) {
    const solids = getSolidObjects();
    interactiveElements.forEach((shelf) => {
      if (shelf.type !== "rotatingShelf") return;
      if (!prepareScheduledMovement(shelf, "rotationWait", "rotating", delta)) return;

      const next = advancePlatformAxis(
        shelf.angle,
        shelf.targetAngle,
        shelf.angularVelocity,
        shelf.rotationSpeed,
        shelf.rotationAcceleration,
        delta,
        0.002
      );
      const proposedBounds = getRotatingShelfBounds(shelf, next.position);
      const blockedBySolid = solids.some((solid) => solid.source !== shelf
        && intersectsAABB(makeAABB(proposedBounds.x, proposedBounds.y, proposedBounds.width, proposedBounds.height), solid));
      const blockedByPlayer = intersectsAABB(playerAABB(), proposedBounds);
      if (blockedBySolid || blockedByPlayer) {
        shelf.angularVelocity = 0;
        return;
      }

      shelf.angle = next.position;
      shelf.angularVelocity = next.velocity;
      if (shelf.angle === shelf.targetAngle) {
        shelf.orientationIndex = shelf.targetOrientationIndex;
        shelf.targetOrientationIndex = (shelf.targetOrientationIndex + 1) % shelf.orientations.length;
        shelf.targetAngle = shelf.orientations[shelf.targetOrientationIndex];
        shelf.rotating = false;
        shelf.rotationWait = shelf.rotationInterval;
        shelf.warningActive = false;
        shelf.warningTimer = 0;
      }
    });
  }

  function tryMovePlatform(platform, nextX, nextY, solids) {
    if (nextX < 0 || nextX + platform.width > WIDTH || nextY < 0 || nextY + platform.height > GROUND_Y) {
      return false;
    }
    const proposedPlatform = { x: nextX, y: nextY, width: platform.width, height: platform.height };
    const proposedBounds = makeAABB(nextX, nextY, platform.width, platform.height);
    if (solids.some((other) => other !== platform && intersectsAABB(proposedBounds, other))) return false;

    const playerBounds = playerAABB();
    const playerOnPlatform = player.onGround
      && Math.abs(playerBounds.bottom - platform.y) < 1
      && playerBounds.right > platform.x
      && playerBounds.left < platform.x + platform.width;
    const deltaX = nextX - platform.x;
    const deltaY = nextY - platform.y;
    const nextPlayerBounds = makeAABB(
      player.x + deltaX - PLAYER_WIDTH / 2,
      player.y + deltaY,
      PLAYER_WIDTH,
      PLAYER_HEIGHT
    );
    if (nextPlayerBounds.left < 0 || nextPlayerBounds.right > WIDTH) return false;
    if (!playerOnPlatform && intersectsAABB(nextPlayerBounds, proposedPlatform)) return false;
    if (playerOnPlatform && solids.some((other) => other !== platform && intersectsAABB(nextPlayerBounds, other))) {
      return false;
    }

    platform.x = nextX;
    platform.y = nextY;
    if (playerOnPlatform) {
      player.x += deltaX;
      player.y += deltaY;
      player.carriedByPlatform = platform;
    }
    return true;
  }

  function updateMovingPlatforms(delta) {
    const solids = getSolidObjects();
    interactiveElements.forEach((platform) => {
      if (platform.type !== "movingPlatform") return;
      if (!prepareScheduledMovement(platform, "autoWait", "autoMoving", delta)) return;

      const target = platform.route[platform.routeIndex];
      platform.targetX = target.x;
      platform.targetY = target.y;
      const nextX = advancePlatformAxis(
        platform.x,
        platform.targetX,
        platform.vx,
        platform.autoSpeed,
        platform.autoAcceleration,
        delta
      );
      const nextY = advancePlatformAxis(
        platform.y,
        platform.targetY,
        platform.vy,
        platform.autoSpeed,
        platform.autoAcceleration,
        delta
      );

      if (!tryMovePlatform(platform, nextX.position, nextY.position, solids)) {
        platform.vx = 0;
        platform.vy = 0;
        platform.autoMoving = false;
        platform.autoWait = 0.25;
        platform.warningActive = false;
        platform.warningTimer = 0;
        return;
      }
      platform.vx = nextX.velocity;
      platform.vy = nextY.velocity;

      if (platform.x === platform.targetX && platform.y === platform.targetY) {
        platform.autoMoving = false;
        platform.routeIndex = (platform.routeIndex + 1) % platform.route.length;
        platform.targetX = platform.route[platform.routeIndex].x;
        platform.targetY = platform.route[platform.routeIndex].y;
        platform.autoWait = platform.autoInterval;
        platform.warningActive = false;
        platform.warningTimer = 0;
      }
    });
  }

  function takePlayerDamage() {
    if (player.invulnerabilityTime > 0 || gameState !== GAME_STATES.PLAYING) return false;
    lives = Math.max(0, lives - 1);
    player.invulnerabilityTime = 1.15;
    player.damageFlash = 0.65;
    screenFlash = Math.max(screenFlash, 0.28);
    spawnParticles(player.x, player.y + PLAYER_HEIGHT / 2, 12, ["#f07867", "#d46d58", "#f4dfb6"], 150, 0.42);
    playSound("hit");
    return true;
  }

  function updateMovingHazards(delta) {
    const solids = getSolidObjects();
    movingHazards.forEach((hazard) => {
      if (hazard.warningActive) {
        hazard.warningTimer = Math.max(0, hazard.warningTimer - delta);
        if (hazard.warningTimer > 0) return;
        hazard.route = hazard.pendingRoute;
        hazard.pendingRoute = null;
        let nearestIndex = 0;
        let nearestDistance = Infinity;
        hazard.route.forEach((position, index) => {
          const distance = Math.abs(position - hazard.x);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestIndex = index;
          }
        });
        hazard.targetIndex = nearestIndex;
        hazard.targetX = hazard.route[nearestIndex];
        hazard.vx = 0;
        hazard.warningActive = false;
        return;
      }

      const targetX = hazard.route[hazard.targetIndex];
      hazard.targetX = targetX;
      const next = advancePlatformAxis(
        hazard.x,
        targetX,
        hazard.vx,
        hazard.speed,
        hazard.acceleration,
        delta
      );
      const proposed = makeAABB(next.position, hazard.y, hazard.width, hazard.height);
      if (solids.some((solid) => solid !== hazard && intersectsAABB(proposed, solid))) {
        hazard.vx = 0;
        return;
      }
      if (intersectsAABB(playerAABB(), proposed)) {
        takePlayerDamage();
        hazard.vx = 0;
        return;
      }

      hazard.x = next.position;
      hazard.vx = next.velocity;
      if (hazard.x === targetX) {
        hazard.targetIndex = (hazard.targetIndex + 1) % hazard.route.length;
      }
    });
  }

  function spawnFallingBook() {
    fallingBooks.push({
      x: 70 + Math.random() * (WIDTH - 140),
      y: 120,
      width: 28,
      height: 36,
      speed: 250 + Math.random() * 85,
      rotation: (Math.random() - 0.5) * 0.35,
      spin: (Math.random() - 0.5) * 1.7,
      color: bookColors[Math.floor(Math.random() * bookColors.length)],
    });
  }

  function updateFallingBooks(delta) {
    fallingBookClock -= delta;
    if (fallingBookClock <= 0) {
      spawnFallingBook();
      fallingBookClock = 2.8 + Math.random() * 1.5;
    }

    for (let i = fallingBooks.length - 1; i >= 0; i -= 1) {
      const book = fallingBooks[i];
      book.y += book.speed * delta;
      book.rotation += book.spin * delta;
      const bookBounds = makeAABB(
        book.x - book.width / 2,
        book.y - book.height / 2,
        book.width,
        book.height
      );
      if (intersectsAABB(playerAABB(), bookBounds)) {
        takePlayerDamage();
        fallingBooks.splice(i, 1);
      } else if (book.y - book.height / 2 > HEIGHT) {
        fallingBooks.splice(i, 1);
      }
    }
  }

  function getNearbyCollectible() {
    if (gameState !== GAME_STATES.PLAYING) return null;
    const playerCenterY = player.y + PLAYER_HEIGHT / 2;
    return collectibleBooks.find((book) => !book.collected
      && !collectedBookIds.has(book.id)
      && Math.hypot(book.x - player.x, book.y - playerCenterY) < 60) || null;
  }

  function getNextRequiredBook() {
    return collectibleBooks[collectedBookIds.size] || null;
  }

  function getNearbySwitch() {
    const playerCenterY = player.y + PLAYER_HEIGHT / 2;
    return puzzleSwitches.find((element) => Math.hypot(element.x - player.x, element.y - playerCenterY) < 64) || null;
  }

  function isBookUnlocked(book) {
    if (!book.requiredSwitchId) return true;
    const requiredSwitch = puzzleSwitches.find((element) => element.id === book.requiredSwitchId);
    return requiredSwitch
      && requiredSwitch.state === "active"
      && Math.abs(requiredSwitch.shelf.x - requiredSwitch.shelfPositions[1]) <= 8;
  }

  function setMovingPlatformRoute(platform, route) {
    platform.route = route.map((point) => ({ ...point }));
    let nearestIndex = 0;
    let nearestDistance = Infinity;
    platform.route.forEach((point, index) => {
      const distance = Math.hypot(point.x - platform.x, point.y - platform.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });
    platform.routeIndex = nearestIndex;
    platform.targetX = platform.route[nearestIndex].x;
    platform.targetY = platform.route[nearestIndex].y;
    platform.vx = 0;
    platform.vy = 0;
    platform.autoWait = 0;
    platform.autoMoving = true;
    platform.warningActive = false;
    platform.warningTimer = 0;
  }

  function togglePuzzleSwitch(puzzleSwitch) {
    if (collectedBookIds.size < puzzleSwitch.requiredBookCount) return false;
    const active = puzzleSwitch.state !== "active";
    const configurationIndex = active ? 1 : 0;
    puzzleSwitch.state = active ? "active" : "idle";
    puzzleSwitch.shelf.switchTargetX = puzzleSwitch.shelfPositions[configurationIndex];
    puzzleSwitch.shelf.switchMoving = true;
    puzzleSwitch.shelf.switchVelocity = 0;
    puzzleSwitch.shelf.switchTrailTimer = 0;
    puzzleSwitch.shelf.autoMoving = false;
    puzzleSwitch.shelf.warningActive = false;
    puzzleSwitch.shelf.warningTimer = 0;
    setMovingPlatformRoute(
      puzzleSwitch.platform,
      puzzleSwitch.platformRoutes[configurationIndex]
    );
    playSound("switch");
    return true;
  }

  function scheduleHazardPattern() {
    const patternIndex = puzzleSwitches.reduce(
      (pattern, puzzleSwitch, index) => pattern | (puzzleSwitch.state === "active" ? 1 << index : 0),
      0
    );
    movingHazards.forEach((hazard) => {
      hazard.pendingRoute = hazard.patternRoutes[patternIndex].slice();
      hazard.warningActive = true;
      hazard.warningTimer = 0.9;
    });
  }

  function collectNearbyBook() {
    const book = getNearbyCollectible();
    if (!book || book.collected || collectedBookIds.has(book.id)) return false;
    if (!isBookUnlocked(book)) return false;
    if (book !== getNextRequiredBook()) {
      wrongBookId = book.id;
      wrongOrderFeedback = 1.4;
      return false;
    }

    wrongBookId = null;
    wrongOrderFeedback = 0;
    book.collected = true;
    collectedBookIds.add(book.id);
    score += 1;
    lastCollectedBookLabel = book.label;
    spawnParticles(book.x, book.y, 22, [book.color, "#d4a348", "#f4dfb6"], 190, 0.7);
    playSound("book");
    if (collectedBookIds.size === REQUIRED_BOOKS) exitDoor.locked = false;
    transitionTo(GAME_STATES.BOOK_COLLECTED, BOOK_COLLECTED_DURATION);
    return true;
  }

  function getCurrentObjective() {
    const found = collectedBookIds.size;
    if (gameState === GAME_STATES.INTRO) return "Start the shift and recover the target books.";
    if (gameState === GAME_STATES.PAUSED) return "Shift paused.";
    if (gameState === GAME_STATES.BOOK_COLLECTED) return `Book secured (${found}/${REQUIRED_BOOKS}).`;
    if (gameState === GAME_STATES.LEVEL_COMPLETED) return `Exit reached with ${found}/${REQUIRED_BOOKS} target books.`;
    if (gameState === GAME_STATES.GAME_OVER && timeLeft <= 0) return `Shift ended — recovered ${found}/${REQUIRED_BOOKS} target books.`;
    if (gameState === GAME_STATES.GAME_OVER) return "Shift ended early. Restart to try again.";
    if (found === REQUIRED_BOOKS) return "All target books found — reach the exit.";
    const nextBook = getNextRequiredBook();
    if (nextBook.requiredSwitchId && !isBookUnlocked(nextBook)) {
      const requiredSwitch = puzzleSwitches.find((element) => element.id === nextBook.requiredSwitchId);
      return requiredSwitch.state === "active"
        ? `Wait for ${requiredSwitch.label} to align the shelf.`
        : `Activate ${requiredSwitch.label} to reach ${nextBook.label}.`;
    }
    return `Collect ${nextBook.label} next (${found}/${REQUIRED_BOOKS}).`;
  }

  function getInteractionStatus() {
    if (gameState === GAME_STATES.INTRO) return "Press ENTER or click to begin.";
    if (gameState === GAME_STATES.PAUSED) return "Press P or ESC to resume.";
    if (gameState === GAME_STATES.BOOK_COLLECTED) return "Target book secured.";
    if (gameState === GAME_STATES.LEVEL_COMPLETED) return "Press ENTER or click to play again.";
    if (gameState === GAME_STATES.GAME_OVER) return "Press ENTER or click to try again.";
    if (wrongOrderFeedback > 0) {
      return `Wrong order! Collect the ${getNextRequiredBook().label} first.`;
    }

    const nearbySwitch = getNearbySwitch();
    if (nearbySwitch) {
      if (collectedBookIds.size < nearbySwitch.requiredBookCount) {
        return `Find the ${nearbySwitch.requiredBookLabel} to unlock this lever.`;
      }
      return nearbySwitch.state === "active"
        ? `Press E to deactivate the ${nearbySwitch.label}.`
        : `Press E to activate the ${nearbySwitch.label}.`;
    }

    const book = getNearbyCollectible();
    if (book) {
      if (!isBookUnlocked(book)) {
        const requiredSwitch = puzzleSwitches.find((element) => element.id === book.requiredSwitchId);
        return requiredSwitch.state === "active"
          ? `Wait for the ${requiredSwitch.label} shelf to align.`
          : `Activate the ${requiredSwitch.label} to reach the ${book.label}.`;
      }
      return `Press E to collect the ${book.label}.`;
    }

    const exitDistance = Math.abs(player.x - (exitDoor.x + exitDoor.width / 2));
    if (exitDistance < 78) {
      if (exitDoor.locked) return `Exit locked — collect the ${getNextRequiredBook().label} next.`;
      return player.onGround ? "Press E to leave through the exit." : "Land here to use E at the exit.";
    }

    const nearShelf = interactiveElements.find((element) => element.type === "movableShelf"
      && Math.abs(player.x - (element.x + element.width / 2)) < element.width / 2 + PLAYER_WIDTH / 2 + 18
      && player.y < element.y + element.height
      && player.y + PLAYER_HEIGHT > element.y);
    if (nearShelf && nearShelf.switchControlled) {
      const controllingSwitch = puzzleSwitches.find((element) => element.shelf === nearShelf);
      return `Use the ${controllingSwitch.label} to move this shelf.`;
    }
    if (nearShelf && nearShelf.manualOnly) return "Push the middle shelf right to reach the rising platform.";
    if (nearShelf) return "Shelves move on a timer; walk into one to push it.";
    return "Move near a target book or the exit to interact.";
  }

  function drawBackground() {
    decorativeElements.forEach(drawDecoration);
  }

  function drawDecoration(element) {
    if (element.type === "wall") {
      const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      wall.addColorStop(0, "#34251f");
      wall.addColorStop(1, "#62432e");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, WIDTH, FLOOR_Y);
      ctx.fillStyle = "rgba(255, 202, 112, 0.07)";
      ctx.fillRect(0, 0, WIDTH, 13);
      for (let x = 24; x < WIDTH; x += 96) {
        ctx.fillStyle = "rgba(25, 16, 12, 0.12)";
        ctx.fillRect(x, 0, 3, FLOOR_Y);
        ctx.fillStyle = "rgba(246, 192, 112, 0.05)";
        ctx.fillRect(x + 3, 0, 2, FLOOR_Y);
      }
      return;
    }

    if (element.type === "bookcase") {
      const { x, y, width, rows } = element;
      ctx.fillStyle = "rgba(17, 12, 10, 0.35)";
      ctx.fillRect(x - 4, y + 5, width + 8, rows.length * (element.rowHeight + 12) + 4);
      const backing = ctx.createLinearGradient(x, 0, x + width, 0);
      backing.addColorStop(0, "#35231c");
      backing.addColorStop(0.5, "#281b17");
      backing.addColorStop(1, "#39261c");
      ctx.fillStyle = backing;
      ctx.fillRect(x, y, width, rows.length * (element.rowHeight + 12));
      ctx.fillStyle = "#805635";
      ctx.fillRect(x, y, 7, rows.length * (element.rowHeight + 12));
      ctx.fillRect(x + width - 7, y, 7, rows.length * (element.rowHeight + 12));

      rows.forEach((row) => {
        row.books.forEach((book) => {
          ctx.fillStyle = "rgba(10, 7, 6, 0.35)";
          roundedRect(book.x + 2, book.y + 3, book.width, book.height, 3);
          ctx.fill();
          ctx.fillStyle = book.color;
          roundedRect(book.x, book.y, book.width, book.height, 3);
          ctx.fill();
          ctx.fillStyle = "rgba(255, 221, 163, 0.57)";
          ctx.fillRect(book.x + 4, book.y + 7, 2, book.height - 14);
          ctx.fillStyle = "rgba(35, 21, 15, 0.5)";
          ctx.fillRect(book.x + book.width - 4, book.y + 2, 3, book.height - 2);
          ctx.fillStyle = "rgba(241, 215, 173, 0.6)";
          ctx.fillRect(book.x + 7, book.y + book.height - 8, book.width - 12, 2);
        });
        const plank = ctx.createLinearGradient(0, row.shelfY, 0, row.shelfY + 13);
        plank.addColorStop(0, "#c18a50");
        plank.addColorStop(0.35, "#82532f");
        plank.addColorStop(1, "#493020");
        ctx.fillStyle = plank;
        ctx.fillRect(x - 5, row.shelfY, width + 10, 13);
        ctx.fillStyle = "rgba(255, 220, 159, 0.4)";
        ctx.fillRect(x - 2, row.shelfY, width + 4, 2);
      });
      return;
    }

    if (element.type === "floorTiles") {
      ctx.fillStyle = "#34241c";
      ctx.fillRect(0, FLOOR_Y, WIDTH, HEIGHT - FLOOR_Y);
      const tileWidth = 120;
      const tileHeight = 60;
      for (let row = 0; row < 2; row += 1) {
        for (let column = -1; column < 9; column += 1) {
          const x = column * tileWidth - (row % 2) * (tileWidth / 2);
          const y = FLOOR_Y + row * tileHeight;
          ctx.fillStyle = (row + column) % 2 === 0 ? "#483125" : "#3e2b22";
          ctx.fillRect(x + 2, y + 2, tileWidth - 4, tileHeight - 4);
          ctx.strokeStyle = "rgba(224, 172, 111, 0.2)";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, tileWidth - 4, tileHeight - 4);
          ctx.fillStyle = "rgba(238, 195, 137, 0.08)";
          ctx.fillRect(x + 14, y + 12, tileWidth - 28, 2);
        }
      }
      ctx.fillStyle = "#a87647";
      ctx.fillRect(0, FLOOR_Y, WIDTH, 7);
      ctx.fillStyle = "rgba(255, 211, 145, 0.28)";
      ctx.fillRect(0, FLOOR_Y, WIDTH, 2);
      return;
    }

    if (element.type === "rug") {
      ctx.fillStyle = "rgba(16, 10, 9, 0.3)";
      roundedRect(element.x + 6, element.y + 5, element.width, element.height, 12);
      ctx.fill();
      ctx.fillStyle = "#674033";
      roundedRect(element.x, element.y, element.width, element.height, 12);
      ctx.fill();
      ctx.strokeStyle = "#b17b4d";
      ctx.lineWidth = 3;
      roundedRect(element.x + 9, element.y + 8, element.width - 18, element.height - 16, 8);
      ctx.stroke();
      ctx.strokeStyle = "rgba(226, 185, 132, 0.48)";
      ctx.lineWidth = 1;
      for (let x = element.x + 28; x < element.x + element.width - 20; x += 25) {
        ctx.beginPath();
        ctx.moveTo(x, element.y + 14);
        ctx.lineTo(x + 12, element.y + element.height / 2);
        ctx.lineTo(x, element.y + element.height - 14);
        ctx.stroke();
      }
      return;
    }

    if (element.type === "clock") {
      ctx.fillStyle = "#211815";
      ctx.beginPath();
      ctx.arc(element.x, element.y, element.radius + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c39a5d";
      ctx.beginPath();
      ctx.arc(element.x, element.y, element.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2c201b";
      ctx.beginPath();
      ctx.arc(element.x, element.y, element.radius - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ead6aa";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(element.x, element.y);
      ctx.lineTo(element.x, element.y - 12);
      ctx.moveTo(element.x, element.y);
      ctx.lineTo(element.x + 9, element.y + 5);
      ctx.stroke();
      return;
    }

    if (element.type === "portrait") {
      ctx.fillStyle = "#bd9058";
      ctx.fillRect(element.x - 5, element.y - 5, element.width + 10, element.height + 10);
      ctx.fillStyle = "#35241d";
      ctx.fillRect(element.x, element.y, element.width, element.height);
      ctx.fillStyle = "#789080";
      ctx.fillRect(element.x + 6, element.y + 6, element.width - 12, element.height - 12);
      ctx.fillStyle = "#d4b28a";
      ctx.beginPath();
      ctx.arc(element.x + element.width / 2, element.y + 27, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#47332b";
      ctx.beginPath();
      ctx.ellipse(element.x + element.width / 2, element.y + 62, 22, 19, 0, Math.PI, 0);
      ctx.fill();
      return;
    }

    if (element.type === "wallLamp") {
      ctx.fillStyle = "#c49557";
      ctx.fillRect(element.x, element.y, 3, 28);
      ctx.fillRect(element.x - 6, element.y + 25, 15, 4);
      ctx.fillStyle = "#f3ce8a";
      ctx.beginPath();
      ctx.moveTo(element.x - 5, element.y);
      ctx.lineTo(element.x + 8, element.y);
      ctx.lineTo(element.x + 5, element.y + 15);
      ctx.lineTo(element.x - 2, element.y + 15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255, 198, 108, 0.08)";
      ctx.beginPath();
      ctx.moveTo(element.x - 5, element.y + 15);
      ctx.lineTo(element.x + 8, element.y + 15);
      ctx.lineTo(element.x + 56, element.y + 100);
      ctx.lineTo(element.x - 45, element.y + 100);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (element.type === "ladder") {
      ctx.save();
      ctx.translate(element.x, element.y);
      ctx.rotate(-0.11);
      ctx.strokeStyle = "#8b5a35";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14, element.height);
      ctx.moveTo(31, 0);
      ctx.lineTo(17, element.height);
      ctx.stroke();
      ctx.lineWidth = 4;
      for (let y = 18; y < element.height; y += 25) {
        ctx.beginPath();
        ctx.moveTo(-2 - y * 0.08, y);
        ctx.lineTo(29 - y * 0.08, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawInteractiveElements() {
    updatePathwayStates();
    interactiveElements.forEach((element) => {
      if (element.type === "pathway") {
        if (element.state === "active") {
          ctx.fillStyle = "rgba(14, 9, 7, 0.35)";
          ctx.fillRect(element.x + 7, element.y + element.height, element.width - 14, 8);
          ctx.fillStyle = "#805533";
          ctx.fillRect(element.x, element.y + 5, element.width, element.height - 5);
          ctx.fillStyle = "#d1a063";
          ctx.fillRect(element.x - 2, element.y, element.width + 4, 7);
          ctx.fillStyle = "rgba(255, 231, 181, 0.65)";
          ctx.fillRect(element.x, element.y, element.width, 2);
        } else {
          ctx.save();
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = "rgba(211, 170, 104, 0.48)";
          ctx.lineWidth = 2;
          ctx.strokeRect(element.x + 1, element.y + 2, element.width - 2, element.height - 3);
          ctx.restore();
        }
      } else if (element.type === "switch") {
        const active = element.state === "active";
        const locked = collectedBookIds.size < element.requiredBookCount;
        const switchX = element.x + 24;
        ctx.fillStyle = "rgba(14, 9, 7, 0.4)";
        ctx.fillRect(switchX - 15, element.y + 31, 30, 7);
        ctx.fillStyle = "#573a27";
        roundedRect(switchX - 12, element.y + 8, 24, 24, 4);
        ctx.fill();
        ctx.strokeStyle = locked ? "#786d5e" : active ? "#f0c66f" : "#aa8054";
        ctx.lineWidth = 2;
        roundedRect(switchX - 12, element.y + 8, 24, 24, 4);
        ctx.stroke();
        ctx.fillStyle = locked ? "#5d554b" : active ? "#d9a64e" : "#77583d";
        ctx.beginPath();
        ctx.arc(switchX, element.y + 22, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = locked ? "#81786c" : active ? "#ffe5a2" : "#c5a071";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(switchX, element.y + 22);
        ctx.lineTo(switchX + (active ? 7 : -7), element.y + 12);
        ctx.stroke();
        ctx.fillStyle = "#f4dfb6";
        ctx.font = "bold 8px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(element.label, switchX, element.y + 2);
        ctx.fillStyle = locked ? "#978d80" : active ? "#ffe5a2" : "#c3a47e";
        ctx.font = "bold 8px Georgia, serif";
        ctx.fillText(locked ? "LOCKED" : active ? "ACTIVE" : "IDLE", switchX, element.y + 43);
      } else if (element.type === "platform" || element.type === "movingPlatform") {
        ctx.fillStyle = "rgba(14, 9, 7, 0.35)";
        ctx.fillRect(element.x + 7, element.y + element.height, element.width - 14, 11);
        ctx.fillStyle = "#66412a";
        ctx.fillRect(element.x + 13, element.y + element.height, 8, 20);
        ctx.fillRect(element.x + element.width - 21, element.y + element.height, 8, 20);
        ctx.fillStyle = "#815332";
        ctx.fillRect(element.x, element.y + 5, element.width, element.height - 5);
        ctx.fillStyle = "#c08b52";
        ctx.fillRect(element.x - 3, element.y, element.width + 6, 8);
        ctx.fillStyle = "rgba(255, 221, 166, 0.4)";
        ctx.fillRect(element.x, element.y, element.width, 2);
        ctx.fillStyle = "rgba(48, 29, 19, 0.45)";
        for (let x = element.x + 14; x < element.x + element.width - 8; x += 32) {
          ctx.fillRect(x, element.y + 3, 2, 2);
        }
      } else if (element.type === "rotatingShelf") {
        ctx.save();
        ctx.translate(element.x + element.width / 2, element.y + element.height / 2);
        ctx.rotate(element.angle);
        drawDecoration({
          ...element,
          type: "bookcase",
          x: -element.width / 2,
          y: -element.height / 2,
        });
        ctx.restore();
        ctx.fillStyle = "#d4a348";
        ctx.beginPath();
        ctx.arc(element.x + element.width / 2, element.y + element.height / 2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f4dfb6";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (element.type === "exit") {
        drawExitDoor(element);
      } else if (element.type === "movableShelf") {
        drawDecoration({ ...element, type: "bookcase" });
      } else if (element.type === "obstacle") {
        ctx.fillStyle = "rgba(14, 9, 7, 0.3)";
        ctx.fillRect(element.x + 4, element.y + element.height, element.width, 5);
        ctx.fillStyle = "#70482e";
        ctx.fillRect(element.x, element.y + 6, element.width, element.height - 6);
        ctx.fillStyle = "#b17b4d";
        ctx.fillRect(element.x - 2, element.y, element.width + 4, 8);
        ctx.strokeStyle = "#d1a16a";
        ctx.lineWidth = 2;
        ctx.strokeRect(element.x + 5, element.y + 10, element.width - 10, element.height - 14);
        ctx.fillStyle = "rgba(240, 218, 180, 0.7)";
        ctx.fillRect(element.x + 12, element.y + 14, element.width - 24, 2);
      }
    });

    interactiveElements.forEach((element) => {
      if (element.warningActive) drawMovementWarning(element);
    });

    const canExit = !getNearbyCollectible()
      && gameState === GAME_STATES.PLAYING
      && player.onGround
      && Math.abs(player.x - (exitDoor.x + exitDoor.width / 2)) < 78;
    if (canExit) {
      ctx.fillStyle = "rgba(35, 23, 18, 0.88)";
      roundedRect(exitDoor.x - 8, exitDoor.y - 27, exitDoor.width + 16, 20, 5);
      ctx.fill();
      ctx.fillStyle = "#f2d394";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(
        exitDoor.locked ? `LOCKED  ${collectedBookIds.size}/${REQUIRED_BOOKS}` : "E  •  EXIT",
        exitDoor.x + exitDoor.width / 2,
        exitDoor.y - 13
      );
    }
  }

  function drawWarningArrow(x1, y1, x2, y2, alpha) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLength = 8;
    ctx.strokeStyle = `rgba(255, 215, 112, ${alpha})`;
    ctx.fillStyle = `rgba(255, 215, 112, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLength * Math.cos(angle - Math.PI / 6),
      y2 - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x2 - headLength * Math.cos(angle + Math.PI / 6),
      y2 - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  }

  function drawMovementWarning(element) {
    const bounds = element.type === "rotatingShelf"
      ? getRotatingShelfBounds(element)
      : element;
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 18);
    const alpha = pulse > 0.5 ? 0.98 : 0.28;
    const targetX = element.type === "movableShelf"
      ? element.autoPositions[element.autoTargetIndex]
      : element.targetX;
    const targetY = element.type === "movingPlatform" ? element.targetY : element.y;
    const targetBounds = element.type === "rotatingShelf"
      ? getRotatingShelfBounds(element, element.targetAngle)
      : {
        x: targetX,
        y: targetY,
        width: element.width,
        height: element.height,
      };

    ctx.save();
    ctx.strokeStyle = `rgba(255, 211, 96, ${alpha})`;
    ctx.lineWidth = 2 + pulse * 2;
    ctx.setLineDash([7, 4]);
    ctx.strokeRect(bounds.x - 5, bounds.y - 5, bounds.width + 10, bounds.height + 10);
    ctx.strokeStyle = "rgba(255, 211, 96, 0.38)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 5]);
    ctx.strokeRect(targetBounds.x, targetBounds.y, targetBounds.width, targetBounds.height);
    ctx.setLineDash([]);

    if (element.type === "rotatingShelf") {
      const direction = Math.sign(element.targetAngle - element.angle) || 1;
      const radius = Math.max(bounds.width, bounds.height) / 2 + 14;
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + direction * 1.65;
      ctx.strokeStyle = `rgba(255, 211, 96, ${alpha})`;
      ctx.lineWidth = 2 + pulse * 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, startAngle, endAngle, direction < 0);
      ctx.stroke();
      const tipX = centerX + Math.cos(endAngle) * radius;
      const tipY = centerY + Math.sin(endAngle) * radius;
      const tangentAngle = endAngle + direction * Math.PI / 2;
      drawWarningArrow(
        tipX - Math.cos(tangentAngle) * 11,
        tipY - Math.sin(tangentAngle) * 11,
        tipX,
        tipY,
        alpha
      );
    } else {
      const directionX = Math.sign(targetX - element.x);
      const directionY = Math.sign(targetY - element.y);
      if (directionX !== 0) {
        drawWarningArrow(
          centerX - directionX * 16,
          bounds.y - 8,
          centerX + directionX * 16,
          bounds.y - 8,
          alpha
        );
      }
      if (directionY !== 0) {
        drawWarningArrow(
          bounds.x - 17,
          centerY - directionY * 16,
          bounds.x - 17,
          centerY + directionY * 16,
          alpha
        );
      }
    }

    const label = element.type === "rotatingShelf" ? "TURN IN " : "MOVE IN ";
    const countdown = Math.max(1, Math.ceil(element.warningTimer));
    ctx.fillStyle = "rgba(35, 23, 18, 0.94)";
    roundedRect(centerX - 40, bounds.y - 31, 80, 21, 5);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 225, 160, ${alpha})`;
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(`${label}${countdown}`, centerX, bounds.y - 17);
    ctx.restore();
  }

  function drawMovingHazards() {
    movingHazards.forEach((hazard) => {
      if (hazard.warningActive) {
        const pulse = 0.55 + 0.45 * Math.sin(elapsed * 18);
        const route = hazard.pendingRoute;
        let target = route[0];
        route.forEach((position) => {
          if (Math.abs(position - hazard.x) < Math.abs(target - hazard.x)) target = position;
        });
        if (Math.abs(target - hazard.x) < 1) {
          target = route.find((position) => Math.abs(position - hazard.x) >= 1) || target + 1;
        }
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = "#ffd46e";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(hazard.x - 4, hazard.y - 4, hazard.width + 8, hazard.height + 8);
        ctx.setLineDash([]);
        ctx.fillStyle = "#ffe4a0";
        ctx.font = "bold 9px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(`ROUTE SHIFT ${Math.ceil(hazard.warningTimer)}`, hazard.x + hazard.width / 2, hazard.y - 10);
        drawWarningArrow(
          hazard.x + hazard.width / 2,
          hazard.y - 2,
          hazard.x + hazard.width / 2 + Math.sign(target - hazard.x) * 28,
          hazard.y - 2,
          pulse
        );
        ctx.restore();
      }

      if (hazard.kind === "cart") {
        ctx.fillStyle = "rgba(14, 9, 7, 0.4)";
        ctx.fillRect(hazard.x + 3, hazard.y + hazard.height, hazard.width + 4, 5);
        ctx.fillStyle = "#65432d";
        ctx.fillRect(hazard.x, hazard.y + 8, hazard.width, hazard.height - 11);
        ctx.fillStyle = "#b17b4d";
        ctx.fillRect(hazard.x - 2, hazard.y + 4, hazard.width + 4, 8);
        ctx.fillStyle = "#d5ad72";
        ctx.fillRect(hazard.x + 4, hazard.y + 5, hazard.width - 8, 2);
        ["#b44b39", "#496e64", "#d4a348"].forEach((color, index) => {
          ctx.fillStyle = color;
          ctx.fillRect(hazard.x + 7 + index * 12, hazard.y - 7, 10, 14);
        });
        ctx.fillStyle = "#29201a";
        [hazard.x + 10, hazard.x + hazard.width - 10].forEach((wheelX) => {
          ctx.beginPath();
          ctx.arc(wheelX, hazard.y + hazard.height - 2, 5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.fillStyle = "rgba(14, 9, 7, 0.38)";
        ctx.fillRect(hazard.x + 5, hazard.y + hazard.height, hazard.width, 6);
        ctx.fillStyle = "#3e2b21";
        ctx.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);
        ctx.fillStyle = "#96633a";
        ctx.fillRect(hazard.x + 4, hazard.y + 5, hazard.width - 8, hazard.height - 10);
        for (let row = 0; row < 3; row += 1) {
          const shelfY = hazard.y + 21 + row * 19;
          ctx.fillStyle = "#c08b52";
          ctx.fillRect(hazard.x + 2, shelfY, hazard.width - 4, 4);
          for (let book = 0; book < 3; book += 1) {
            ctx.fillStyle = bookColors[(row + book) % bookColors.length];
            ctx.fillRect(hazard.x + 6 + book * 10, shelfY - 12, 8, 12);
          }
        }
        ctx.fillStyle = "#d4a348";
        ctx.fillRect(hazard.x + hazard.width / 2 - 3, hazard.y + 3, 6, 5);
      }
    });
    fallingBooks.forEach(drawBook);
  }

  function drawCollectibleBooks() {
    collectibleBooks.forEach((book) => {
      if (book.collected || collectedBookIds.has(book.id)) return;
      const bob = Math.sin(elapsed * 3 + book.phase) * 3;
      const glow = 0.5 + 0.5 * Math.sin(elapsed * 4 + book.phase);
      const wrongOrder = wrongOrderFeedback > 0 && wrongBookId === book.id;
      ctx.save();
      ctx.shadowColor = wrongOrder ? "#f07867" : book.color;
      ctx.shadowBlur = 10 + glow * 13;
      ctx.fillStyle = wrongOrder
        ? "rgba(238, 92, 75, 0.28)"
        : `rgba(246, 202, 120, ${0.08 + glow * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(book.x, book.y + bob, 22, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      if (wrongOrder) {
        ctx.strokeStyle = "#f07867";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.shadowColor = book.color;
      ctx.shadowBlur = 8 + glow * 10;
      drawBook({
        x: book.x,
        y: book.y + bob,
        rotation: Math.sin(elapsed * 2 + book.phase) * 0.06,
        color: book.color,
      });
      ctx.restore();

      const nearby = getNearbyCollectible() === book;
      if (nearby) {
        const unlocked = isBookUnlocked(book);
        ctx.fillStyle = "rgba(35, 23, 18, 0.9)";
        roundedRect(book.x - (unlocked ? 42 : 58), book.y + bob - 39, unlocked ? 84 : 116, 19, 5);
        ctx.fill();
        ctx.fillStyle = wrongOrder ? "#f07867" : unlocked ? "#f2d394" : "#f07867";
        ctx.font = "bold 12px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(
          wrongOrder ? "WRONG ORDER" : unlocked ? "E  •  COLLECT" : "SWITCH REQUIRED",
          book.x,
          book.y + bob - 25
        );
      }
    });
  }

  function drawExitDoor(door) {
    ctx.fillStyle = "rgba(15, 10, 8, 0.5)";
    ctx.fillRect(door.x - 7, door.y - 7, door.width + 14, door.height + 7);
    ctx.fillStyle = "#ba8950";
    ctx.fillRect(door.x - 5, door.y - 5, door.width + 10, door.height + 5);
    ctx.fillStyle = "#2d201a";
    ctx.fillRect(door.x, door.y, door.width, door.height);
    ctx.fillStyle = "#493020";
    ctx.fillRect(door.x + 5, door.y + 5, door.width - 10, door.height - 5);

    ctx.save();
    if (door.open) {
      ctx.translate(door.x + 7, door.y + 3);
      ctx.rotate(-0.63);
      ctx.fillStyle = "#70482e";
      ctx.fillRect(0, 0, door.width - 12, door.height - 4);
      ctx.fillStyle = "#a87849";
      ctx.strokeStyle = "#c39761";
      ctx.lineWidth = 3;
      ctx.strokeRect(7, 7, door.width - 26, door.height - 20);
      ctx.fillRect(11, 13, 3, door.height - 33);
      ctx.fillStyle = "#e2bd78";
      ctx.beginPath();
      ctx.arc(door.width - 24, door.height / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#70482e";
      ctx.fillRect(door.x + 7, door.y + 3, door.width - 14, door.height - 4);
      ctx.strokeStyle = "#c39761";
      ctx.lineWidth = 3;
      ctx.strokeRect(door.x + 14, door.y + 12, door.width - 28, 49);
      ctx.strokeRect(door.x + 14, door.y + 72, door.width - 28, 57);
      ctx.fillStyle = "#e2bd78";
      ctx.beginPath();
      ctx.arc(door.x + door.width - 20, door.y + 72, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#d2a268";
    ctx.fillRect(door.x - 9, door.y - 9, door.width + 18, 5);
    if (door.locked) {
      ctx.strokeStyle = "#e2bd78";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(door.x + door.width / 2, door.y + 65, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#e2bd78";
      ctx.fillRect(door.x + door.width / 2 - 8, door.y + 65, 16, 14);
    }
  }

  function drawBook(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rotation);
    ctx.fillStyle = "rgba(12, 9, 8, 0.28)";
    roundedRect(-13, -16, 27, 34, 4);
    ctx.fill();
    ctx.fillStyle = item.color;
    roundedRect(-15, -18, 27, 34, 4);
    ctx.fill();
    ctx.fillStyle = "#e7d6ae";
    ctx.fillRect(8, -15, 3, 28);
    ctx.fillStyle = "rgba(255, 226, 165, 0.5)";
    ctx.fillRect(-10, -12, 2, 22);
    ctx.fillStyle = "rgba(40, 24, 18, 0.45)";
    ctx.fillRect(-4, -10, 8, 2);
    ctx.restore();
  }

  function drawInk(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rotation);
    ctx.fillStyle = "rgba(12, 9, 8, 0.3)";
    ctx.beginPath();
    ctx.ellipse(1, 4, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#293943";
    ctx.beginPath();
    ctx.ellipse(0, 3, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#293943";
    ctx.fillRect(-6, -15, 12, 6);
    ctx.fillStyle = "#b99b63";
    ctx.fillRect(-7, -17, 14, 4);
    ctx.fillStyle = "rgba(198, 226, 226, 0.45)";
    ctx.fillRect(-6, -5, 3, 10);
    ctx.restore();
  }

  function drawPlayer() {
    const heightAboveGround = GROUND_Y - (player.y + PLAYER_HEIGHT);
    const shadowScale = Math.max(0.45, 1 - heightAboveGround / 180);
    ctx.fillStyle = "rgba(13, 10, 8, 0.36)";
    ctx.beginPath();
    ctx.ellipse(player.x, GROUND_Y + 3, 25 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const step = player.state === "walking" ? Math.sin(player.animTime * 13) * 6 : 0;
    const footY = player.state === "falling" ? 66 : 73;
    const footSpread = player.state === "falling" ? 17 : 10;
    const idleBob = player.state === "idle" ? Math.sin(player.animTime * 2.8) * 1.5 : 0;
    const armSwing = player.state === "walking" ? Math.sin(player.animTime * 13) * 5 : 0;
    const armLift = player.state === "jumping" ? -12 : player.state === "falling" ? -2 : 0;

    ctx.save();
    if (player.damageFlash > 0 && Math.floor(player.damageFlash * 18) % 2 === 0) {
      ctx.globalAlpha = 0.42;
    }
    ctx.translate(player.x, player.y + idleBob);
    ctx.scale(player.facing, 1);
    ctx.lineCap = "round";

    ctx.lineWidth = 8;
    ctx.strokeStyle = "#302a29";
    ctx.beginPath();
    if (player.state === "falling") {
      ctx.moveTo(-6, 49);
      ctx.lineTo(-13, 61);
      ctx.lineTo(-17, 66);
      ctx.moveTo(6, 49);
      ctx.lineTo(13, 61);
      ctx.lineTo(17, 66);
    } else {
      ctx.moveTo(-6, 49);
      ctx.lineTo(-8 + step, 68);
      ctx.lineTo(-10 + step, 73);
      ctx.moveTo(6, 49);
      ctx.lineTo(8 - step, 68);
      ctx.lineTo(10 - step, 73);
    }
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#b17b4d";
    ctx.beginPath();
    ctx.moveTo(-footSpread + step, footY);
    ctx.lineTo(-footSpread + 7 + step, footY);
    ctx.moveTo(footSpread - step, footY);
    ctx.lineTo(footSpread + 7 - step, footY);
    ctx.stroke();

    ctx.fillStyle = "#496e64";
    ctx.beginPath();
    ctx.moveTo(-12, 28);
    ctx.lineTo(12, 28);
    ctx.lineTo(15, 51);
    ctx.lineTo(-15, 51);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d8c49e";
    ctx.fillRect(-6, 29, 12, 15);
    ctx.fillStyle = "#ad7545";
    ctx.beginPath();
    ctx.moveTo(-6, 29);
    ctx.lineTo(0, 35);
    ctx.lineTo(6, 29);
    ctx.lineTo(3, 45);
    ctx.lineTo(-3, 45);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 7;
    ctx.strokeStyle = "#496e64";
    ctx.beginPath();
    if (player.state === "jumping") {
      ctx.moveTo(-10, 32);
      ctx.lineTo(-19, 20 + armLift);
      ctx.lineTo(-17, 12 + armLift);
      ctx.moveTo(10, 32);
      ctx.lineTo(19, 20 + armLift);
      ctx.lineTo(17, 12 + armLift);
    } else if (player.state === "falling") {
      ctx.moveTo(-10, 32);
      ctx.lineTo(-20, 35);
      ctx.lineTo(-25, 33);
      ctx.moveTo(10, 32);
      ctx.lineTo(20, 35);
      ctx.lineTo(25, 33);
    } else {
      ctx.moveTo(-10, 32);
      ctx.lineTo(-17, 40 + armSwing);
      ctx.lineTo(-15, 46 + armSwing);
      ctx.moveTo(10, 32);
      ctx.lineTo(17, 40 - armSwing);
      ctx.lineTo(15, 46 - armSwing);
    }
    ctx.stroke();
    ctx.fillStyle = "#d6a77a";
    ctx.beginPath();
    ctx.arc(
      player.state === "jumping" ? -17 : player.state === "falling" ? -25 : -15,
      player.state === "jumping" ? 12 + armLift : player.state === "falling" ? 33 : 46 + armSwing,
      4,
      0,
      Math.PI * 2
    );
    ctx.arc(
      player.state === "jumping" ? 17 : player.state === "falling" ? 25 : 15,
      player.state === "jumping" ? 12 + armLift : player.state === "falling" ? 33 : 46 - armSwing,
      4,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.fillStyle = "#d6a77a";
    ctx.beginPath();
    ctx.ellipse(0, 15, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#34251f";
    ctx.beginPath();
    ctx.arc(0, 9, 11, Math.PI, Math.PI * 2);
    ctx.lineTo(10, 16);
    ctx.lineTo(7, 13);
    ctx.lineTo(3, 16);
    ctx.lineTo(-2, 13);
    ctx.lineTo(-9, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#38251d";
    ctx.fillRect(4, 17, 2, 2);
    ctx.restore();
    if (player.damageFlash > 0) {
      ctx.strokeStyle = `rgba(235, 83, 67, ${Math.min(0.9, player.damageFlash + 0.2)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        player.x - PLAYER_WIDTH / 2 - 2,
        player.y - 2,
        PLAYER_WIDTH + 4,
        PLAYER_HEIGHT + 4
      );
    }
  }

  function drawHudPanel(x, y, width, height) {
    ctx.fillStyle = "rgba(28, 20, 17, 0.78)";
    roundedRect(x, y, width, height, 9);
    ctx.fill();
  }

  function drawHud() {
    const found = collectedBookIds.size;
    const progress = found / REQUIRED_BOOKS;
    const progressPercent = Math.round(progress * 100);

    drawHudPanel(16, 16, 244, 42);
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText("BOOK ORDER", 29, 34);
    ctx.textAlign = "right";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText(`SCORE ${score}`, 247, 34);
    drawTargetIndicator(48, 42, collectibleBooks[0], 0);
    drawTargetIndicator(116, 42, collectibleBooks[1], 1);
    drawTargetIndicator(184, 42, collectibleBooks[2], 2);

    drawHudPanel(269, 16, 132, 42);
    ctx.fillStyle = "#f2d394";
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(`LIVES  ${lives}`, 280, 42);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lives ? "#d46d58" : "rgba(212, 109, 88, 0.25)";
      drawHeart(347 + i * 17, 40, 6);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 18px Georgia, serif";
    ctx.fillText("NIGHT SHIFT", WIDTH / 2, 35);
    ctx.font = "13px Georgia, serif";
    ctx.fillStyle = "rgba(244, 223, 182, 0.75)";
    ctx.fillText("THE OLD TOWN LIBRARY", WIDTH / 2, 53);

    drawHudPanel(600, 16, 130, 42);
    ctx.fillStyle = "#d8b980";
    ctx.font = "bold 9px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText("AUDIO", 608, 27);
    ctx.fillStyle = audioMuted ? "#6d5e4d" : "#b17b4d";
    roundedRect(608, 33, 32, 18, 4);
    ctx.fill();
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 9px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(audioMuted ? "MUTED" : "M", 624, 46);
    ctx.fillStyle = "rgba(244, 223, 182, 0.28)";
    roundedRect(650, 39, 72, 7, 3);
    ctx.fill();
    ctx.fillStyle = "#d4a348";
    roundedRect(650, 39, 72 * audioVolume, 7, 3);
    ctx.fill();

    drawHudPanel(742, 16, 202, 42);
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText("TIME", 757, 42);
    ctx.font = "bold 19px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText(`${Math.ceil(timeLeft)}s`, 929, 44);

    drawHudPanel(16, 66, 340, 42);
    ctx.textAlign = "left";
    ctx.fillStyle = "#d8b980";
    ctx.font = "bold 10px Georgia, serif";
    ctx.fillText("CURRENT OBJECTIVE", 29, 80);
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "12px Georgia, serif";
    ctx.fillText(getCurrentObjective(), 29, 98);

    drawHudPanel(366, 66, 224, 42);
    ctx.textAlign = "left";
    ctx.fillStyle = "#d8b980";
    ctx.font = "bold 10px Georgia, serif";
    ctx.fillText("LEVEL PROGRESS", 379, 80);
    ctx.textAlign = "right";
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText(`${progressPercent}%`, 577, 80);
    ctx.fillStyle = "rgba(244, 223, 182, 0.22)";
    roundedRect(379, 87, 198, 9, 4);
    ctx.fill();
    if (progress > 0) {
      ctx.fillStyle = "#d4a348";
      roundedRect(379, 87, 198 * progress, 9, 4);
      ctx.fill();
    }

    drawHudPanel(600, 66, 344, 42);
    ctx.textAlign = "left";
    ctx.fillStyle = "#d8b980";
    ctx.font = "bold 10px Georgia, serif";
    ctx.fillText("INTERACTION", 613, 80);
    ctx.fillStyle = wrongOrderFeedback > 0 ? "#f07867" : "#f4dfb6";
    ctx.font = "12px Georgia, serif";
    ctx.fillText(getInteractionStatus(), 613, 98);
  }

  function drawHeart(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.8);
    ctx.bezierCurveTo(x - size * 1.8, y - size * 0.1, x - size, y - size * 1.5, x, y - size * 0.6);
    ctx.bezierCurveTo(x + size, y - size * 1.5, x + size * 1.8, y - size * 0.1, x, y + size * 0.8);
    ctx.fill();
  }

  function drawOverlay(title, lines, prompt) {
    ctx.save();
    ctx.globalAlpha *= uiTransitionAlpha;
    ctx.fillStyle = "rgba(20, 15, 13, 0.72)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "rgba(55, 39, 29, 0.96)";
    roundedRect(208, 112, 544, 318, 18);
    ctx.fill();
    ctx.strokeStyle = "#bd9258";
    ctx.lineWidth = 2;
    roundedRect(218, 122, 524, 298, 13);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#f5dfb8";
    ctx.font = "bold 39px Georgia, serif";
    ctx.fillText(title, WIDTH / 2, 177);
    ctx.fillStyle = "#d7bc91";
    ctx.font = "18px Georgia, serif";
    lines.forEach((line, index) => ctx.fillText(line, WIDTH / 2, 222 + index * 31));
    ctx.fillStyle = "#f2c877";
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(prompt, WIDTH / 2, 374);
    ctx.fillStyle = "rgba(245, 223, 184, 0.66)";
    ctx.font = "14px Georgia, serif";
    ctx.fillText("MOVE: ← → / A D    JUMP: ↑ / W / SPACE    E: SWITCH / COLLECT / EXIT", WIDTH / 2, 402);
    ctx.restore();
  }

  function draw() {
    drawBackground();
    drawInteractiveElements();
    drawMovingHazards();
    drawCollectibleBooks();
    items.forEach((item) => item.type === "book" ? drawBook(item) : drawInk(item));
    drawPlayer();
    drawEffects();

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(190, 28, 25, ${screenFlash})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    if (gameState === GAME_STATES.INTRO) {
      drawOverlay(
        "Night Shift",
        [
          "Collect all three target books in the numbered HUD order.",
          "Red Atlas → Green Ledger → Golden Volume.",
          "Use brass switches to move shelves and lifts.",
          "Levers unlock in order; wait for shelf alignment.",
          "Dodge falling books, sliding carts, and shelf blockers.",
        ],
        "CLICK OR PRESS ENTER TO BEGIN"
      );
    } else if (gameState === GAME_STATES.PAUSED) {
      drawOverlay("Paused", ["The library waits while you plan your next move."], "PRESS P OR ESC TO RESUME");
    } else if (gameState === GAME_STATES.BOOK_COLLECTED) {
      drawOverlay("Book Collected", [`${lastCollectedBookLabel} secured.`], "SHIFT RESUMES SHORTLY");
    } else if (gameState === GAME_STATES.LEVEL_COMPLETED) {
      drawOverlay(
        "Level Complete",
        [
          `Score: ${completionScore}`,
          `Books collected: ${completionBooks}/${REQUIRED_BOOKS}`,
          `Lives remaining: ${completionLives}`,
          `Completion time: ${completionTime.toFixed(1)}s`,
        ],
        "PRESS ENTER OR CLICK TO REPLAY"
      );
    } else if (gameState === GAME_STATES.GAME_OVER) {
      const result = timeLeft <= 0 && exitDoor.locked
        ? "The shift ended before all target books were found."
        : timeLeft <= 0
          ? "The library is back in order!"
          : "The night shift got away from you.";
      drawOverlay("Game Over", [result, `Books collected: ${collectedBookIds.size}/${REQUIRED_BOOKS}`, "Ready for another round?"], "PRESS ENTER OR CLICK TO REPLAY");
    }
    ctx.save();
    ctx.globalAlpha *= 0.75 + uiTransitionAlpha * 0.25;
    drawHud();
    ctx.restore();
  }

  function startGame() {
    score = 0;
    lives = 3;
    timeLeft = ROUND_LENGTH;
    spawnClock = 0.55;
    fallingBookClock = 1.4;
    elapsed = 0;
    wrongOrderFeedback = 0;
    wrongBookId = null;
    lastCollectedBookLabel = "";
    completionTime = 0;
    completionScore = 0;
    completionBooks = 0;
    completionLives = 0;
    screenFlash = 0;
    particles.length = 0;
    playerTrail.length = 0;
    trailEmissionTimer = 0;
    items.length = 0;
    fallingBooks.length = 0;
    collectedBookIds.clear();
    collectibleBooks.forEach((book) => {
      book.collected = false;
    });
    puzzleSwitches.forEach((puzzleSwitch) => {
      puzzleSwitch.state = "idle";
      puzzleSwitch.shelf.switchTargetX = puzzleSwitch.shelfPositions[0];
      puzzleSwitch.shelf.switchMoving = false;
      puzzleSwitch.platform.route = puzzleSwitch.platformRoutes[0].map((point) => ({ ...point }));
    });
    exitDoor.locked = true;
    movingHazards.forEach((hazard) => {
      hazard.route = hazard.patternRoutes[0].slice();
      hazard.pendingRoute = null;
      hazard.warningActive = false;
      hazard.warningTimer = 0;
      hazard.x = hazard.route[0];
      hazard.targetIndex = 1;
      hazard.targetX = hazard.route[1];
      hazard.vx = 0;
    });
    interactiveElements.forEach((element) => {
      if (element.type === "movableShelf") {
        element.x = element.autoPositions[0];
        element.autoTargetIndex = 1;
        element.autoWait = element.autoInitialDelay;
        element.autoMoving = false;
        element.warningActive = false;
        element.warningTimer = 0;
        element.manualMoveReady = false;
        element.switchTargetX = element.autoPositions[0];
        element.switchMoving = false;
      } else if (element.type === "movingPlatform") {
        element.x = element.route[0].x;
        element.y = element.route[0].y;
        element.routeIndex = 1;
        element.targetX = element.route[1].x;
        element.targetY = element.route[1].y;
        element.vx = 0;
        element.vy = 0;
        element.autoWait = element.autoInitialDelay;
        element.autoMoving = false;
        element.warningActive = false;
        element.warningTimer = 0;
      } else if (element.type === "rotatingShelf") {
        element.angle = element.orientations[0];
        element.orientationIndex = 0;
        element.targetOrientationIndex = 1;
        element.targetAngle = element.orientations[1];
        element.angularVelocity = 0;
        element.rotationWait = element.rotationInitialDelay;
        element.rotating = false;
        element.warningActive = false;
        element.warningTimer = 0;
      }
    });
    updatePathwayStates();
    player.x = WIDTH / 2;
    player.y = GROUND_Y - PLAYER_HEIGHT;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.jumpReady = true;
    player.carriedByPlatform = null;
    player.facing = 1;
    player.state = "idle";
    player.animTime = 0;
    player.invulnerabilityTime = 0;
    player.damageFlash = 0;
    pointerX = null;
    keys.clear();
    leftThroughExit = false;
    exitDoor.open = false;
    transitionTo(GAME_STATES.PLAYING);
    initializeAudio();
  }

  function finishLevel() {
    if (collectedBookIds.size !== REQUIRED_BOOKS || exitDoor.locked) return false;
    exitDoor.open = true;
    leftThroughExit = true;
    completionTime = elapsed;
    completionScore = score;
    completionBooks = collectedBookIds.size;
    completionLives = lives;
    playSound("complete");
    transitionTo(GAME_STATES.LEVEL_COMPLETED);
    return true;
  }

  function spawnItem() {
    const isInk = Math.random() < Math.min(0.28, 0.16 + elapsed / 350);
    items.push({
      type: isInk ? "ink" : "book",
      x: 70 + Math.random() * (WIDTH - 140),
      y: 112 + Math.random() * 150,
      speed: (isInk ? 210 : 160) + Math.random() * 75 + Math.min(105, elapsed * 1.8),
      rotation: (Math.random() - 0.5) * 0.5,
      spin: (Math.random() - 0.5) * 1.8,
      color: bookColors[Math.floor(Math.random() * bookColors.length)],
      width: 26,
      height: 34,
    });
  }

  function update(delta) {
    uiTransitionAlpha = Math.min(1, uiTransitionAlpha + delta * 5);
    screenFlash = Math.max(0, screenFlash - delta * 1.5);
    if (gameState !== GAME_STATES.PAUSED) {
      updateParticles(delta);
      updatePlayerTrail(delta);
    }
    if (gameState === GAME_STATES.BOOK_COLLECTED) {
      stateTimer = Math.max(0, stateTimer - delta);
      if (stateTimer === 0) transitionTo(GAME_STATES.PLAYING);
      return;
    }
    if (gameState !== GAME_STATES.PLAYING) return;

    const wasGrounded = player.onGround;
    elapsed += delta;
    timeLeft = Math.max(0, ROUND_LENGTH - elapsed);
    wrongOrderFeedback = Math.max(0, wrongOrderFeedback - delta);
    if (wrongOrderFeedback === 0) wrongBookId = null;
    player.invulnerabilityTime = Math.max(0, player.invulnerabilityTime - delta);
    player.damageFlash = Math.max(0, player.damageFlash - delta);
    player.carriedByPlatform = null;
    interactiveElements.forEach((element) => {
      if (element.type === "movingPlatform") element.previousY = element.y;
    });
    updateManualShelfWarnings(delta);
    updateAutomaticShelves(delta);
    updateSwitchControlledShelves(delta);
    updateMovingPlatforms(delta);
    updateRotatingBookshelves(delta);
    updateMovingHazards(delta);

    let direction = Number(keys.has("ArrowRight") || keys.has("d"))
      - Number(keys.has("ArrowLeft") || keys.has("a"));
    if (direction === 0 && pointerX !== null && Math.abs(pointerX - player.x) > 8) {
      direction = Math.sign(pointerX - player.x);
    }
    if (direction !== 0) {
      const acceleration = player.onGround ? MOVE_ACCELERATION : AIR_ACCELERATION;
      player.vx += direction * acceleration * delta;
      player.facing = direction;
    } else if (player.vx > 0) {
      const friction = player.onGround ? FRICTION : AIR_FRICTION;
      player.vx = Math.max(0, player.vx - friction * delta);
    } else {
      const friction = player.onGround ? FRICTION : AIR_FRICTION;
      player.vx = Math.min(0, player.vx + friction * delta);
    }
    player.vx = Math.max(-MAX_RUN_SPEED, Math.min(MAX_RUN_SPEED, player.vx));
    const previousX = player.x;
    player.x += player.vx * delta;
    const halfWidth = PLAYER_WIDTH / 2;
    if (player.x < halfWidth) {
      player.x = halfWidth;
      player.vx = Math.max(0, player.vx);
    } else if (player.x > WIDTH - halfWidth) {
      player.x = WIDTH - halfWidth;
      player.vx = Math.min(0, player.vx);
    }
    const horizontalMove = player.x - previousX;
    let solids = getSolidObjects();
    for (const solid of solids) {
      if (solid.noHorizontal) continue;
      const bounds = playerAABB();
      if (!intersectsAABB(bounds, solid)) continue;
      if (solid.type === "movingHazard") takePlayerDamage();
      if (solid.type === "movableShelf" && horizontalMove !== 0 && !solid.switchControlled) {
        if (solid.manualOnly && !solid.manualMoveReady) {
          if (!solid.warningActive) {
            solid.warningActive = true;
            solid.warningTimer = MOVE_WARNING_DURATION;
          }
        } else if (tryMoveShelf(solid, horizontalMove, solids)) {
          solid.autoMoving = false;
          solid.autoWait = solid.autoInterval;
          solid.warningActive = false;
          solid.warningTimer = 0;
          solids = getSolidObjects();
          continue;
        }
      }
      if (player.vx > 0) player.x = solid.x - halfWidth;
      else if (player.vx < 0) player.x = solid.x + solid.width + halfWidth;
      player.vx = 0;
    }

    if (keys.has("ArrowDown") || keys.has("s")) {
      if (!player.onGround) player.vy = Math.min(player.vy + 850 * delta, 900);
    }
    let carriedPlatform = player.carriedByPlatform;
    if (carriedPlatform) {
      const bounds = playerAABB();
      if (bounds.right <= carriedPlatform.x || bounds.left >= carriedPlatform.x + carriedPlatform.width) {
        carriedPlatform = null;
      }
    }

    const previousBounds = playerAABB();
    let landed = Boolean(carriedPlatform);
    if (carriedPlatform) {
      player.y = carriedPlatform.y - PLAYER_HEIGHT;
      player.vy = 0;
      player.onGround = true;
    } else {
      const jumpHeld = Array.from(JUMP_KEYS).some((key) => keys.has(key));
      const gravity = player.vy < 0 && jumpHeld ? JUMP_HOLD_GRAVITY : GRAVITY;
      player.vy += gravity * delta;
      player.y += player.vy * delta;
      for (const solid of solids) {
        const bounds = playerAABB();
        const overlapsHorizontally = bounds.right > solid.x && bounds.left < solid.x + solid.width;
        if (!overlapsHorizontally) continue;
        if (solid.type === "movingHazard" && intersectsAABB(bounds, solid)) takePlayerDamage();

        const previousPlatformTop = solid.type === "movingPlatform"
          ? solid.previousY
          : solid.y;
        const crossedTop = previousBounds.bottom <= previousPlatformTop && bounds.bottom >= solid.y;
        const crossedBottom = previousBounds.top >= solid.y + solid.height
          && bounds.top <= solid.y + solid.height;
        if (solid.oneWayTop) {
          if (player.vy >= 0 && crossedTop) {
            player.y = solid.y - PLAYER_HEIGHT;
            player.vy = 0;
            player.onGround = true;
            landed = true;
            break;
          }
          continue;
        }

        if (player.vy > 0 && crossedTop) {
          player.y = solid.y - PLAYER_HEIGHT;
          player.vy = 0;
          player.onGround = true;
          landed = true;
          break;
        }
        if (player.vy < 0 && crossedBottom) {
          player.y = solid.y + solid.height;
          player.vy = 0;
          break;
        }

        if (intersectsAABB(bounds, solid)) {
          if (player.vy > 0) {
            player.y = solid.y - PLAYER_HEIGHT;
            player.vy = 0;
            player.onGround = true;
            landed = true;
          } else if (player.vy < 0) {
            player.y = solid.y + solid.height;
            player.vy = 0;
          }
          break;
        }
      }
    }
    if (!landed && player.y + PLAYER_HEIGHT >= GROUND_Y) {
      player.y = GROUND_Y - PLAYER_HEIGHT;
      player.vy = 0;
      player.onGround = true;
      landed = true;
    } else if (!landed) {
      player.onGround = false;
    }
    if (landed && !Array.from(JUMP_KEYS).some((key) => keys.has(key))) {
      player.jumpReady = true;
    }
    if (!wasGrounded && landed) playSound("land");
    player.animTime += delta;
    if (!player.onGround) player.state = player.vy < 0 ? "jumping" : "falling";
    else player.state = Math.abs(player.vx) > 25 ? "walking" : "idle";

    spawnClock -= delta;
    if (spawnClock <= 0) {
      spawnItem();
      spawnClock = Math.max(0.48, 1.08 - elapsed * 0.008) + Math.random() * 0.26;
    }
    updateFallingBooks(delta);

    for (let i = items.length - 1; i >= 0; i -= 1) {
      const item = items[i];
      item.y += item.speed * delta;
      item.rotation += item.spin * delta;

      const caught = item.x + item.width / 2 > player.x - PLAYER_WIDTH / 2
        && item.x - item.width / 2 < player.x + PLAYER_WIDTH / 2
        && item.y + item.height / 2 > player.y
        && item.y - item.height / 2 < player.y + PLAYER_HEIGHT;

      if (caught) {
        if (item.type === "book") score += 1;
        else takePlayerDamage();
        items.splice(i, 1);
        continue;
      }

      if (item.type === "book" && item.y - item.height / 2 > FLOOR_Y) {
        takePlayerDamage();
        items.splice(i, 1);
      } else if (item.y - item.height / 2 > HEIGHT) {
        items.splice(i, 1);
      }
    }

    if (lives <= 0 || timeLeft <= 0) {
      if (timeLeft <= 0 && !exitDoor.locked) exitDoor.open = true;
      transitionTo(GAME_STATES.GAME_OVER);
    }
  }

  function gameLoop(timestamp) {
    const delta = previousTime ? Math.min((timestamp - previousTime) / 1000, 0.033) : 0;
    previousTime = timestamp;
    update(delta);
    draw();
    requestAnimationFrame(gameLoop);
  }

  function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * WIDTH / bounds.width,
      y: (event.clientY - bounds.top) * HEIGHT / bounds.height,
    };
  }

  canvas.addEventListener("pointermove", (event) => {
    const point = canvasPoint(event);
    if (adjustingVolume) {
      adjustAudioAt(point.x);
      return;
    }
    pointerX = gameState === GAME_STATES.PLAYING ? point.x : null;
  });

  canvas.addEventListener("pointerdown", (event) => {
    const point = canvasPoint(event);
    canvas.focus();
    initializeAudio();
    if (handleAudioControl(point)) return;
    if (gameState === GAME_STATES.PAUSED) {
      transitionTo(GAME_STATES.PLAYING);
    } else if (gameState === GAME_STATES.INTRO
      || gameState === GAME_STATES.GAME_OVER
      || gameState === GAME_STATES.LEVEL_COMPLETED) {
      startGame();
    } else if (gameState === GAME_STATES.PLAYING) {
      pointerX = point.x;
    }
  });

  canvas.addEventListener("pointerleave", () => {
    pointerX = null;
  });

  window.addEventListener("pointerup", () => {
    adjustingVolume = false;
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "Escape"].includes(key)) event.preventDefault();
    if (["ArrowLeft", "ArrowRight", "a", "d"].includes(key)) pointerX = null;
    if (!event.repeat && key === "m") {
      initializeAudio();
      audioMuted = !audioMuted;
      updateAudioOutput();
      return;
    }
    if (!event.repeat && (key === "p" || key === "Escape")) {
      if (gameState === GAME_STATES.PLAYING) transitionTo(GAME_STATES.PAUSED);
      else if (gameState === GAME_STATES.PAUSED) transitionTo(GAME_STATES.PLAYING);
      return;
    }
    if ((key === "Enter" || key === " ") && (
      gameState === GAME_STATES.INTRO
      || gameState === GAME_STATES.GAME_OVER
      || gameState === GAME_STATES.LEVEL_COMPLETED
    )) {
      startGame();
      return;
    }
    if (gameState !== GAME_STATES.PLAYING) return;
    keys.add(key);
    if (!event.repeat && key === "e") {
      const nearbySwitch = getNearbySwitch();
      if (nearbySwitch) {
        togglePuzzleSwitch(nearbySwitch);
      } else if (getNearbyCollectible()) {
        collectNearbyBook();
      } else if (player.onGround
        && collectedBookIds.size === REQUIRED_BOOKS
        && !exitDoor.locked
        && Math.abs(player.x - (exitDoor.x + exitDoor.width / 2)) < 78) {
        finishLevel();
      }
    } else if (!event.repeat && JUMP_KEYS.has(key)) {
      if (player.onGround && player.jumpReady) {
        player.vy = JUMP_VELOCITY;
        player.onGround = false;
        player.jumpReady = false;
        player.state = "jumping";
        playSound("jump");
      } else if (!player.onGround) {
        player.jumpReady = false;
      }
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
    if (JUMP_KEYS.has(key) && !Array.from(JUMP_KEYS).some((jumpKey) => keys.has(jumpKey))) {
      if (player.vy < 0) player.vy *= JUMP_RELEASE_MULTIPLIER;
      player.jumpReady = true;
    }
  });

  window.addEventListener("blur", () => {
    keys.clear();
    pointerX = null;
    adjustingVolume = false;
    if (player.vy < 0) player.vy *= JUMP_RELEASE_MULTIPLIER;
    player.jumpReady = true;
  });

  requestAnimationFrame(gameLoop);
})();