// Shared face-api.js helpers (kiosk + employee registration)
const FACE_MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/model/';
const faceOpts = () => new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.6 });

async function loadFaceModels() {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODEL_URL)
  ]);
}

async function startCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false
  });
  video.srcObject = stream;
  await new Promise(r => video.onloadedmetadata = r);
  await video.play();
}

// Fast: finds the face and its 68 landmark points (no recognition). Used for the scan pattern.
async function detectMesh(video) {
  return faceapi.detectSingleFace(video, faceOpts()).withFaceLandmarks();
}

// Returns a 128-number array, or null when no clear face is visible.
// If a canvas is given, the scan pattern is drawn on it too.
async function readFace(video, canvas, progress, tone) {
  const det = await faceapi.detectSingleFace(video, faceOpts()).withFaceLandmarks().withFaceDescriptor();
  if (canvas) drawFaceMesh(canvas, det, progress === undefined ? 1 : progress, tone);
  return det ? Array.from(det.descriptor) : null;
}

// Makes the overlay canvas match the camera picture size
function sizeMeshCanvas(video, canvas) {
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
}

// ---- Futuristic scan pattern drawn over the face ----
const MESH_TONES = { scan: '39,224,255', ok: '61,245,160', warn: '255,184,77', bad: '255,107,122' };

function drawFaceMesh(canvas, det, progress = 1, tone = 'scan') {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!det) return;

  const rgb = MESH_TONES[tone] || MESH_TONES.scan;
  const lm = det.landmarks;
  const pts = lm.positions;
  const box = det.detection.box;
  const size = Math.max(box.width, box.height);
  const k = canvas.width / 640;           // keeps line sizes right on any camera size
  const maxD = size * 0.24;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1) A web of thin lines between nearby points
  ctx.strokeStyle = `rgba(${rgb},${0.18 + 0.25 * progress})`;
  ctx.lineWidth = 1 * k;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
      if (dx * dx + dy * dy < maxD * maxD) { ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); }
    }
  }
  ctx.stroke();

  // 2) Glowing outlines: jaw, brows, nose, eyes, mouth
  ctx.strokeStyle = `rgba(${rgb},0.95)`;
  ctx.lineWidth = 2 * k;
  ctx.shadowColor = `rgb(${rgb})`;
  ctx.shadowBlur = 10 * k;
  const line = (p, close) => {
    ctx.beginPath();
    p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    if (close) ctx.closePath();
    ctx.stroke();
  };
  line(lm.getJawOutline(), false);
  line(lm.getLeftEyeBrow(), false);
  line(lm.getRightEyeBrow(), false);
  line(lm.getNose(), false);
  line(lm.getLeftEye(), true);
  line(lm.getRightEye(), true);
  line(lm.getMouth(), true);

  // 3) Glowing dots on every point
  ctx.fillStyle = '#ffffff';
  ctx.shadowBlur = 8 * k;
  for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.2 * k, 0, Math.PI * 2); ctx.fill(); }

  // 4) Corner brackets that follow the face
  const pad = size * 0.12;
  const x = box.x - pad, y = box.y - pad, w = box.width + pad * 2, h = box.height + pad * 2;
  const c = Math.min(w, h) * 0.18;
  ctx.shadowBlur = 12 * k;
  ctx.strokeStyle = `rgb(${rgb})`;
  ctx.lineWidth = 3 * k;
  ctx.beginPath();
  ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
  ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
  ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
  ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
  ctx.stroke();

  // 5) A scan line sweeping up and down over the face
  const t = (performance.now() % 1600) / 1600;
  const sy = y + h * (t < 0.5 ? t * 2 : (1 - t) * 2);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.5, `rgba(${rgb},1)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x, sy, w, 3 * k);

  // 6) Progress bar under the face
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y + h + 10 * k, w, 5 * k);
  ctx.fillStyle = `rgb(${rgb})`;
  ctx.fillRect(x, y + h + 10 * k, w * Math.max(0, Math.min(1, progress)), 5 * k);

  ctx.restore();
}

function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dp = rad(lat2 - lat1), dl = rad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
