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
  const MAX_RUN_SPEED = 300;
  const FRICTION = 2100;
  const GRAVITY = 1500;
  const JUMP_VELOCITY = -560;
  const ROUND_LENGTH = 60;

  const bookColors = ["#b44b39", "#d4a348", "#496e64", "#405c7b", "#8d5b79"];
  const keys = new Set();
  const items = [];
  let state = "title";
  let score = 0;
  let lives = 3;
  let timeLeft = ROUND_LENGTH;
  let spawnClock = 0;
  let elapsed = 0;
  let previousTime = 0;
  let pointerX = null;
  const player = {
    x: WIDTH / 2,
    y: GROUND_Y - PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
    onGround: true,
    facing: 1,
    state: "idle",
    animTime: 0,
  };

  function roundedRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawBackground() {
    const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    wall.addColorStop(0, "#34251f");
    wall.addColorStop(0.73, "#493126");
    wall.addColorStop(0.74, "#6b4932");
    wall.addColorStop(1, "#38261e");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "rgba(255, 202, 112, 0.07)";
    ctx.fillRect(0, 0, WIDTH, 13);
    for (let shelf = 0; shelf < 3; shelf += 1) {
      const top = 72 + shelf * 104;
      const bottom = top + 76;
      ctx.fillStyle = "#231a17";
      ctx.fillRect(28, top + 5, WIDTH - 56, 76);

      let x = 43;
      while (x < WIDTH - 55) {
        const index = Math.floor((x * 7 + shelf * 11) % bookColors.length);
        const bookWidth = 19 + ((x + shelf * 13) % 17);
        const bookHeight = 42 + ((x * 3 + shelf * 9) % 29);
        ctx.fillStyle = bookColors[index];
        roundedRect(x, bottom - bookHeight, bookWidth, bookHeight, 3);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 226, 165, 0.55)";
        ctx.fillRect(x + 4, bottom - bookHeight + 8, 2, bookHeight - 16);
        ctx.fillStyle = "rgba(30, 20, 16, 0.48)";
        ctx.fillRect(x + bookWidth - 3, bottom - bookHeight + 2, 3, bookHeight - 2);
        x += bookWidth + 3;
      }

      const plank = ctx.createLinearGradient(0, bottom, 0, bottom + 13);
      plank.addColorStop(0, "#aa7545");
      plank.addColorStop(0.38, "#70472d");
      plank.addColorStop(1, "#35231b");
      ctx.fillStyle = plank;
      ctx.fillRect(25, bottom, WIDTH - 50, 13);
      ctx.fillStyle = "rgba(246, 192, 112, 0.27)";
      ctx.fillRect(29, bottom, WIDTH - 58, 2);
    }

    ctx.fillStyle = "rgba(255, 202, 124, 0.09)";
    ctx.beginPath();
    ctx.ellipse(480, 436, 360, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#3e2b21";
    ctx.fillRect(0, FLOOR_Y, WIDTH, HEIGHT - FLOOR_Y);
    ctx.fillStyle = "#9c6a3e";
    ctx.fillRect(0, FLOOR_Y, WIDTH, 7);
    ctx.fillStyle = "rgba(244, 191, 123, 0.15)";
    for (let x = 35; x < WIDTH; x += 95) {
      ctx.fillRect(x, FLOOR_Y + 18, 2, HEIGHT - FLOOR_Y - 18);
    }
    for (let y = FLOOR_Y + 49; y < HEIGHT; y += 52) {
      ctx.fillStyle = "rgba(22, 14, 11, 0.22)";
      ctx.fillRect(0, y, WIDTH, 2);
    }

    ctx.fillStyle = "rgba(255, 195, 106, 0.08)";
    ctx.beginPath();
    ctx.moveTo(420, 0);
    ctx.lineTo(540, 0);
    ctx.lineTo(720, FLOOR_Y);
    ctx.lineTo(240, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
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
  }

  function drawHud() {
    ctx.fillStyle = "rgba(28, 20, 17, 0.78)";
    roundedRect(26, 19, 255, 40, 10);
    ctx.fill();
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 20px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(`BOOKS: ${score}`, 43, 46);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 18px Georgia, serif";
    ctx.fillText("NIGHT SHIFT", WIDTH / 2, 35);
    ctx.font = "13px Georgia, serif";
    ctx.fillStyle = "rgba(244, 223, 182, 0.75)";
    ctx.fillText("THE OLD TOWN LIBRARY", WIDTH / 2, 53);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(28, 20, 17, 0.78)";
    roundedRect(WIDTH - 213, 19, 187, 40, 10);
    ctx.fill();
    ctx.fillStyle = "#f4dfb6";
    ctx.font = "bold 18px Georgia, serif";
    ctx.fillText(`${Math.ceil(timeLeft)}s`, WIDTH - 42, 45);
    ctx.textAlign = "left";
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lives ? "#d46d58" : "rgba(212, 109, 88, 0.25)";
      drawHeart(WIDTH - 192 + i * 24, 39, 8);
    }
  }

  function drawHeart(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.8);
    ctx.bezierCurveTo(x - size * 1.8, y - size * 0.1, x - size, y - size * 1.5, x, y - size * 0.6);
    ctx.bezierCurveTo(x + size, y - size * 1.5, x + size * 1.8, y - size * 0.1, x, y + size * 0.8);
    ctx.fill();
  }

  function drawOverlay(title, lines, prompt) {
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
    ctx.fillText("MOVE: ← → / A D    JUMP: ↑ / W / SPACE    QUICK DROP: ↓ / S", WIDTH / 2, 402);
  }

  function draw() {
    drawBackground();
    items.forEach((item) => item.type === "book" ? drawBook(item) : drawInk(item));
    drawPlayer();
    drawHud();

    if (state === "title") {
      drawOverlay(
        "Night Shift",
        ["The shelves are restless tonight.", "Catch falling books and dodge the ink bottles.", "Run and jump your way through the 60-second shift."],
        "CLICK OR PRESS ENTER TO BEGIN"
      );
    } else if (state === "over") {
      const result = timeLeft <= 0 ? "The library is back in order!" : "The night shift got away from you.";
      drawOverlay(
        "Shift Complete",
        [result, `You saved ${score} ${score === 1 ? "book" : "books"}.`, "Ready for another round?"],
        "CLICK OR PRESS ENTER TO PLAY AGAIN"
      );
    }
  }

  function startGame() {
    state = "playing";
    score = 0;
    lives = 3;
    timeLeft = ROUND_LENGTH;
    spawnClock = 0.55;
    elapsed = 0;
    items.length = 0;
    player.x = WIDTH / 2;
    player.y = GROUND_Y - PLAYER_HEIGHT;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.facing = 1;
    player.state = "idle";
    player.animTime = 0;
    pointerX = null;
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
    if (state !== "playing") return;
    elapsed += delta;
    timeLeft = Math.max(0, ROUND_LENGTH - elapsed);

    let direction = Number(keys.has("ArrowRight") || keys.has("d"))
      - Number(keys.has("ArrowLeft") || keys.has("a"));
    if (direction === 0 && pointerX !== null && Math.abs(pointerX - player.x) > 8) {
      direction = Math.sign(pointerX - player.x);
    }
    if (direction !== 0) {
      player.vx += direction * MOVE_ACCELERATION * delta;
      player.facing = direction;
    } else if (player.vx > 0) {
      player.vx = Math.max(0, player.vx - FRICTION * delta);
    } else {
      player.vx = Math.min(0, player.vx + FRICTION * delta);
    }
    player.vx = Math.max(-MAX_RUN_SPEED, Math.min(MAX_RUN_SPEED, player.vx));
    player.x += player.vx * delta;
    const halfWidth = PLAYER_WIDTH / 2;
    if (player.x < halfWidth) {
      player.x = halfWidth;
      player.vx = Math.max(0, player.vx);
    } else if (player.x > WIDTH - halfWidth) {
      player.x = WIDTH - halfWidth;
      player.vx = Math.min(0, player.vx);
    }

    if (keys.has("ArrowDown") || keys.has("s")) {
      if (!player.onGround) player.vy = Math.min(player.vy + 850 * delta, 900);
    }
    player.vy += GRAVITY * delta;
    player.y += player.vy * delta;
    if (player.y + PLAYER_HEIGHT >= GROUND_Y) {
      player.y = GROUND_Y - PLAYER_HEIGHT;
      player.vy = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }
    player.animTime += delta;
    if (!player.onGround) player.state = player.vy < 0 ? "jumping" : "falling";
    else player.state = Math.abs(player.vx) > 25 ? "walking" : "idle";

    spawnClock -= delta;
    if (spawnClock <= 0) {
      spawnItem();
      spawnClock = Math.max(0.48, 1.08 - elapsed * 0.008) + Math.random() * 0.26;
    }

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
        else lives -= 1;
        items.splice(i, 1);
        continue;
      }

      if (item.type === "book" && item.y - item.height / 2 > FLOOR_Y) {
        lives -= 1;
        items.splice(i, 1);
      } else if (item.y - item.height / 2 > HEIGHT) {
        items.splice(i, 1);
      }
    }

    if (lives <= 0 || timeLeft <= 0) state = "over";
  }

  function gameLoop(timestamp) {
    const delta = previousTime ? Math.min((timestamp - previousTime) / 1000, 0.05) : 0;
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
    pointerX = canvasPoint(event).x;
  });

  canvas.addEventListener("pointerdown", (event) => {
    const point = canvasPoint(event);
    pointerX = point.x;
    canvas.focus();
    if (state !== "playing") startGame();
  });

  canvas.addEventListener("pointerleave", () => {
    pointerX = null;
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(key)) event.preventDefault();
    if (["ArrowLeft", "ArrowRight", "a", "d"].includes(key)) pointerX = null;
    keys.add(key);
    if ((key === "Enter" || key === " ") && state !== "playing") startGame();
    else if (!event.repeat && state === "playing" && ["ArrowUp", "w", " "].includes(key) && player.onGround) {
      player.vy = JUMP_VELOCITY;
      player.onGround = false;
      player.state = "jumping";
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  });

  window.addEventListener("blur", () => keys.clear());

  requestAnimationFrame(gameLoop);
})();