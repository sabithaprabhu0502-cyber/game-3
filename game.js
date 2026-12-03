(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const WIDTH = 960;
  const HEIGHT = 540;
  const FLOOR_Y = 420;
  const PLAYER_Y = 448;
  const PLAYER_WIDTH = 112;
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
  const player = { x: WIDTH / 2, targetX: WIDTH / 2 };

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
    const x = player.x;
    ctx.fillStyle = "rgba(13, 10, 8, 0.36)";
    ctx.beginPath();
    ctx.ellipse(x, PLAYER_Y + 54, 70, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#25211f";
    ctx.beginPath();
    ctx.arc(x - 35, PLAYER_Y + 56, 9, 0, Math.PI * 2);
    ctx.arc(x + 35, PLAYER_Y + 56, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b07a47";
    ctx.fillRect(x - 58, PLAYER_Y + 4, 116, 8);
    ctx.fillStyle = "#70482e";
    ctx.fillRect(x - 54, PLAYER_Y + 12, 108, 38);
    ctx.fillStyle = "#a76d3e";
    ctx.fillRect(x - 51, PLAYER_Y + 13, 102, 5);
    ctx.fillStyle = "#4b3023";
    ctx.fillRect(x - 46, PLAYER_Y + 20, 92, 3);

    for (let i = 0; i < 3; i += 1) {
      const bookX = x - 34 + i * 24;
      ctx.fillStyle = bookColors[(i + 1) % bookColors.length];
      roundedRect(bookX, PLAYER_Y - 13 + (i % 2) * 3, 21, 28, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 227, 173, 0.55)";
      ctx.fillRect(bookX + 4, PLAYER_Y - 8 + (i % 2) * 3, 2, 18);
    }
    ctx.fillStyle = "#d1a46b";
    ctx.fillRect(x - 60, PLAYER_Y + 2, 120, 4);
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
    ctx.fillText("MOVE WITH  ← →  OR  A / D  •  MOUSE / TOUCH ALSO WORKS", WIDTH / 2, 402);
  }

  function draw() {
    drawBackground();
    items.forEach((item) => item.type === "book" ? drawBook(item) : drawInk(item));
    drawPlayer();
    drawHud();

    if (state === "title") {
      drawOverlay(
        "Night Shift",
        ["The shelves are restless tonight.", "Catch falling books. Don't let them hit the floor!", "Ink bottles are trouble — dodge them."],
        "CLICK OR PRESS ENTER TO BEGIN"
      );
    } else if (state === "over") {
      const result = timeLeft <= 0 ? "The library is back in order!" : "Too many books hit the floor.";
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
    player.targetX = WIDTH / 2;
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

    if (keys.has("ArrowLeft") || keys.has("a")) player.targetX -= 470 * delta;
    if (keys.has("ArrowRight") || keys.has("d")) player.targetX += 470 * delta;
    if (pointerX !== null) player.targetX = pointerX;
    player.targetX = Math.max(PLAYER_WIDTH / 2, Math.min(WIDTH - PLAYER_WIDTH / 2, player.targetX));
    player.x += (player.targetX - player.x) * Math.min(1, delta * 12);

    spawnClock -= delta;
    if (spawnClock <= 0) {
      spawnItem();
      spawnClock = Math.max(0.48, 1.08 - elapsed * 0.008) + Math.random() * 0.26;
    }

    for (let i = items.length - 1; i >= 0; i -= 1) {
      const item = items[i];
      item.y += item.speed * delta;
      item.rotation += item.spin * delta;

      const caught = item.y + item.height / 2 >= PLAYER_Y - 15
        && item.y - item.height / 2 <= PLAYER_Y + 22
        && Math.abs(item.x - player.x) < PLAYER_WIDTH / 2 - 5;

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
    if (["ArrowLeft", "ArrowRight", " "].includes(key)) event.preventDefault();
    if (["ArrowLeft", "ArrowRight", "a", "d"].includes(key)) pointerX = null;
    keys.add(key);
    if ((key === "Enter" || key === " ") && state !== "playing") startGame();
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  });

  window.addEventListener("blur", () => keys.clear());

  requestAnimationFrame(gameLoop);
})();