const feedInput = document.getElementById("feed");
const killInput = document.getElementById("kill");
const daInput = document.getElementById("da");
const dbInput = document.getElementById("db");
const brushInput = document.getElementById("brush");
const seedBtn = document.getElementById("seed");
const clearBtn = document.getElementById("clear");
const pauseBtn = document.getElementById("pause");
const statusEl = document.getElementById("status");
const metricsEl = document.getElementById("metrics");

const canvas = document.getElementById("sim");
const ctx = canvas.getContext("2d");

const gridW = 280;
const gridH = 155;

let A = new Float32Array(gridW * gridH);
let B = new Float32Array(gridW * gridH);
let nextA = new Float32Array(gridW * gridH);
let nextB = new Float32Array(gridW * gridH);

let paused = false;
let mouseDown = false;
let simSteps = 0;

function idx(x, y) {
  return y * gridW + x;
}

function resetFull() {
  for (let i = 0; i < A.length; i += 1) {
    A[i] = 1;
    B[i] = 0;
  }

  const cx = Math.floor(gridW / 2);
  const cy = Math.floor(gridH / 2);
  for (let y = cy - 10; y <= cy + 10; y += 1) {
    for (let x = cx - 10; x <= cx + 10; x += 1) {
      if (x > 1 && x < gridW - 2 && y > 1 && y < gridH - 2) {
        B[idx(x, y)] = 1;
      }
    }
  }

  simSteps = 0;
}

function seedNoise() {
  for (let y = 10; y < gridH - 10; y += 1) {
    for (let x = 10; x < gridW - 10; x += 1) {
      if (Math.random() < 0.016) {
        const r = 2 + Math.floor(Math.random() * 6);
        for (let yy = y - r; yy <= y + r; yy += 1) {
          for (let xx = x - r; xx <= x + r; xx += 1) {
            if (xx > 1 && xx < gridW - 2 && yy > 1 && yy < gridH - 2) {
              B[idx(xx, yy)] = Math.min(1, B[idx(xx, yy)] + 0.85);
            }
          }
        }
      }
    }
  }
}

function laplacian(arr, x, y) {
  const c = arr[idx(x, y)] * -1;
  const n = arr[idx(x, y - 1)] * 0.2;
  const s = arr[idx(x, y + 1)] * 0.2;
  const e = arr[idx(x + 1, y)] * 0.2;
  const w = arr[idx(x - 1, y)] * 0.2;

  const ne = arr[idx(x + 1, y - 1)] * 0.05;
  const nw = arr[idx(x - 1, y - 1)] * 0.05;
  const se = arr[idx(x + 1, y + 1)] * 0.05;
  const sw = arr[idx(x - 1, y + 1)] * 0.05;

  return c + n + s + e + w + ne + nw + se + sw;
}

function stepSim() {
  const feed = Number(feedInput.value);
  const kill = Number(killInput.value);
  const da = Number(daInput.value);
  const db = Number(dbInput.value);

  for (let y = 1; y < gridH - 1; y += 1) {
    for (let x = 1; x < gridW - 1; x += 1) {
      const i = idx(x, y);
      const a = A[i];
      const b = B[i];

      const reaction = a * b * b;
      const na = a + (da * laplacian(A, x, y) - reaction + feed * (1 - a));
      const nb = b + (db * laplacian(B, x, y) + reaction - (kill + feed) * b);

      nextA[i] = Math.max(0, Math.min(1, na));
      nextB[i] = Math.max(0, Math.min(1, nb));
    }
  }

  [A, nextA] = [nextA, A];
  [B, nextB] = [nextB, B];
  simSteps += 1;
}

function draw() {
  const image = ctx.createImageData(gridW, gridH);
  const data = image.data;

  for (let i = 0; i < A.length; i += 1) {
    const v = A[i] - B[i];
    const c = Math.max(0, Math.min(255, Math.floor((v + 0.25) * 255)));

    data[i * 4 + 0] = Math.max(0, Math.min(255, c * 0.55));
    data[i * 4 + 1] = Math.max(0, Math.min(255, c));
    data[i * 4 + 2] = Math.max(0, Math.min(255, 255 - c * 0.6));
    data[i * 4 + 3] = 255;
  }

  const tmp = document.createElement("canvas");
  tmp.width = gridW;
  tmp.height = gridH;
  tmp.getContext("2d").putImageData(image, 0, 0);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);

  statusEl.textContent = paused ? "Paused" : "Running";
  metricsEl.innerHTML = [
    `Steps: ${simSteps}`,
    `Feed: ${feedInput.value}`,
    `Kill: ${killInput.value}`,
    `Da: ${daInput.value}`,
    `Db: ${dbInput.value}`,
    `Brush: ${brushInput.value}`,
  ]
    .map((m) => `<span class="pill">${m}</span>`)
    .join("");
}

function paintAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((clientX - rect.left) / rect.width) * gridW);
  const y = Math.floor(((clientY - rect.top) / rect.height) * gridH);
  const r = Number(brushInput.value);

  for (let yy = y - r; yy <= y + r; yy += 1) {
    for (let xx = x - r; xx <= x + r; xx += 1) {
      if (xx < 1 || yy < 1 || xx >= gridW - 1 || yy >= gridH - 1) continue;
      const d = Math.hypot(xx - x, yy - y);
      if (d <= r) {
        B[idx(xx, yy)] = 1;
        A[idx(xx, yy)] = 0;
      }
    }
  }
}

function frame() {
  if (!paused) {
    for (let i = 0; i < 2; i += 1) stepSim();
  }
  draw();
  requestAnimationFrame(frame);
}

canvas.addEventListener("mousedown", (e) => {
  mouseDown = true;
  paintAt(e.clientX, e.clientY);
});
canvas.addEventListener("mousemove", (e) => {
  if (!mouseDown) return;
  paintAt(e.clientX, e.clientY);
});
window.addEventListener("mouseup", () => {
  mouseDown = false;
});

seedBtn.addEventListener("click", seedNoise);
clearBtn.addEventListener("click", resetFull);
pauseBtn.addEventListener("click", () => {
  paused = !paused;
  pauseBtn.textContent = paused ? "Resume" : "Pause";
});

resetFull();
seedNoise();
requestAnimationFrame(frame);
