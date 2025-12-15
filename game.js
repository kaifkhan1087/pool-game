// 🔴 CHANGE THIS AFTER RENDER DEPLOY
const socket = io("https://pool-game-server.onrender.com");

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const turnText = document.getElementById("turnText");

const R = 10;
const FRICTION = 0.985;

let balls = [];
let pockets = [];
let myIndex = null;
let turn = 0;
let shotActive = false;

// SOCKET EVENTS
socket.on("playerIndex", i => myIndex = i);
socket.on("turn", t => turn = t);
socket.on("shot", d => shoot(d.vx, d.vy));

// INIT POCKETS
function initPockets() {
  pockets = [
    {x:0,y:0},{x:450,y:0},{x:900,y:0},
    {x:0,y:500},{x:450,y:500},{x:900,y:500}
  ];
}

// INIT BALLS
function initBalls() {
  balls.push({x:200,y:250,vx:0,vy:0,type:"cue",color:"white"});

  const colors = [
    "yellow","blue","red","purple","orange","green","brown",
    "black",
    "yellow","blue","red","purple","orange","green","brown"
  ];

  const types = [
    "solid","solid","solid","solid","solid","solid","solid",
    "eight",
    "stripe","stripe","stripe","stripe","stripe","stripe","stripe"
  ];

  let i = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c <= r; c++) {
      balls.push({
        x: 600 + r * 18,
        y: 250 - r * 9 + c * 18,
        vx: 0,
        vy: 0,
        color: colors[i],
        type: types[i]
      });
      i++;
    }
  }
}

initPockets();
initBalls();

// INPUT (Mouse + Touch)
function getPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.touches ? e.touches[0].clientX : e.clientX) - r.left,
    y: (e.touches ? e.touches[0].clientY : e.clientY) - r.top
  };
}

canvas.addEventListener("mousedown", handleShot);
canvas.addEventListener("touchstart", handleShot);

function handleShot(e) {
  if (myIndex !== turn || shotActive) return;

  const p = getPos(e);
  const cue = balls[0];

  cue.vx = (cue.x - p.x) * 0.09;
  cue.vy = (cue.y - p.y) * 0.09;

  shotActive = true;
  socket.emit("shot", { vx: cue.vx, vy: cue.vy });
}

// SHOOT RECEIVE
function shoot(vx, vy) {
  balls[0].vx = vx;
  balls[0].vy = vy;
  shotActive = true;
}

// COLLISION
function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);

  if (d < R * 2) {
    const angle = Math.atan2(dy, dx);
    const spA = Math.hypot(a.vx, a.vy);
    const spB = Math.hypot(b.vx, b.vy);

    a.vx = spB * Math.cos(angle);
    a.vy = spB * Math.sin(angle);
    b.vx = spA * Math.cos(angle + Math.PI);
    b.vy = spA * Math.sin(angle + Math.PI);
  }
}

// POCKET CHECK
function checkPocket(b, i) {
  for (let p of pockets) {
    if (Math.hypot(b.x - p.x, b.y - p.y) < 18) {
      if (b.type === "cue") {
        b.x = 200; b.y = 250; b.vx = b.vy = 0;
      } else {
        balls.splice(i, 1);
      }
      return;
    }
  }
}

// GAME LOOP
function update() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let moving = false;

  balls.forEach((b, i) => {
    b.x += b.vx;
    b.y += b.vy;
    b.vx *= FRICTION;
    b.vy *= FRICTION;

    if (Math.abs(b.vx) > 0.1 || Math.abs(b.vy) > 0.1) moving = true;

    for (let j = i + 1; j < balls.length; j++) {
      collide(b, balls[j]);
    }

    checkPocket(b, i);

    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
  });

  turnText.innerText =
    myIndex === turn ? "🟢 Your Turn" : "🔴 Opponent Turn";

  if (!moving && shotActive) {
    shotActive = false;
    socket.emit("turnSwitch");
  }

  requestAnimationFrame(update);
}

update();

