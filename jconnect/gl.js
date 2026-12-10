import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
function studioEnv(gen = pmrem) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: 0x5c5f69, side: THREE.BackSide })));
  const lf = (w, h, x, y, z, k, col = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lf(14, 5, 0, 12, 3, 3.2); lf(2.2, 12, -11, 1, 4, 2.4); lf(2.2, 12, 11, 2, -3, 1.8); lf(12, 1.4, 0, -6, 9, 1.2); lf(4, 4, 6, 5, 10, 4.5, 0xfff1e0); lf(7, 7, -5, 3, -11, 1.1, 0xd4ff3a); lf(3, 8, 9, -2, 8, 1.6, 0xdfe6ff); lf(18, 10, 0, -12, 2, 1.5); lf(8, 5, -6, -8, 6, 1.4);
  return gen.fromScene(s, 0.02).texture;
}
scene.environment = studioEnv();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
camera.position.set(0, 0, 12);
const key = new THREE.DirectionalLight(0xfff4ea, 1.5); key.position.set(4, 6, 8); scene.add(key);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 30 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 4;
const rim = new THREE.DirectionalLight(0xd4ff3a, 0.9); rim.position.set(-6, 3, -5); scene.add(rim);
const fill = new THREE.DirectionalLight(0x9fb0ff, 0.35); fill.position.set(-5, -3, 6); scene.add(fill);
// cool edge light from back-right: keeps dark aluminium and titanium edges separated from dark backgrounds
const edge = new THREE.DirectionalLight(0xe6ecff, 0.85); edge.position.set(7, 2, -6); scene.add(edge);
scene.add(new THREE.AmbientLight(0xffffff, 0.22));

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sm = t => (t = clamp(t), t * t * (3 - 2 * t));
const lerp = (a, b, t) => a + (b - a) * t;
const win = (c, a, b) => clamp((c - a) / (b - a)); // 0→1 inside [a,b]
const bump = (c, a, b) => Math.sin(Math.PI * win(c, a, b)); // 0→1→0
const FONT = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------------- materials ---------------- */
const M = {
  alu: new THREE.MeshPhysicalMaterial({ color: 0xc8cad0, metalness: 1, roughness: .3 }),
  dark: new THREE.MeshPhysicalMaterial({ color: 0x2a2b30, metalness: .9, roughness: .32 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x060606, roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .05 }),
  pad: new THREE.MeshPhysicalMaterial({ color: 0xb9bbc1, metalness: .8, roughness: .45 }),
  band: new THREE.MeshPhysicalMaterial({ color: 0xff6a3d, roughness: .65, metalness: 0, sheen: .5, side: THREE.DoubleSide }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: .05, clearcoat: 1 }),
  lime: new THREE.MeshBasicMaterial({ color: 0xd4ff3a, toneMapped: false }),
  glow: new THREE.MeshBasicMaterial({ color: 0xd4ff3a, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
};
const box = (w, h, d, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r), m);
function roundedPlane(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 12), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
  return g;
}

/* ---------------- screen textures (2D canvas UIs, redrawn with state) ---------------- */
function screen(W, H, draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const s = { tex, W, H, st: {}, redraw: (st = s.st) => { s.st = st; ctx.clearRect(0, 0, W, H); draw(ctx, W, H, st); tex.needsUpdate = true; } };
  s.redraw(); return s;
}
function rr(c, x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); }
function tx(c, s, x, y, size, weight = 600, color = '#111', align = 'left') { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); }
function ripple(c, W, H, tap, col = 'rgba(47,59,255,') { if (!tap || tap.a <= 0 || tap.a >= 1) return; const x = tap.u * W, y = tap.v * H, a = tap.a; c.beginPath(); c.arc(x, y, 16 + a * 70, 0, 7); c.fillStyle = col + (.28 * (1 - a)) + ')'; c.fill(); c.beginPath(); c.arc(x, y, 14, 0, 7); c.fillStyle = col + (.35 * (1 - a)) + ')'; c.fill(); }
function check(c, x, y, r, on) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = on ? '#19c37d' : '#fff'; c.fill(); if (!on) { c.strokeStyle = '#bbb'; c.lineWidth = 3; c.stroke(); } else { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - r * .45, y); c.lineTo(x - r * .1, y + r * .38); c.lineTo(x + r * .5, y - r * .35); c.stroke(); } }
const visits = [['서초동 박OO', '09:00'], ['역삼동 이OO', '10:30'], ['대치동 최OO', '12:00'], ['논현동 정OO', '14:00'], ['삼성동 한OO', '15:30'], ['도곡동 윤OO', '17:00'], ['개포동 장OO', '18:30'], ['일원동 서OO', '19:30'], ['수서동 문OO', '20:30']];

function drawDash(c, W, H, st) {
  const t = st.t || 0, hov = st.hov ?? -1;
  rr(c, 0, 0, W, H, 0, '#ffffff');
  rr(c, 0, 0, W, 64, 0, '#1b1b1d'); tx(c, 'j● Housekeeper', 28, 42, 24, 800, '#fff'); rr(c, W / 2 - 220, 16, 440, 32, 8, '#2c2c30'); tx(c, '⌕  검색', W / 2 - 200, 39, 17, 500, '#8d8d92');
  rr(c, 0, 64, 230, H - 64, 0, '#f3f2ee');
  ['대시보드', '예약', '직원 배정', '방문 기록', '고객', '결제', '공지'].forEach((s, i) => { if (!i) rr(c, 14, 84, 202, 40, 8, '#fff'); tx(c, s, 30, 111 + i * 48, 19, i ? 500 : 700, i ? '#666' : '#000'); });
  rr(c, 270, 96, 140, 30, 15, '#ecebff'); tx(c, '● 오늘의 운영', 286, 117, 15, 700, '#4b3dff');
  const done = st.done ?? 5;
  tx(c, `방문 12건 중 ${done}건 완료.`, 270, 178, 44, 800); tx(c, st.fixed ? '모든 배정이 끝났어요.' : '14시 배정이 비어 있어요.', 270, 230, 44, 800);
  [['오늘 방문', '12', '#111'], ['완료', '' + done, '#111'], ['미배정', st.fixed ? '0' : '1', st.fixed ? '#111' : '#ff6a3d']].forEach(([a, b, col], i) => { const x = 270 + i * 238; c.strokeStyle = '#e8e8e8'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, 262, 222, 104, 12); c.stroke(); tx(c, a, x + 18, 296, 16, 500, '#888'); tx(c, b, x + 18, 348, 42, 800, col); });
  c.strokeStyle = '#e8e8e8'; c.beginPath(); c.roundRect(270, 386, 698, H - 420, 12); c.stroke();
  for (let i = 0; i < 12; i++) { const on = i < done, h = on ? 150 : 50 + ((i * 37 + Math.floor(t)) % 90); rr(c, 292 + i * 56, H - 50 - h, 40, h, 5, i === hov ? '#D4FF3A' : on ? '#2F3BFF' : '#e3e2ff'); }
  if (hov >= 0) { const x = 292 + hov * 56; rr(c, x - 40, H - 250, 140, 54, 10, '#111'); tx(c, `${8 + hov}시 · 배정 ${hov < done ? '완료' : '대기'}`, x + 30, H - 215, 17, 700, '#fff', 'center'); }
  if (st.cur) { const [x, y] = st.cur; c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 34); c.lineTo(9, 26); c.lineTo(16, 41); c.lineTo(22, 38); c.lineTo(15, 24); c.lineTo(27, 24); c.closePath(); c.fillStyle = '#111'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.restore(); if (st.click > 0 && st.click < 1) { c.beginPath(); c.arc(x, y, 10 + st.click * 40, 0, 7); c.strokeStyle = `rgba(47,59,255,${1 - st.click})`; c.lineWidth = 4; c.stroke(); } }
  if (st.flash > 0) { c.strokeStyle = `rgba(212,255,58,${st.flash})`; c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14); }
  ripple(c, W, H, st.tap);
}
function drawCMS(c, W, H, st) {
  const title = st.title ?? '사전등록 오픈';
  rr(c, 0, 0, W, H, 0, '#fff'); rr(c, 0, 0, W, 60, 0, '#1b1b1d'); tx(c, 'CMS · 캠페인', 26, 40, 22, 800, '#fff');
  const g = c.createLinearGradient(30, 90, W - 30, 340); g.addColorStop(0, '#2F3BFF'); g.addColorStop(1, '#9aa0ff');
  rr(c, 30, 90, W - 60, 260, 16, g); tx(c, title, 62, 170, 54, 800, '#fff'); tx(c, '12.10 — 12.24', 62, 220, 24, 600, 'rgba(255,255,255,.8)');
  if (st.caret) { c.font = `800 54px ${FONT}`; const w = c.measureText(title).width; rr(c, 66 + w, 124, 5, 58, 2, '#D4FF3A'); }
  rr(c, 30, 380, W - 200, 54, 10, '#f1f0eb'); tx(c, st.caret ? '입력 중…' : '저장됨 · 방금', 50, 415, 20, 600, '#888');
  rr(c, W - 160, 380, 130, 54, 10, st.pub ? '#D4FF3A' : '#111'); tx(c, st.pub ? '게시됨 ✓' : '게시', W - 95, 416, 22, 800, st.pub ? '#000' : '#fff', 'center');
  for (let i = 0; i < 3; i++) { rr(c, 30 + i * ((W - 60) / 3), 460, (W - 60) / 3 - 14, H - 490, 12, ['#f4f3ef', '#eef0ff', '#f6ffe0'][i]); }
}
function drawKeys(c, W, H, st) {
  rr(c, 0, 0, W, H, 0, '#16161a');
  const rows = 5, cols = 14, pw = W / cols, ph = H / rows, hot = st.hot || [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    let x = k * pw + 4, w = pw - 8; if (r === 4 && k > 4 && k < 10) continue; if (r === 4 && k === 4) w = pw * 6 - 8;
    const on = hot.some(([u, v]) => u * W >= x && u * W <= x + w && v * H >= r * ph && v * H <= (r + 1) * ph);
    rr(c, x, r * ph + 4, w, ph - 8, 8, on ? '#D4FF3A' : '#2a2a30');
  }
}
function drawPhone(c, W, H, st) {
  const s = st.scroll || 0, done = st.done || new Set([0, 1, 2]);
  rr(c, 0, 0, W, H, 0, '#fff');
  c.save(); c.beginPath(); c.rect(0, 280, W, H - 280); c.clip(); c.translate(0, -s);
  visits.forEach(([n, t], i) => { const y = 296 + i * 118, d = done.has(i); rr(c, 40, y, W - 80, 100, 24, st.hot === i ? '#ecebff' : '#f4f3ef'); check(c, 92, y + 50, 20, d); tx(c, n, 132, y + 60, 32, 700, d ? '#999' : '#111'); tx(c, t, W - 66, y + 60, 28, 500, '#888', 'right'); });
  c.restore();
  rr(c, 0, 0, W, 280, 0, '#fff');
  tx(c, '9:41', 60, 64, 30, 700); rr(c, W / 2 - 110, 26, 220, 62, 31, '#000');
  const n = 2 + done.size;
  tx(c, '현장 직원 앱 · 김매니저', 48, 160, 28, 500, '#888'); tx(c, `오늘 방문 ${n}/12`, 48, 222, 56, 800);
  rr(c, 48, 252, W - 96, 14, 7, '#eee'); rr(c, 48, 252, (W - 96) * n / 12, 14, 7, '#2F3BFF');
  ripple(c, W, H, st.tap);
  if (st.toast > 0) { const y = H - 60 - 120 * ease(clamp(st.toast)); rr(c, 40, y, W - 80, 96, 48, '#111'); tx(c, st.toastFull || `✓  ${st.toastTxt || ''} 체크인`, W / 2, y + 60, 30, 700, '#D4FF3A', 'center'); }
}
const KB = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
function drawChat(c, W, H, st) {
  const n = st.n ?? 3, typed = st.typed ?? '', kb = st.kb || 0;
  rr(c, 0, 0, W, H, 0, '#bacee0'); tx(c, '9:41', 60, 64, 30, 700); rr(c, W / 2 - 110, 26, 220, 62, 31, '#000');
  tx(c, 'J-Connect 개발자', W / 2, 160, 32, 800, '#111', 'center');
  const bub = (s, y, me, w) => { const x = me ? W - 40 - w : 40; rr(c, x, y, w, s.length * 58 + 30, 28, me ? '#fee500' : '#fff'); s.forEach((l, i) => tx(c, l, x + 28, y + 62 + i * 58, 32, 500)); };
  const lift = kb * 380;
  c.save(); c.translate(0, -lift * .55);
  if (n > 0) bub(['예약 알림을 직원분들이', '워치로 받을 수 있을까요?'], 220, 1, 470);
  if (n > 1) bub(['가능합니다. 워치에는', '‘지금 할 일’만 보내는 게', '좋아요.'], 410, 0, 470);
  if (n > 2) bub(['금요일까지 시안', '공유드릴게요 🙂'], 670, 0, 380);
  if (st.dots) { const y = n > 1 ? 880 : 410; rr(c, 40, y, 150, 80, 40, '#fff'); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(82 + i * 32, y + 40, 9, 0, 7); c.fillStyle = `rgba(0,0,0,${.25 + .5 * (Math.floor(st.dots * 3) % 3 === i)})`; c.fill(); } }
  c.restore();
  const iy = H - 150 - lift;
  rr(c, 40, iy, W - 80, 96, 48, '#fff'); tx(c, typed || '메시지 입력', 84, iy + 60, 30, 500, typed ? '#111' : '#aaa');
  if (typed) { c.beginPath(); c.arc(W - 92, iy + 48, 34, 0, 7); c.fillStyle = st.send ? '#D4FF3A' : '#fee500'; c.fill(); tx(c, '↑', W - 92, iy + 60, 34, 800, '#111', 'center'); }
  if (kb > 0) {
    const ky = H - 380 * kb; rr(c, 0, ky, W, 380, 0, '#d1d5db'); const hot = st.tap && st.tap.a < 1 ? st.tap : null;
    KB.forEach((row, r) => [...row].forEach((ch, k) => { const kw = (W - 20) / 10, x = 10 + k * kw + r * kw * .5, y = ky + 20 + r * 92; const on = hot && hot.u * W > x && hot.u * W < x + kw && hot.v * H > y && hot.v * H < y + 84; rr(c, x + 4, y, kw - 8, 80, 12, on ? '#D4FF3A' : '#fff'); tx(c, ch, x + kw / 2, y + 54, 30, 500, '#111', 'center'); }));
    rr(c, 120, ky + 296, W - 240, 70, 12, '#fff');
  }
  ripple(c, W, H, st.tap, 'rgba(0,0,0,');
}
function drawOps(c, W, H, st) {
  const t = st.t || 0, s = st.scroll || 0;
  rr(c, 0, 0, W, H, 0, '#1a1d21');
  const rows = [['● UP', `api.service · 200 · ${60 + (Math.floor(t * 7) % 40)}ms`, '#2bd389'], ['● OK', 'ssl · admin · D-62', '#2bd389'], st.fixed ? ['● RECOVERED', 'tcp:5432 · 자동 재시작 · 41s', '#D4FF3A'] : ['▲ WARN', 'tcp:5432 · 재시도 2/3', '#ffb020'], ['● OK', 'cpu · web-01 · 41%', '#2bd389'], ['● OK', 'disk · db-01 · 63%', '#2bd389'], ['● UP', 'admin.web · 200 · 120ms', '#2bd389'], ['● OK', 'backup · 03:00 · 완료', '#2bd389'], ['● UP', 'push · fcm · 정상', '#2bd389']];
  c.save(); c.beginPath(); c.rect(0, 200, W, H - 200); c.clip(); c.translate(0, -s);
  rows.forEach(([a, m, col], i) => { const y = 240 + i * 150, warn = i === 2; rr(c, 50, y, W - 100, 126, 18, warn ? (st.fixed ? 'rgba(212,255,58,.12)' : 'rgba(255,176,32,.14)') : 'rgba(255,255,255,.05)'); rr(c, 78, y + 30, 66, 66, 14, '#D4FF3A'); tx(c, 'j', 111, y + 79, 40, 800, '#000', 'center'); tx(c, a, 174, y + 58, 30, 800, col); tx(c, m, 174, y + 100, 30, 500, '#d1d2d3'); if (warn && !st.fixed) { rr(c, W - 250, y + 34, 170, 58, 29, '#ffb020'); tx(c, '재시작', W - 165, y + 74, 28, 800, '#111', 'center'); } });
  c.restore();
  rr(c, 0, 0, W, 200, 0, '#1a1d21'); tx(c, '# ops-alerts', 60, 110, 56, 800, '#fff'); tx(c, '모니터링 · 24/7', 60, 170, 32, 500, '#8a8d91');
  ripple(c, W, H, st.tap, 'rgba(212,255,58,');
}
function drawHK(c, W, H, st) {
  rr(c, 0, 0, W, H, 0, '#fff'); rr(c, 0, 0, W, 120, 0, '#111'); tx(c, 'j● Housekeeper', 60, 78, 44, 800, '#fff');
  tx(c, '12월 일정', 60, 220, 64, 800); tx(c, `이번 주 방문 48건 · 미배정 ${st.fixed ? 1 : 2}건`, 60, 280, 32, 500, '#888');
  ['월', '화', '수', '목', '금'].forEach((d, i) => tx(c, d, 110 + i * 150, 360, 30, 700, '#888', 'center'));
  for (let r = 0; r < 6; r++) for (let i = 0; i < 5; i++) {
    const target = r === 2 && i === 3, on = (r * 5 + i) % 3 !== 0 || (target && st.fixed), col = target && st.flash ? '#D4FF3A' : (r + i) % 4 === 0 ? '#D4FF3A' : on ? '#e3e2ff' : '#f4f3ef';
    rr(c, 44 + i * 150, 390 + r * 150, 132, 130, 18, col); if (on) tx(c, ['김', '이', '박', '최'][(r + i) % 4] + '매니저', 110 + i * 150, 470 + r * 150, 24, 600, '#333', 'center');
  }
  rr(c, 44, H - 170, W - 88, 110, 26, '#2F3BFF'); tx(c, '+ 방문 배정', W / 2, H - 100, 38, 800, '#fff', 'center');
}
function drawWatch(c, W, H, st) {
  const wake = st.wake ?? 1, ring = st.ring ?? .42;
  rr(c, 0, 0, W, H, 0, '#000');
  c.globalAlpha = .25 + .75 * wake;
  if (st.note) { rr(c, 14, 16, W - 28, 108, 26, '#1f1f22'); tx(c, st.noteA || '14:00 방문 시작', 34, 62, 27, 800, '#fff'); tx(c, st.noteB || '논현동 정OO', 34, 102, 24, 500, '#aaa'); }
  else tx(c, '10:09', W / 2, 66, 34, 600, '#bbb', 'center');
  const cy = st.note ? 200 : 172, R = st.note ? 52 : 62;
  c.lineWidth = 20; c.lineCap = 'round'; c.strokeStyle = '#2b2b2e'; c.beginPath(); c.arc(W / 2, cy, R, 0, 7); c.stroke();
  c.strokeStyle = '#D4FF3A'; c.beginPath(); c.arc(W / 2, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring); c.stroke();
  tx(c, st.done ? '✓' : '5', W / 2, cy + 18, 48, 800, '#fff', 'center');
  rr(c, 34, 282, W - 68, 64, 32, st.done ? '#2a2a2e' : '#D4FF3A'); tx(c, st.done ? '완료' : '체크인', W / 2, 325, 28, 800, st.done ? '#D4FF3A' : '#000', 'center');
  c.globalAlpha = 1; ripple(c, W, H, st.tap, 'rgba(255,255,255,');
}
const TAU = Math.PI * 2;
const rnd = (k, s = 0) => { const x = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const Q0 = new URLSearchParams(location.search);
/* ---------------- devices ----------------
   One unit = 89.4 mm (iPhone 16 Pro width 71.5 mm = .8). Every model is built in, or scaled to, this unit
   through userData.real, so devices that share a scene keep their true size relationship. */
Object.assign(M, {
  titan: new THREE.MeshPhysicalMaterial({ color: 0x8e8c87, metalness: 1, roughness: .3, envMapIntensity: 1.2 }),
  silver: new THREE.MeshPhysicalMaterial({ color: 0xd4d5d8, metalness: 1, roughness: .24, envMapIntensity: 1.15 }),
  space: new THREE.MeshPhysicalMaterial({ color: 0x3b3d43, metalness: 1, roughness: .33 }),
  midnight: new THREE.MeshPhysicalMaterial({ color: 0x2a2d35, metalness: 1, roughness: .22, envMapIntensity: 1.3 }),
  watchAlu: new THREE.MeshPhysicalMaterial({ color: 0xcfd0d4, metalness: 1, roughness: .27, envMapIntensity: 1.15 }),
  bglass: new THREE.MeshPhysicalMaterial({ color: 0x040405, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.3 }),
  frost: new THREE.MeshPhysicalMaterial({ color: 0x3a3b40, roughness: .55, metalness: .1, clearcoat: .25, clearcoatRoughness: .5 }),
  frostL: new THREE.MeshPhysicalMaterial({ color: 0xc9cacd, roughness: .5, metalness: .2, clearcoat: .25, clearcoatRoughness: .5 }),
  lensG: new THREE.MeshPhysicalMaterial({ color: 0x07080c, roughness: .03, metalness: .3, clearcoat: 1, iridescence: .9, iridescenceIOR: 1.7, iridescenceThicknessRange: [200, 600] }),
  lensIn: new THREE.MeshPhysicalMaterial({ color: 0x0b1020, roughness: .15, metalness: .6 }),
  flash: new THREE.MeshPhysicalMaterial({ color: 0xf2ead0, roughness: .3, transmission: 0, clearcoat: 1 }),
  keycap: new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: .62, metalness: .05 }),
  well: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .8 }),
  track: new THREE.MeshPhysicalMaterial({ color: 0xb4b6ba, metalness: .55, roughness: .3, clearcoat: .6, clearcoatRoughness: .15 }),
  cover: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .2, metalness: 0, clearcoat: .22, clearcoatRoughness: .18, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: .06 }),
  sensor: new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: .1, clearcoat: 1 }),
  sensorRing: new THREE.MeshPhysicalMaterial({ color: 0x2b2d33, roughness: .35, metalness: .2, clearcoat: .8 }),
  // fluoroelastomer sport band: matte, soft sheen, no gloss
  band: new THREE.MeshPhysicalMaterial({ color: 0xe0623f, roughness: .64, metalness: 0, sheen: .35, sheenRoughness: .8, sheenColor: new THREE.Color(0xffb196), clearcoat: .06, clearcoatRoughness: .7 }),
  slot: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: .7 }),
  spaceBlack: new THREE.MeshPhysicalMaterial({ color: 0x2c2d31, metalness: .85, roughness: .36, envMapIntensity: 1.35, clearcoat: .15, clearcoatRoughness: .4 }),
  blackTi: new THREE.MeshPhysicalMaterial({ color: 0x3a3a3d, metalness: 1, roughness: .28, envMapIntensity: 1.3 }),
  trackD: new THREE.MeshPhysicalMaterial({ color: 0x2a2b2f, metalness: .6, roughness: .32, clearcoat: .7, clearcoatRoughness: .12 }),
});
const REAL = { phone: 1, watch: 1, tablet: 177.5 / 89.4 / 1.9, laptop: 304 / 89.4 / 3.0, desktop: 547 / 89.4 / 3.9 };
function rrShape(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
// rounded-rect slab with soft edge bevel, centered, thickness along Z
function slab(w, h, r, d, b, mat, seg = 5) { const geo = new THREE.ExtrudeGeometry(rrShape(w - 2 * b, h - 2 * b, Math.max(.001, r - b)), { depth: Math.max(.0005, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 24 }); geo.translate(0, 0, -(d - 2 * b) / 2); return new THREE.Mesh(geo, mat); }
function disc(r, h, mat, seg = 48) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.rotation.x = Math.PI / 2; return m; }
function lens(g, x, y, z, r) { // ring + coated glass + inner element, facing −Z
  const ring = disc(r, .03, M.silver); ring.position.set(x, y, z); g.add(ring);
  const gl = disc(r * .8, .034, M.lensG); gl.position.set(x, y, z); g.add(gl);
  const inn = new THREE.Mesh(new THREE.CircleGeometry(r * .38, 32), M.lensIn); inn.position.set(x, y, z - .0175); inn.rotation.y = Math.PI; g.add(inn);
}
function addScreen(g, w, h, r, s, z, lit) {
  const mat = lit ? M.well : new THREE.MeshStandardMaterial({ map: s.tex, emissiveMap: s.tex, emissive: 0xffffff, emissiveIntensity: 1, color: 0x101010, roughness: .9, metalness: 0, toneMapped: false });
  const m = new THREE.Mesh(roundedPlane(w, h, r), mat); m.position.z = z; m.userData = { w, h, s }; g.add(m); g.userData.scr = m;
  if (!lit) { const c = new THREE.Mesh(roundedPlane(w, h, r), M.cover); c.position.z = z + .002; c.userData.noShadow = true; g.add(c); }
  return m;
}
function makePhone(s) { // iPhone 16 Pro: 71.5 × 149.6 × 8.25 mm
  const g = new THREE.Group(), W = .8, H = 1.673, D = .092;
  g.add(slab(W, H, .13, D, .018, M.blackTi));
  const front = new THREE.Mesh(roundedPlane(W - .022, H - .022, .117), M.bglass); front.position.z = D / 2 + .0005; g.add(front);
  const back = new THREE.Mesh(roundedPlane(W - .022, H - .022, .117), M.frost); back.position.z = -D / 2 - .0005; back.rotation.y = Math.PI; g.add(back);
  addScreen(g, .748, 1.62, .1, s, D / 2 + .0015);
  // action button + volume (left), side button + camera control (right, flush sapphire)
  [[-1, .5, .07], [-1, .34, .13], [-1, .18, .13], [1, .3, .2]].forEach(([sd, y, h]) => { const b = slab(.03, h, .012, .03, .008, M.blackTi, 3); b.rotation.y = Math.PI / 2; b.position.set(sd * (W / 2 + .004), y, 0); g.add(b); });
  const cc = slab(.026, .2, .012, .02, .006, M.bglass, 3); cc.rotation.y = Math.PI / 2; cc.position.set(W / 2 + .002, -.22, 0); g.add(cc);
  // antenna bands
  [[-1, .62], [1, .62], [-1, -.62], [1, -.62]].forEach(([sd, y]) => { const a = new THREE.Mesh(new THREE.BoxGeometry(.006, .018, D * .72), M.frost); a.position.set(sd * (W / 2 + .0005), y, 0); g.add(a); });
  const pl = slab(.38, .38, .09, .02, .007, M.frost); pl.position.set(-.17, .56, -D / 2 - .008); g.add(pl);
  const z = -D / 2 - .028; lens(g, -.265, .655, z, .068); lens(g, -.265, .465, z, .068); lens(g, -.095, .56, z, .068);
  const fl = disc(.026, .01, M.flash); fl.position.set(-.075, .695, -D / 2 - .018); g.add(fl);
  const ld = disc(.022, .01, M.sensor); ld.position.set(-.075, .425, -D / 2 - .018); g.add(ld);
  g.userData.real = REAL.phone; return g;
}
function makeTablet(s) {
  const g = new THREE.Group(), W = 1.9, H = 2.62, D = .058;
  g.add(slab(W, H, .16, D, .012, M.silver));
  const f = new THREE.Mesh(roundedPlane(W - .02, H - .02, .15), M.bglass); f.position.z = D / 2 + .0005; g.add(f);
  addScreen(g, 1.78, 2.5, .09, s, D / 2 + .0015);
  const pl = slab(.36, .36, .1, .014, .005, M.silver); pl.position.set(-.7, 1.05, -D / 2 - .006); g.add(pl);
  const z = -D / 2 - .02; lens(g, -.78, 1.13, z, .06); lens(g, -.78, .97, z, .06);
  const fl = disc(.025, .01, M.flash); fl.position.set(-.62, 1.13, -D / 2 - .013); g.add(fl);
  const b = slab(.2, .03, .012, .02, .006, M.silver, 3); b.position.set(.6, H / 2 + .006, 0); b.rotation.x = Math.PI / 2; g.add(b);
  [.75, .55].forEach(y => { const v = slab(.03, .14, .012, .02, .006, M.silver, 3); v.rotation.y = Math.PI / 2; v.position.set(W / 2 + .006, y, 0); g.add(v); });
  g.userData.real = REAL.tablet; return g;
}
function makeLaptop(s) {
  const g = new THREE.Group(), BW = 3.0, BD = 2.05, BT = .07;
  const base = slab(BW, BD, .11, BT, .02, M.spaceBlack); base.rotation.x = -Math.PI / 2; g.add(base);
  const top = BT / 2;
  const kbg = new THREE.Group(); kbg.rotation.x = -Math.PI / 2; kbg.position.set(0, top + .0008, -.33); g.add(kbg);
  const kb = addScreen(kbg, 2.66, 1.02, .05, null, 0, true);
  const rows = [[14, .1], [14, .16], [14, .16], [13, .16], [12, .16], [10, .16]];
  const keys = []; rows.forEach(([n, d], ri) => { const z = -.48 + ri * .19 - (ri ? .03 : 0); const ww = 2.56 / n; for (let k = 0; k < n; k++) { let w = ww - .03; if (ri === 5 && k === 4) w = ww * 3 - .03; if (ri === 5 && (k === 5 || k === 6)) continue; keys.push({ x: -1.28 + ww * (k + (ri === 5 && k === 4 ? 1.5 : .5)), z, w, d }); } });
  const kgeo = new RoundedBoxGeometry(1, .03, 1, 2, .012), inst = new THREE.InstancedMesh(kgeo, M.keycap, keys.length);
  const dm = new THREE.Object3D(), lime = new THREE.Color(0xd4ff3a), dark = new THREE.Color(0xffffff);
  const place = (k, i, dn) => { dm.position.set(k.x, top + .018 - dn * .012, k.z); dm.scale.set(k.w, 1, k.d); dm.updateMatrix(); inst.setMatrixAt(i, dm.matrix); };
  keys.forEach((k, i) => { place(k, i, 0); inst.setColorAt(i, dark); }); g.add(inst);
  const tp = new THREE.Mesh(roundedPlane(1.25, .76, .05), M.trackD); tp.rotation.x = -Math.PI / 2; tp.position.set(0, top + .0008, .58); g.add(tp);
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 24), M.space); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, top, -BD / 2 + .02); g.add(hinge);
  const lid = new THREE.Group(); lid.position.set(0, top, -BD / 2 + .02); g.add(lid);
  const inner = new THREE.Group(); inner.position.y = .985; lid.add(inner);
  const panel = slab(BW, 1.97, .11, .034, .01, M.spaceBlack); panel.position.z = -.002; inner.add(panel);
  const bz = new THREE.Mesh(roundedPlane(BW - .03, 1.94, .1), M.bglass); bz.position.z = .0155; inner.add(bz);
  const scr = addScreen(inner, 2.84, 1.78, .03, s, .0165);
  const notch = new THREE.Mesh(roundedPlane(.3, .08, .025), M.bglass); notch.position.set(0, .89, .019); inner.add(notch);
  lid.rotation.x = -.28;
  g.userData = { real: REAL.laptop, lid, scr, kb, press(hot) { keys.forEach((k, i) => { const on = hot.some(([u, v]) => { const x = (u - .5) * 2.66, z = -.33 + (v - .5) * 1.02; return Math.abs(x - k.x) < k.w / 2 + .01 && Math.abs(z - k.z) < k.d / 2 + .02; }); place(k, i, on ? 1 : 0); inst.setColorAt(i, on ? lime : dark); }); inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true; } };
  return g;
}
function makeDesktop(s) {
  const g = new THREE.Group();
  const panel = new THREE.Group(); panel.position.y = .55; g.add(panel);
  panel.add(slab(3.9, 2.42, .09, .1, .02, M.silver));
  const bz = new THREE.Mesh(roundedPlane(3.86, 2.38, .075), M.bglass); bz.position.z = .0505; panel.add(bz);
  const scr = addScreen(panel, 3.72, 2.22, .025, s, .0515);
  const neck = slab(.62, 1.25, .05, .05, .015, M.silver); neck.position.set(0, -.62, -.34); neck.rotation.x = .3; g.add(neck);
  const foot = slab(1.15, .95, .1, .045, .015, M.silver); foot.rotation.x = -Math.PI / 2; foot.position.set(0, -1.28, -.12); g.add(foot);
  g.userData.scr = scr; g.userData.real = REAL.desktop; return g;
}
/* Apple Watch–class device, 46 mm case (46 × 39 × 9.7 mm), sport band closed around a wrist-sized loop
   (≈ 60 × 46 mm cross-section, i.e. a 165 mm wrist). The band is swept along that loop, 22 mm wide, 2.8 mm thick,
   with the pin-and-tuck tail lying on top of it at the back — the way a worn band actually sits. */
function sweepBand(pts, w, th, opt = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = opt.seg || 200, X = V(1, 0, 0);
  // cross-section: soft superellipse (rounded edges) with a slightly domed outer face, flat inner face
  const prof = [], NP = 56, ex = 2 / 5, dome = th * .22;
  for (let k = 0; k < NP; k++) { const a = k / NP * TAU, c = Math.cos(a), sn = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** ex * w / 2, v0 = Math.sign(sn) * Math.abs(sn) ** ex * th / 2; prof.push([u, v0 + th / 2 + (sn > 0 ? dome * sn * (1 - (2 * u / w) ** 2) : 0)]); }
  const pos = [], idx = [], center = opt.center || V(0, 0, 0);
  for (let i = 0; i <= N; i++) {
    const s = i / N, p = curve.getPointAt(s), tn = curve.getTangentAt(s), n = new THREE.Vector3().crossVectors(X, tn).normalize();
    if (n.dot(p.clone().sub(center)) < 0) n.negate();
    const wf = opt.width ? opt.width(s) : 1, off = opt.offset ? opt.offset(s) : 0, tf = opt.thick ? opt.thick(s) : 1;
    for (const [u, v] of prof) { const q = p.clone().addScaledVector(X, u * wf).addScaledVector(n, v * tf + off); pos.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < NP; k++) { const a = i * NP + k, b = i * NP + (k + 1) % NP, c = a + NP, d = b + NP; idx.push(a, c, b, b, c, d); }
  // close both ends (the ends that show are already tapered to a rounded tip)
  [0, N].forEach(i => { const ctr = pos.length / 3; let cx = 0, cy = 0, cz = 0; for (let k = 0; k < NP; k++) { cx += pos[(i * NP + k) * 3]; cy += pos[(i * NP + k) * 3 + 1]; cz += pos[(i * NP + k) * 3 + 2]; } pos.push(cx / NP, cy / NP, cz / NP); for (let k = 0; k < NP; k++) { const a = i * NP + k, b = i * NP + (k + 1) % NP; i ? idx.push(ctr, a, b) : idx.push(ctr, b, a); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, opt.mat || M.band); m.userData.curve = curve; return m;
}
function makeWatch(s, straps = true) {
  const g = new THREE.Group(), W = .436, H = .515, D = .108, R = .118;
  g.add(slab(W, H, R, D, .046, M.watchAlu, 10));                              // softly rounded aluminium case
  const gl = slab(W - .014, H - .014, R - .007, .022, .01, M.bglass, 6); gl.position.z = D / 2 - .004; g.add(gl); // domed-edge crystal
  addScreen(g, W - .062, H - .062, .088, s, D / 2 + .0075);
  // digital crown with knurling + flush side button + speaker slot
  const crown = disc(.043, .05, M.watchAlu, 64); crown.rotation.set(0, 0, Math.PI / 2); crown.position.set(W / 2 + .022, .1, -.004); g.add(crown);
  const knurl = new THREE.InstancedMesh(new THREE.BoxGeometry(.046, .004, .005), M.space, 44), o = new THREE.Object3D();
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU; o.position.set(W / 2 + .022, .1 + Math.cos(a) * .043, -.004 + Math.sin(a) * .043); o.rotation.set(a, 0, 0); o.updateMatrix(); knurl.setMatrixAt(i, o.matrix); } g.add(knurl);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(.036, 40), M.space); cap.rotation.y = Math.PI / 2; cap.position.set(W / 2 + .0475, .1, -.004); g.add(cap);
  const btn = slab(.016, .15, .008, .04, .006, M.watchAlu, 3); btn.position.set(W / 2 + .003, -.085, -.006); g.add(btn);
  const spk = new THREE.Mesh(roundedPlane(.16, .012, .006), M.slot); spk.rotation.y = -Math.PI / 2; spk.position.set(-W / 2 - .0012, -.02, -.006); g.add(spk);
  // back: domed dark crystal with concentric rings and four sensor windows (health sensor array)
  const back = disc(.176, .014, M.sensorRing, 64); back.position.z = -D / 2 - .001; g.add(back);
  const domePts = []; for (let k = 0; k <= 16; k++) { const r = .158 * k / 16; domePts.push(new THREE.Vector2(r, .026 * Math.cos(k / 16 * Math.PI / 2))); }
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts.reverse(), 64), M.sensor); dome.rotation.x = -Math.PI / 2; dome.position.z = -D / 2 - .008; g.add(dome);
  [.06, .112].forEach(r => { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .0025, 8, 80), M.space); ring.position.z = -D / 2 - .008 - .026 * Math.cos(r / .158 * Math.PI / 2) - .001; g.add(ring); });
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4, win_ = new THREE.Mesh(new THREE.CircleGeometry(.016, 24), M.lensIn); win_.position.set(Math.cos(a) * .086, Math.sin(a) * .086, -D / 2 - .008 - .026 * Math.cos(.086 / .158 * Math.PI / 2) - .0015); win_.rotation.y = Math.PI; g.add(win_); }
  if (straps) {
    /* Two-piece sport band, as worn: the pin strap (from the top lug) wraps over the back and lies on the hole strap
       (from the bottom lug); a stainless pin sits in one hole, the remaining holes show past the pin strap's tip,
       and the hole strap's end tucks away underneath. Wrist cross-section ellipse passes through both lugs. */
    const lug = H / 2 - .012, ry = .335, a0 = Math.asin(lug / ry), rz = (.57 - .012) / (1 + Math.cos(a0)), zc = -.012 - rz * Math.cos(a0), BW = .246, BT = .03;
    const center = V(0, 0, zc), rad = d => d * Math.PI / 180, A0 = a0 * 180 / Math.PI - 4;
    const loop = a => V(0, Math.sin(a) * ry, zc + Math.cos(a) * rz);
    const nrm = a => V(0, Math.sin(a) / ry, Math.cos(a) / rz).normalize(); // outward ellipse normal
    const arcPts = (d0, d1, n = 36) => { const o = []; for (let k = 0; k <= n; k++) o.push(loop(rad(d0 + (d1 - d0) * k / n))); return o; };
    const TIP = 212, UNDER = 150; // pin strap tip angle, hole strap end angle (hidden under the pin strap)
    // hole strap: bottom lug → back, ends (tucked) under the pin strap
    g.add(sweepBand(arcPts(360 - A0, UNDER), BW, BT, { center, width: s => s > .94 ? .9 + .1 * Math.cos((s - .94) / .06 * Math.PI / 2) : 1 }));
    // pin strap: top lug → over the back, rides up onto the hole strap, rounded tip
    const span = TIP - A0, sOf = d => (d - A0) / span;
    g.add(sweepBand(arcPts(A0, TIP, 48), BW, BT, { center, seg: 240,
      offset: s => BT * .97 * sm((s - sOf(UNDER - 8)) / (sOf(UNDER + 6) - sOf(UNDER - 8))),
      width: s => s > .93 ? Math.sqrt(Math.max(.02, 1 - ((s - .93) / .07) ** 2)) : 1,
      thick: s => s > .96 ? .8 : 1 }));
    // stainless pin through the pin strap, near its tip
    const pinA = rad(TIP - 9), pp = loop(pinA), pn = nrm(pinA);
    const pinHead = new THREE.Mesh(new THREE.CylinderGeometry(.021, .023, .012, 32), M.silver); pinHead.position.copy(pp).addScaledVector(pn, BT * 2 + BT * .22 + .004);
    pinHead.quaternion.setFromUnitVectors(V(0, 1, 0), pn); g.add(pinHead);
    // holes in the hole strap that remain visible past the tip (≈ 6 mm pitch)
    const holeG = new THREE.CylinderGeometry(.017, .017, .006, 24), holeRim = new THREE.TorusGeometry(.019, .0035, 8, 28);
    for (let k = 1; k <= 5; k++) { const a = rad(TIP + 3 + k * 7.4), hp = loop(a), hn = nrm(a);
      const h = new THREE.Mesh(holeG, M.slot); h.position.copy(hp).addScaledVector(hn, BT + BT * .22 - .001); h.quaternion.setFromUnitVectors(V(0, 1, 0), hn); g.add(h);
      const r = new THREE.Mesh(holeRim, M.band); r.position.copy(hp).addScaledVector(hn, BT + BT * .22 - .0005); r.quaternion.setFromUnitVectors(V(0, 0, 1), hn); g.add(r); }
    // band connectors sliding into the case
    // band slots: a dark seam where each strap disappears into the case
    [1, -1].forEach(sd => { const c = slab(.262, .016, .007, .046, .006, M.slot, 3); c.position.set(0, sd * (H / 2 - .002), -.014); g.add(c); });
  }
  g.userData.real = REAL.watch; return g;
}
function makeThread(a = 3.2) {
  const pts = []; for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, s = 1 + Math.sin(t) ** 2; pts.push(V(a * Math.cos(t) / s, a * Math.sin(t) * Math.cos(t) / s, .9 * Math.sin(t))); }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 480, .018, 10, true), M.lime));
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, .075, 10, true), M.glow.clone()); g.add(glow);
  const packets = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); g.add(m); packets.push({ m, o: i / 5 }); }
  g.userData = { curve, packets, glow, speed: .035 };
  g.userData.tick = t => packets.forEach(pk => pk.m.position.copy(curve.getPointAt((pk.o + t * g.userData.speed) % 1)));
  return g;
}

/* ---------------- motion system ----------------
   See MOTION.md. Summary:
   · scroll → keyframes through a monotone cubic Hermite (continuous velocity, never overshoots, no stop-and-go at keys)
   · every device follows the same arc: enter 0–.4 (curved glide, ≤ 35° of turn) → hold .4–.7 (parallax only) → exit .7–1
   · on top of that, time-based beats: press (spring), haptic (3 decaying pulses), packet (comet along an arc), ring
   · idle "breath" is one slow shared rhythm, not independent wobble */
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
function scrPoint(scr, u, v, lift = 0) { const { w, h } = scr.userData; return scr.localToWorld(V((u - .5) * w, (.5 - v) * h, lift)); }
function KF(keys, p) {
  const n = keys.length;
  if (p <= keys[0][0]) return keys[0].slice(1);
  if (p >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (p > keys[i + 1][0]) i++;
  const x0 = keys[i][0], h = keys[i + 1][0] - x0, s = (p - x0) / h, s2 = s * s, s3 = s2 * s;
  const slope = (k, j) => {
    if (k === 0 || k === n - 1) return 0;
    const d0 = (keys[k][j] - keys[k - 1][j]) / (keys[k][0] - keys[k - 1][0]), d1 = (keys[k + 1][j] - keys[k][j]) / (keys[k + 1][0] - keys[k][0]);
    if (d0 * d1 <= 0) return 0;
    const m = (d0 + d1) / 2; return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(d0), Math.abs(d1)));
  };
  const out = [];
  for (let j = 1; j < keys[i].length; j++) out.push((2 * s3 - 3 * s2 + 1) * keys[i][j] + (s3 - 2 * s2 + s) * h * slope(i, j) + (-2 * s3 + 3 * s2) * keys[i + 1][j] + (s3 - s2) * h * slope(i + 1, j));
  return out;
}
function put(o, k) { o.position.set(k[0], k[1], k[2]); o.rotation.set(k[3], k[4], k[5]); o.scale.setScalar(Math.max(.001, k[6] * (o.userData.real || 1))); }
/* the one choreography every device uses.
   h: home pose [x,y,z, rx,ry,rz, scale]. from: offset at p=0 (pos, rot) + scale factor. delay: stagger for a second device.
   Vertical offset resolves earlier than horizontal/depth, so the path is a glide that curves up into place. */
function arc(h, o = {}) {
  const f = o.from || [2.2, -2.4, -3.2, .42, -.55, .1, .55], d = o.delay || 0, x = o.exit || [-.35, .8, -1.5, -.1, .22, 0, .95], hd = o.hold || [-.12, .1, 0, -.03, .1, 0, 1];
  const [cm, cy] = o.curve || [.42, .16], at = (m, my) => h.map((v, j) => j === 6 ? v * (1 - (1 - f[6]) * m) : v + f[j] * (j === 1 ? my : m));
  const add = a => h.map((v, j) => j === 6 ? v * a[6] : v + a[j]);
  return [[0, ...at(1, 1)], [.18 + d, ...at(cm, cy)], [.4 + d, ...h], [.7, ...add(hd)], [1, ...add(x)]];
}
// one slow shared rhythm (≈ 7 s), tiny amplitude — devices rest on the same air
function breath(o, t, i, a = 1) { if (RM) return; const w = TAU / 7; o.position.y += Math.sin(t * w + i * .9) * .035 * a; o.rotation.x += Math.sin(t * w * .8 + i) * .016 * a; o.rotation.y += Math.sin(t * w * .6 + i * 1.4) * .028 * a; }
// press: quick dip (100 ms), then a damped spring back that passes rest once
function press(o, age, a = 1) { if (age < 0 || age > 1.1) return; const k = age < .1 ? Math.sin(age / .1 * Math.PI / 2) : Math.exp(-(age - .1) * 6.5) * Math.cos((age - .1) * 11); o.position.z -= .05 * k * a; o.rotation.x += .032 * k * a; }
// haptic: three short decaying pulses, like a Taptic Engine notification
function haptic(o, age, a = 1) { if (RM || age < 0 || age > .55) return; const pulse = [0, .16, .32].reduce((m, t0) => m + Math.exp(-(((age - t0) / .035) ** 2)), 0), w = Math.sin(age * TAU * 28) * pulse * Math.exp(-age * 2.2); o.position.x += .011 * w * a; o.rotation.z += .035 * w * a; }
const age = (c, t0) => c - t0;
function packet(g) {
  const pk = new THREE.Mesh(new THREE.SphereGeometry(.06, 20, 20), M.lime), pg = new THREE.Mesh(new THREE.SphereGeometry(.22, 20, 20), M.glow.clone());
  const trail = [1, 2, 3, 4, 5].map(k => { const m = new THREE.Mesh(new THREE.SphereGeometry(.05 * (1 - k * .14), 12, 12), new THREE.MeshBasicMaterial({ color: 0xd4ff3a, transparent: true, opacity: .55 * (1 - k / 6), toneMapped: false, depthWrite: false })); m.userData.noShadow = true; g.add(m); return m; });
  pk.userData.noShadow = pg.userData.noShadow = true; g.add(pk, pg);
  const at = (a, b, s, arcH, out) => { const q = s * s * (3 - 2 * s); out.lerpVectors(a, b, q); out.y += Math.sin(q * Math.PI) * arcH; out.z += Math.sin(q * Math.PI) * .45; return out; };
  const hide = () => { pk.visible = pg.visible = false; trail.forEach(m => m.visible = false); };
  hide();
  return { set(a, b, e, arcH = .9) { if (!(e > 0 && e < 1)) return hide(); pk.visible = pg.visible = true; at(a, b, e, arcH, pk.position); pg.position.copy(pk.position); trail.forEach((m, k) => { const s = e - (k + 1) * .03; m.visible = s > 0; if (m.visible) at(a, b, s, arcH, m.position); }); } };
}
// expanding lime ring (haptic / sync pulse)
function pulseRing(g, r = .5) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, .01, 8, 96), M.glow.clone()); m.material.opacity = 0; m.userData.noShadow = true; g.add(m);
  return { at(o, a) { m.position.copy(o.position); m.quaternion.copy(o.quaternion); const on = a > 0 && a < 1; m.visible = on; if (!on) return; const e = 1 - (1 - a) ** 3; m.scale.setScalar(1 + e * 1.4); m.material.opacity = .75 * (1 - a) ** 1.5; } };
}
const L = (g, v) => g.worldToLocal(v);
const openLid = (lap, p, a, b) => { lap.userData.lid.rotation.x = lerp(1.52, -.42, 1 - (1 - sm(win(p, a, b))) ** 2); };

/* ---------------- scenes ---------------- */
const root = new THREE.Group(); scene.add(root);
const SC = {};
function def(name, fn) { const g = new THREE.Group(); g.visible = false; root.add(g); SC[name] = Object.assign({ g }, fn(g)); }

/* I · Web — the laptop glides up and opens; a campaign is typed and published to the studio display.
   Scale .56 for both: true laptop : display ratio. */
def('web', g => {
  const dash = screen(1024, 640, drawDash), cms = screen(1024, 640, drawCMS);
  const desk = makeDesktop(dash), lap = makeLaptop(cms), th = makeThread(), pk = packet(g); g.add(desk, lap, th);
  const word = '사전등록 오픈';
  const KD = arc([3.15, 2.0, -8.0, .1, -.38, .03, .82], { delay: .06, from: [.3, 3.4, -3.5, -.35, .25, 0, .7], curve: [.3, .5], exit: [.2, 1.5, -2, -.15, .1, 0, .95] });
  const KL = arc([1.55, -.85, .9, .62, .55, -.12, .95], { from: [-.4, -3.2, 1.0, .3, -.25, 0, .8], curve: [.5, .25], exit: [-.6, -1.7, 1, .4, -.1, 0, .95] });
  return {
    update(p, t) {
      put(desk, KF(KD, p)); put(lap, KF(KL, p));
      put(th, KF([[0, 1.6, .2, -3.5, .3, -.3, 0, 1.7], [1, 1.6, .2, -3.5, .3, .5, 0, 1.7]], p));
      openLid(lap, p, .12, .44);
      breath(desk, t, 0, .6); breath(lap, t, 1, .5);
      const T = 7, c = t % T, n = Math.floor(clamp((c - .4) / 2.8) * (word.length + .99)), typing = c > .4 && c < 3.3, pub = c > 4.2 && c < 6.8;
      press(lap, age(c, 3.4), .7); press(desk, age(c, 4.2), .5);
      const k = Math.floor(t * 8), hot = typing ? [[.08 + .84 * rnd(k, 1), .12 + .76 * rnd(k, 2)]] : [];
      lap.userData.press(hot);
      root.updateMatrixWorld(true);
      pk.set(L(g, scrPoint(lap.userData.scr, .87, .58, .05)), L(g, scrPoint(desk.userData.scr, .5, .35, .05)), win(c, 3.5, 4.2), 1.0);
      cms.redraw({ title: word.slice(0, n), caret: typing && (Math.floor(t * 2.5) % 2 === 0 || n < word.length), pub });
      const q = (t * .18) % 1, cx = 300 + 650 * sm(q < .5 ? q * 2 : 2 - q * 2), cy = 470 + Math.sin(t * .9) * 24, hov = Math.round((cx + 20 - 292) / 56);
      dash.redraw({ t: Math.floor(t / 1.2), cur: [cx, cy], hov: hov >= 0 && hov < 12 ? hov : -1, done: 5 + (pub ? 1 : 0), fixed: pub, flash: Math.max(0, 1 - Math.abs(c - 4.35) / .35) * (c > 4.0 ? 1 : 0) });
      th.userData.tick(t);
    }
  };
});

/* II · Mobile — phone and watch at true relative size (scale 1.45). Scroll, check-in, the watch on the wrist taps back. */
def('mobile', g => {
  const s = screen(560, 1200, drawPhone), ph = makePhone(s), ws = screen(300, 368, drawWatch), w = makeWatch(ws), th = makeThread(), pk = packet(g), ring = pulseRing(g, .32);
  g.add(ph, w, th);
  const KP = arc([1.3, .15, 0, -.16, -.46, .14, 1.75], { from: [4.2, .6, -1.5, -.05, -1.0, .2, .9], curve: [.35, .5], exit: [-1.3, .4, -1.5, -.1, .4, 0, .95] });
  const KW = arc([.1, -1.05, 1.6, -.22, .55, -.16, 1.6], { delay: .08, from: [-1.4, -3.2, 1.0, -.45, .9, -.2, .7], curve: [.6, .15], exit: [.6, -1.9, 1, -.2, -.2, 0, .9] });
  let done = new Set([0, 1, 2]), tap = null, toastTxt = '', lastTap = -1, lastCyc = -1;
  return {
    update(p, t) {
      put(ph, KF(KP, p)); put(w, KF(KW, p));
      put(th, KF([[0, 1.9, .1, -1.6, .4, -.4, .5, .8], [1, 1.9, .1, -1.6, .4, .4, .5, .8]], p));
      breath(ph, t, 0, .8); breath(w, t, 2, 1);
      const T = 7, c = t % T, cyc = Math.floor(t / T);
      if (cyc !== lastCyc) { lastCyc = cyc; done = new Set([0, 1, 2]); }
      const swipe = sm(win(c, .8, 1.8)) - sm(win(c, 5.8, 6.8)), scroll = swipe * 140, r = 3 + cyc % 5;
      const v = (296 + r * 118 + 50 - scroll) / 1200;
      if (c > 2.6 && lastTap !== cyc) { lastTap = cyc; done.add(r); tap = { u: .5, v, t0: t }; toastTxt = visits[r][0]; }
      if (tap) tap.a = (t - tap.t0) / .7;
      press(ph, age(c, 2.5)); haptic(w, age(c, 3.4));
      root.updateMatrixWorld(true);
      pk.set(L(g, scrPoint(ph.userData.scr, .5, v, .05)), L(g, scrPoint(w.userData.scr, .5, .5, .05)), win(c, 2.7, 3.4), .9);
      ring.at(w, win(c, 3.4, 4.3));
      const toast = c > 2.7 && c < 5.0 ? Math.min(1, (c - 2.7) * 3, (5.0 - c) * 3) : 0;
      s.redraw({ scroll, done, tap, toast, toastTxt, hot: c > 2.2 && c < 2.9 ? r : -1 });
      const got = c > 3.4 && c < 6.6;
      ws.redraw({ wake: 1, note: got, noteA: '체크인 완료', noteB: toastTxt, ring: (2 + done.size - (got ? 0 : 1)) / 12, done: got && c > 4.0 });
      th.userData.tick(t);
    }
  };
});

/* III · Watch — the hero: worn band, three-quarter view so the loop reads; wakes, taps, confirms. */
def('watch', g => {
  const s = screen(300, 368, drawWatch), w = makeWatch(s), th = makeThread(), ring = pulseRing(g, .32), ring2 = pulseRing(g, .32); g.add(w, th);
  const KW = arc([2.3, -.1, .2, -.2, -.95, .3, 3.1], { from: [.6, -.3, -9, .1, -1.1, .2, .9], curve: [.5, .5], hold: [-.1, .08, 0, -.04, .16, 0, 1], exit: [0, .2, -6, .1, .4, 0, .9] });
  let tap = null, lastTap = -1;
  return {
    update(p, t) {
      put(w, KF(KW, p)); breath(w, t, 0, .9);
      const T = 6, c = t % T, cyc = Math.floor(t / T), awake = p > .3;
      if (awake) haptic(w, age(c, .6), 1.2);
      if (c > 2.6 && lastTap !== cyc && awake) { lastTap = cyc; tap = { u: .5, v: .87, t0: t }; }
      if (tap) tap.a = (t - tap.t0) / .7;
      press(w, age(c, 2.5), .8);
      ring.at(w, awake ? win(c, .6, 1.6) : 0); ring2.at(w, awake ? win(c, 2.6, 3.6) : 0);
      const doneNow = awake && c > 2.6 && c < 5.6;
      s.redraw({ wake: sm(win(p, .2, .4)), note: awake && c > .6, ring: doneNow ? lerp(.42, .5, sm(win(c, 2.6, 3.2))) : .42, done: doneNow, tap });
      put(th, KF([[0, 2.2, .3, -1.6, 1.1, 0, .2, .75], [1, 2.2, .3, -1.6, 1.1, .8, .2, .75]], p));
      th.userData.tick(t);
    }
  };
});

/* IV · Connected — devices are born out of the core and settle onto the ∞ loop. Five devices at once can't share one
   true scale (a 46 mm watch next to a 27" display), so sizes are compressed and depth carries the difference. */
def('connected', g => {
  const th = makeThread(), coreG = new THREE.Group(), core = box(.5, .5, .5, .14, M.bglass), inner = new THREE.Mesh(new THREE.SphereGeometry(.13, 24, 24), M.lime), halo = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 24), M.glow.clone());
  inner.userData.noShadow = halo.userData.noShadow = true;
  coreG.add(core, inner, halo); g.add(th, coreG);
  const dev = [makeDesktop(screen(1024, 640, drawDash)), makeTablet(screen(900, 1260, drawOps)), makePhone(screen(560, 1200, drawPhone)), makeLaptop(screen(1024, 640, drawCMS)), makeWatch(screen(300, 368, drawWatch))];
  const RID = [[Math.PI, .3], [0, .3], [Math.PI * .75, .42], [Math.PI * 1.75, .27], [Math.PI * .5, .62]];
  dev.forEach(d => g.add(d));
  const lineM = new THREE.LineBasicMaterial({ color: 0xd4ff3a, transparent: true, opacity: .45, toneMapped: false });
  const wires = dev.map(() => { const geo = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), l = new THREE.Line(geo, lineM); g.add(l); return l; });
  const pks = dev.map(() => packet(g));
  function lem(t, a) { const s = 1 + Math.sin(t) ** 2; return V(a * Math.cos(t) / s, a * Math.sin(t) * Math.cos(t) / s, .9 * Math.sin(t)); }
  return {
    update(p, t) {
      const lit = sm(win(p, .3, .55));
      put(th, KF([[0, 1.7, -.75, -1.6, .35, -.4, 0, .85], [.55, 1.7, -.6, -.8, .35, 0, 0, 1.0], [1, 1.7, -.5, -.6, .3, .3, 0, 1.05]], p));
      th.userData.glow.material.opacity = .1 + .2 * lit; th.userData.speed = .025 + .04 * lit; th.userData.tick(t);
      th.updateMatrixWorld(true);
      coreG.position.copy(th.position); coreG.scale.setScalar(.2 + .8 * sm(win(p, .02, .3)));
      core.rotation.set(t * .25, t * .35, t * .15); inner.scale.setScalar(1 + Math.sin(t * 3) * .1 * lit); halo.scale.setScalar(.6 + lit * (.6 + Math.sin(t * 2) * .08)); halo.material.opacity = .1 + .1 * lit;
      dev.forEach((d, i) => {
        const [t0, sc] = RID[i], e = 1 - (1 - sm(win(p, .08 + i * .05, .42 + i * .05))) ** 2, u = t0 + p * .5 + t * (.02 + .03 * lit), v = lem(u, 2.45).applyMatrix4(th.matrixWorld); L(g, v);
        d.position.lerpVectors(coreG.position, v, e); d.position.y += Math.sin(t * TAU / 7 + i) * .04;
        d.scale.setScalar(Math.max(.001, sc * 1.4 * (.15 + .85 * e)));
        d.rotation.set(-.1 + Math.sin(t * .35 + i) * .05, -.3 + Math.sin(t * .25 + i * 1.3) * .18 + (1 - e) * .6 * (i % 2 ? 1 : -1), 0);
        if (d.userData.lid) d.userData.lid.rotation.x = -.24;
        const a = coreG.position, pos = wires[i].geometry.attributes.position; pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, d.position.x, d.position.y, d.position.z); pos.needsUpdate = true; wires[i].visible = lit > .05;
        const ph = (t * .4 + i * .37) % 1, out = i % 2 ? ph : 1 - ph;
        pks[i].set(a, d.position, lit > .5 ? out : -1, 0);
      });
      lineM.opacity = .45 * lit;
    }
  };
});

/* V · Operations — tablet holds the alert, a tap restarts the service, the watch (foreground, true scale) confirms. */
def('operations', g => {
  const s = screen(900, 1260, drawOps), tab = makeTablet(s), ws = screen(300, 368, drawWatch), w = makeWatch(ws), th = makeThread(), pk = packet(g), ring = pulseRing(g, .32);
  g.add(tab, w, th);
  const KT = arc([1.75, .1, -.2, -.25, .5, -.22, 1.05], { from: [0, -2.6, 0, -1.25, 0, 0, .9], curve: [.5, .2], exit: [0, -2.2, -.5, -.6, 0, 0, .95] });
  const KW = arc([.7, -1.15, 2.2, -.2, .5, -.14, 1.2], { delay: .07, from: [-3.4, -.6, -1, .2, .9, .1, .8], curve: [.4, .6], exit: [1.6, -.4, -1, 0, -.4, 0, .9] });
  let tap = null, lastTap = -1;
  return {
    update(p, t) {
      put(tab, KF(KT, p)); put(w, KF(KW, p));
      put(th, KF([[0, 1.8, .1, -.8, 1.25, 0, 0, .78], [1, 1.8, .1, -.8, 1.25, 0, 1.0, .78]], p));
      breath(tab, t, 0, .55); breath(w, t, 2, 1);
      const T = 7, c = t % T, cyc = Math.floor(t / T);
      const scroll = 150 * (sm(win(c, .8, 1.8)) - sm(win(c, 6.0, 6.8))), fixed = c > 3.0 && c < 6.6;
      const u = .8, tv = (240 + 2 * 150 + 63 - scroll) / 1260;
      if (c > 2.8 && lastTap !== cyc) { lastTap = cyc; tap = { u, v: tv, t0: t }; }
      if (tap) tap.a = (t - tap.t0) / .7;
      press(tab, age(c, 2.7), .6); haptic(w, age(c, .4)); haptic(w, age(c, 3.6));
      root.updateMatrixWorld(true);
      pk.set(L(g, scrPoint(tab.userData.scr, u, tv, .05)), L(g, scrPoint(w.userData.scr, .5, .5, .05)), win(c, 2.95, 3.6), .7);
      ring.at(w, c < 2 ? win(c, .4, 1.3) : win(c, 3.6, 4.5));
      s.redraw({ t: Math.floor(t / 1.2), scroll, fixed, tap });
      const rec = c > 3.6 && c < 6.7;
      ws.redraw({ wake: 1, note: true, noteA: rec ? '✓ 자동 복구' : '▲ tcp:5432', noteB: rec ? '41초 만에 정상화' : '재시도 2/3', ring: rec ? 1 : .66, done: rec });
      th.userData.tick(t);
    }
  };
});

/* VI · Housekeeper — field phone check-in → packet → admin tablet updates. True phone : tablet ratio. */
def('housekeeper', g => {
  const sp = screen(560, 1200, drawPhone), st = screen(900, 1260, drawHK);
  const tab = makeTablet(st), ph = makePhone(sp), pk = packet(g); g.add(tab, ph);
  const KT = arc([1.45, .3, -.8, -.22, -.5, .25, 1.35], { from: [4.6, .2, -2, 0, -.9, 0, .9], curve: [.3, .5], exit: [-1.5, .3, -2, 0, .4, 0, .95] });
  const KP = arc([2.9, -.65, 1.5, -.2, .55, -.35, 1.35], { delay: .07, from: [.4, 3.6, 1, -.5, -.2, .25, .8], curve: [.6, .15], exit: [.5, -2.6, 1, -.3, 0, 0, .95] });
  let tap = null, lastTap = -1, done = new Set([0, 1, 2]);
  return {
    update(p, t) {
      put(tab, KF(KT, p)); put(ph, KF(KP, p));
      breath(tab, t, 0, .5); breath(ph, t, 2, .8);
      const T = 6.5, c = t % T, cyc = Math.floor(t / T);
      if (lastTap !== cyc && c < 1.8) done = new Set([0, 1, 2]);
      const uv = { u: .5, v: (296 + 3 * 118 + 50) / 1200 };
      if (c > 1.8 && lastTap !== cyc) { lastTap = cyc; tap = { u: uv.u, v: uv.v, t0: t }; done.add(3); }
      if (tap) tap.a = (t - tap.t0) / .7;
      press(ph, age(c, 1.7)); press(tab, age(c, 3.0), .45);
      root.updateMatrixWorld(true);
      pk.set(L(g, scrPoint(ph.userData.scr, .5, .5, .05)), L(g, scrPoint(tab.userData.scr, .63, .48, .05)), win(c, 2.0, 3.0));
      sp.redraw({ done, tap, toast: c > 2 && c < 4.8 ? Math.min(1, (c - 2) * 3, (4.8 - c) * 3) : 0, toastTxt: '논현동 정OO', hot: c > 1.4 && c < 2.0 ? 3 : -1 });
      st.redraw({ fixed: c > 3.0, flash: c > 3.0 && c < 3.8 && Math.floor(c * 6) % 2 === 0 });
    }
  };
});

/* VII · Contact — a question typed on the phone (foreground), the laptop (behind, true scale) answers. */
def('contact', g => {
  const s = screen(560, 1200, drawChat), ph = makePhone(s), th = makeThread(), pk = packet(g);
  const lap = makeLaptop(screen(1024, 640, drawCMS)); g.add(ph, lap, th);
  const msg = '워치로 알림 받을 수 있을까요?';
  const KP = arc([1.05, -.2, 1.4, -.2, -.42, .22, 1.3], { from: [-.3, -3.6, 2.0, -.5, .25, -.35, .8], curve: [.6, .3], exit: [0, 2.2, -1, -.2, 0, 0, .95] });
  const KL = arc([2.9, -.7, -5.0, .7, -.62, .12, 1.3], { delay: .08, from: [0, .4, -10, 0, -.3, 0, 1], curve: [.4, .4], exit: [1, .6, -4, 0, .2, 0, .95] });
  return {
    update(p, t) {
      put(ph, KF(KP, p)); put(lap, KF(KL, p));
      openLid(lap, p, .14, .46);
      put(th, KF([[0, 2.6, .1, -1.6, .4, 0, 0, .78], [1, 2.6, .1, -1.6, .4, .6, 0, .78]], p));
      breath(ph, t, 0, .8); breath(lap, t, 2, .5);
      const T = 9, c = t % T;
      const typing = c > .6 && c < 3.4, kb = sm(win(c, .3, .7)) - sm(win(c, 3.6, 4.0));
      const nch = Math.floor(clamp((c - .7) / 2.4) * msg.length), keyI = Math.floor(c * 6);
      let tap = null;
      if (typing) { const W = 560, H = 1200, r = Math.floor(rnd(keyI, 1) * 3), k = Math.floor(rnd(keyI, 2) * (KB[r].length)), kw = (W - 20) / 10; tap = { u: (10 + k * kw + r * kw * .5 + kw / 2) / W, v: (H - 380 + 20 + r * 92 + 40) / H, a: (c * 6) % 1 }; }
      if (typing) press(ph, ((c * 6) % 1) / 6, .18); press(ph, age(c, 3.4), .7);
      root.updateMatrixWorld(true);
      pk.set(L(g, scrPoint(ph.userData.scr, .8, .7, .05)), L(g, scrPoint(lap.userData.scr, .5, .5, .05)), win(c, 3.5, 4.2), 1.0);
      const lk = Math.floor(t * 8), lt = (c > 4.2 && c < 5.6) || (c > 6.0 && c < 6.8);
      lap.userData.press(lt ? [[.08 + .84 * rnd(lk, 1), .12 + .76 * rnd(lk, 2)]] : []);
      const n = c < 3.6 ? 0 : c < 5.6 ? 1 : c < 6.8 ? 2 : 3;
      s.redraw({ n, typed: c < 3.6 ? msg.slice(0, nch) : '', kb, tap, send: c > 3.4 && c < 3.7, dots: (c > 4.0 && c < 5.6) || (c > 6.0 && c < 6.8) ? t : 0 });
      th.userData.tick(t);
    }
  };
});

/* VIII · Work — the projects, as a slowly turning carousel; each one rises into its slot in turn. */
def('work', g => {
  const items = [makeDesktop(screen(1024, 640, drawCMS)), makePhone(screen(560, 1200, drawPhone)), makeTablet(screen(900, 1260, drawOps)), makeLaptop(screen(1024, 640, drawDash)), makeTablet(screen(900, 1260, drawHK))];
  const SCL = [.5, .95, .62, .55, .62], th = makeThread(); g.add(th); items.forEach(d => g.add(d));
  return {
    update(p, t) {
      put(th, KF([[0, 2.45, -.2, -3.2, .25, 0, 0, .95], [1, 2.45, -.2, -3.2, .25, .6, 0, .95]], p)); th.userData.tick(t);
      const spin = p * TAU * .12 + t * .025, R = 1.75;
      items.forEach((d, i) => {
        const a = spin + i / items.length * TAU, e = 1 - (1 - sm(win(p, i * .05, .32 + i * .05))) ** 2;
        d.position.set(1.95 + Math.sin(a) * R, -.15 + Math.sin(t * TAU / 7 + i * 1.3) * .05 + (1 - e) * -2.2, -1.2 + Math.cos(a) * R - (1 - e) * 1.2);
        d.rotation.set(-.08 - (1 - e) * .3, -.18 + Math.sin(a) * .5 + (1 - e) * .5, 0); // screens stay toward the lens: a gallery, not a turntable
        d.scale.setScalar(Math.max(.001, SCL[i] * (.55 + .45 * e) * (1 + .1 * Math.cos(a))));
      });
      if (items[3].userData.lid) items[3].userData.lid.rotation.x = -.25;
    }
  };
});

def('devlab', g => {
  const ph = makePhone(screen(560, 1200, drawPhone)), ph2 = makePhone(screen(560, 1200, drawChat)), tb = makeTablet(screen(900, 1260, drawOps)), w = makeWatch(screen(300, 368, drawWatch)), lp = makeLaptop(screen(1024, 640, drawCMS));
  g.add(ph, ph2, tb, w, lp);
  return { update(p, t) { put(ph, [-3.6, .9, 0, .2, Math.PI + .5, .1, 1.5]); put(ph2, [-1.9, .9, 0, .1, -.4, 0, 1.5]); put(tb, [0, .8, 0, .2, Math.PI - .5, 0, .9]); put(w, [2.2, 1.0, 0, .25, +(Q0.get('wry') ?? -.6), 0, 2.6]); put(lp, [2.8, -1.7, 0, .5, -.5, 0, .7]); } };
});
root.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial && !o.userData.noShadow && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
/* ---------------- interactive demo: tap a real device, the others follow ---------------- */
(function demo() {
  const stage = document.getElementById('stage'); if (!stage) return;
  const cv = document.createElement('canvas'); cv.className = 'demo-gl'; stage.prepend(cv);
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 1.75)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S2 = new THREE.Scene(), pm = new THREE.PMREMGenerator(R); S2.environment = studioEnv(pm);
  const cam = new THREE.PerspectiveCamera(30, 2, .1, 100); cam.position.set(0, .4, 12);
  const k2 = key.clone(); k2.shadow = key.shadow.clone(); S2.add(k2, rim.clone(), fill.clone(), new THREE.AmbientLight(0xffffff, .22));
  const W0 = new THREE.Group(); S2.add(W0);
  // devices
  const sD = screen(1024, 640, drawDash), sP = screen(560, 1200, drawPhone), sW = screen(300, 368, drawWatch);
  const lap = makeLaptop(sD), ph = makePhone(sP), wa = makeWatch(sW);
  const coreG = new THREE.Group(), core = box(.62, .62, .62, .16, M.bglass), inner = new THREE.Mesh(new THREE.SphereGeometry(.15, 24, 24), M.lime), halo = new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 24), M.glow.clone());
  coreG.add(core, inner, halo); W0.add(lap, ph, wa, coreG);
  const D = { web: { o: lap, scr: lap.userData.scr, home: [-2.1, -.7, 0, .62, .58, -.12, .85], s: sD, i: 0 }, mob: { o: ph, scr: ph.userData.scr, home: [2.3, -.15, .6, -.2, -.5, .3, 1.6], s: sP, i: 1 }, wat: { o: wa, scr: wa.userData.scr, home: [.75, 1.3, 1.8, -.25, -.65, .22, 1.5], s: sW, i: 2 } };
  coreG.position.set(0, .15, -.6);
  // wires (tubes) + packets
  const wire = {}, wireMat = new THREE.MeshBasicMaterial({ color: 0xd4ff3a, transparent: true, opacity: .55, toneMapped: false });
  for (const k in D) { const m = new THREE.Mesh(new THREE.BufferGeometry(), wireMat); W0.add(m); wire[k] = m; }
  const pkts = [];
  function sendPk(from, to, done, big = false) { const m = new THREE.Mesh(new THREE.SphereGeometry(big ? .09 : .045, 16, 16), big ? M.lime : new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), gl = big ? new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 16), M.glow.clone()) : null; W0.add(m); gl && W0.add(gl); pkts.push({ m, gl, from, to, t0: performance.now(), dur: big ? 520 : 1500, done }); }
  const anchor = k => k === 'core' ? coreG.position.clone() : W0.worldToLocal(scrPoint(D[k].scr, .5, .5, .06));
  const curveOf = (a, b) => { const c = a.clone().lerp(b, .5); c.y += .9; c.z += .4; return new THREE.QuadraticBezierCurve3(a, c, b); };
  // state
  const S = { done: new Set([0, 1, 2]), fixed: false, feed: '', noteA: '', noteB: '', flash: {} };
  const taps = {};
  const tag = stage.querySelector('#lat');
  function draw(only) {
    const n = 2 + S.done.size, now = performance.now(), tp = k => taps[k] ? Object.assign(taps[k], { a: (now - taps[k].t0) / 700 }) : null;
    if (!only || only.includes('web')) sD.redraw({ t: Math.floor(now / 1200), done: n, fixed: S.fixed, flash: S.flash.web ? Math.max(0, 1 - (now - S.flash.web) / 600) : 0, tap: tp('web') });
    if (!only || only.includes('mob')) sP.redraw({ done: S.done, tap: tp('mob'), toast: S.toastT ? clamp(Math.min((now - S.toastT) / 300, (S.toastT + 2600 - now) / 300)) : 0, toastFull: S.toast });
    if (!only || only.includes('wat')) sW.redraw({ wake: 1, note: !!S.noteA, noteA: S.noteA, noteB: S.noteB, ring: n / 12, done: S.done.size >= visits.length, tap: tp('wat') });
  }
  const nextUndone = () => visits.findIndex((_, i) => !S.done.has(i));
  const others = { web: ['mob', 'wat'], mob: ['web', 'wat'], wat: ['web', 'mob'] };
  function act(src, uv) {
    taps[src] = { u: uv.u, v: uv.v, t0: performance.now() }; D[src].kick = performance.now();
    let msg;
    if (src === 'mob') { const r = Math.floor((uv.v * 1200 - 296) / 118); const i = r >= 0 && r < visits.length ? r : nextUndone(); if (i < 0) { S.done = new Set([0, 1, 2]); msg = ['리셋', '오늘 일정 다시 시작']; } else { S.done.has(i) && i > 2 ? S.done.delete(i) : S.done.add(i); msg = [S.done.has(i) ? '체크인 · 앱' : '취소 · 앱', visits[i][0]]; } }
    else if (src === 'wat') { const i = nextUndone(); if (i < 0) { S.done = new Set([0, 1, 2]); msg = ['리셋', '오늘 일정 다시 시작']; } else { S.done.add(i); msg = ['체크인 · 워치', visits[i][0]]; } }
    else { S.fixed = !S.fixed; msg = [S.fixed ? '배정 완료 · 웹' : '배정 해제 · 웹', '14:00 슬롯']; }
    const ms = 28 + Math.round(Math.random() * 30);
    sendPk(src, 'core', () => {
      coreKick = performance.now(); if (tag) tag.textContent = `sync ${ms}ms`;
      others[src].forEach(d => sendPk('core', d, () => {
        D[d].kick = performance.now(); S.flash[d] = performance.now();
        if (d === 'wat') { D.wat.hap = performance.now(); S.noteA = msg[0]; S.noteB = msg[1]; }
        if (d === 'mob') { S.toast = `${msg[0].split(' · ')[0]} · ${msg[1]}`; S.toastT = performance.now(); }
      }, true));
    }, true);
  }
  let coreKick = -1e9;
  // pointer
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let hover = null, mx = 0, my = 0, lastAct = performance.now();
  function pick(e) {
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    for (const k in D) { const h = ray.intersectObject(D[k].scr, false)[0]; if (h) return { k, uv: { u: h.uv.x, v: 1 - h.uv.y } }; }
    for (const k in D) { if (ray.intersectObject(D[k].o, true)[0]) return { k, uv: { u: .5, v: k === 'wat' ? .82 : .5 } }; }
    return null;
  }
  stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; const h = pick(e); hover = h && h.k; cv.style.cursor = hover ? 'pointer' : ''; });
  stage.addEventListener('pointerleave', () => { hover = null; mx = my = 0; });
  stage.addEventListener('click', e => { const h = pick(e); if (h) { act(h.k, h.uv); lastAct = performance.now(); } });
  // layout + loop
  let vis = false, inT = 0; let seen = false; new IntersectionObserver(es => es.forEach(x => { vis = x.isIntersecting; if (x.intersectionRatio > .33) seen = true; }), { threshold: [0, .34] }).observe(stage);
  function size() { const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; const narrow = w / h < 1.2; cam.position.z = narrow ? 17 : 11.5; cam.fov = narrow ? 34 : 30; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size(); draw();
  let sx = 0, sy = 0, last = performance.now(), autoI = 0;
  function frame(now) {
    requestAnimationFrame(frame); if (!vis) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now; if (seen) inT = Math.min(1, inT + dt / 2.2);
    sx += (mx - sx) * .06; sy += (my - sy) * .06;
    W0.rotation.set(sy * .18 - .04, sx * .35, 0);
    const narrow = cam.aspect < 1.2;
    for (const k in D) {
      const d = D[k], hm = d.home.slice(); if (narrow) { if (k === 'web') { hm[0] = -.9; hm[1] = -1.9; hm[6] = .66; } if (k === 'mob') { hm[0] = 1.55; hm[1] = 1.35; hm[6] = 1.2; } if (k === 'wat') { hm[0] = -1.1; hm[1] = 1.9; hm[6] = 1.4; } }
      const e0 = clamp(inT * 1.35 - d.i * .17), e = 1 - (1 - e0) ** 3, ey = 1 - (1 - e0) ** 5, from = [hm[0] + (hm[0] < 0 ? -1.4 : 1.4), hm[1] - 2.4, hm[2] - 2.6, hm[3] - .35, hm[4] + (d.i % 2 ? .45 : -.45), 0, hm[6] * .55];
      put(d.o, from.map((v, j) => lerp(v, hm[j], j === 1 ? ey : e)));
      breath(d.o, t, d.i * 2, .6);
      const hv = hover === k ? 1 : 0; d.hv = (d.hv || 0) + (hv - (d.hv || 0)) * .15; d.o.scale.multiplyScalar(1 + .05 * d.hv); d.o.position.z += .3 * d.hv;
      press(d.o, (now - (d.kick || -1e9)) / 1000, .9); haptic(d.o, (now - (d.hap || -1e9)) / 1000, 1.2);
    }
    lap.userData.lid.rotation.x = lerp(1.52, -.22, 1 - (1 - sm(clamp(inT * 1.5 - .35))) ** 2);
    coreG.scale.setScalar(.2 + .8 * ease(inT)); core.rotation.set(t * .25, t * .35, t * .15);
    const ck = clamp(1 - (now - coreKick) / 500); inner.scale.setScalar(1 + Math.sin(t * 5) * .1 + ck * .8); halo.scale.setScalar(.7 + ck * .9 + Math.sin(t * 3) * .05); halo.material.opacity = .1 + ck * .25;
    S2.updateMatrixWorld(true);
    for (const k in D) { const c = curveOf(coreG.position.clone(), anchor(k)); wire[k].geometry.dispose(); wire[k].geometry = new THREE.TubeGeometry(c, 40, .012, 6, false); wire[k].userData.c = c; }
    wireMat.opacity = .5 * ease(inT);
    for (let i = pkts.length - 1; i >= 0; i--) { const q = pkts[i], a = (now - q.t0) / q.dur; if (a >= 1) { W0.remove(q.m); q.gl && W0.remove(q.gl); pkts.splice(i, 1); q.done && q.done(); continue; }
      const k = q.from === 'core' ? q.to : q.from, c = wire[k].userData.c, s = q.from === 'core' ? ease(a) : 1 - ease(a); q.m.position.copy(c.getPoint(s)); q.gl && q.gl.position.copy(q.m.position); }
    if (Math.random() < dt * 2.2) { const k = ['web', 'mob', 'wat'][Math.random() * 3 | 0]; Math.random() < .5 ? sendPk(k, 'core') : sendPk('core', k); }
    if (now - lastAct > 5200 && inT >= 1) { lastAct = now; const k = ['wat', 'web', 'mob'][autoI++ % 3]; act(k, k === 'wat' ? { u: .5, v: .82 } : k === 'mob' ? { u: .5, v: (296 + (3 + autoI % 5) * 118 + 50) / 1200 } : { u: .6, v: .6 }); }
    draw();
    R.render(S2, cam);
  }
  requestAnimationFrame(frame);
})();
/* ---------------- loop ---------------- */
const Q = new URLSearchParams(location.search), DBG = Q.get('shot');
if (DBG) { const st = document.createElement('style'); st.textContent = 'body>*:not(#gl){visibility:hidden!important}html,body{background:' + (Q.get('bg') || '#2a2d3a') + '!important}#gl{opacity:1!important}'; document.head.appendChild(st); }
const covers = [...document.querySelectorAll('.cover.c3d')];
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let mx = 0, my = 0; addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
const MSHIFT = { web: -1.3, mobile: -.75, operations: -.75, contact: -1.0, work: -1.5, connected: -1.15 };
const SHIFT = { web: .35, connected: .2, work: .2, housekeeper: .1, operations: .1 };
let cur = null, ps = 0, es = 0, lastNow = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - lastNow) / 1000); lastNow = now;
  let t = now / 1000, H = innerHeight, name, p, en;
  if (DBG) { name = DBG; p = +(Q.get('p') ?? .5); en = 1; t = +(Q.get('t') ?? t); canvas.style.clipPath = 'none'; }
  else {
    let best = null, area = 0;
    for (const c of covers) { const r = c.getBoundingClientRect(); const vis = Math.min(H, r.bottom) - Math.max(0, r.top); if (vis > area) { area = vis; best = { c, r }; } }
    if (!best || area <= 0) { canvas.style.opacity = 0; requestAnimationFrame(loop); return; }
    const { c, r } = best; name = c.dataset.shot;
    p = clamp(-r.top / (r.height - H)); en = clamp((H - r.top) / H);
    const top = Math.max(0, r.top), bot = Math.min(H, r.bottom);
    canvas.style.clipPath = `inset(${top}px 0 ${H - bot}px 0)`; canvas.style.opacity = 1;
  }
  if (name !== cur) { for (const k in SC) SC[k].g.visible = k === name; cur = name; ps = p; es = en; }
  ps += (p - ps) * (DBG ? 1 : 1 - Math.exp(-dt / .32)); es += (en - es) * (DBG ? 1 : 1 - Math.exp(-dt / .22));
  const sc = SC[name];
  if (sc) {
    const mob = innerWidth / innerHeight < .9, rise = (1 - ease(clamp(es))) * -2.6;
    sc.g.position.set(mob ? (MSHIFT[name] ?? -1.12) : SHIFT[name] ?? .15, (mob ? 1.0 : 0) + rise, 0); sc.g.scale.setScalar(mob ? .62 : 1);
    sc.update(clamp(ps), t);
  }
  const kp = 1 - Math.exp(-dt / .6); root.rotation.y += ((mx * .14) - root.rotation.y) * kp; root.rotation.x += ((my * .07) - root.rotation.x) * kp;
  if (DBG && Q.get('ry')) root.rotation.y = +Q.get('ry');
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------------- stills: feature-card devices rendered from the same 3D models ----------------
   · watch: a full three-quarter render (worn band) with its screen drawn in
   · phone: a frontal orthographic render of the real phone with the screen cut out, so each card's
     HTML screen shows through the 3D frame. CSS mock stays as fallback if WebGL is unavailable. */
(async function stills() {
  const ws = [...document.querySelectorAll('.watch[data-still]')], ps = [...document.querySelectorAll('.phone[data-still]')];
  if (!ws.length && !ps.length) return;
  try { await document.fonts.ready; } catch (e) { }
  let R;
  try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
  const S = new THREE.Scene(), pm = new THREE.PMREMGenerator(R); S.environment = studioEnv(pm);
  S.add(key.clone(), rim.clone(), fill.clone(), new THREE.AmbientLight(0xffffff, .22));
  const shot = (w, h) => { R.setSize(w, h, false); return R.domElement.toDataURL('image/png'); };
  if (ws.length) {
    const sc = screen(300, 368, drawWatch); sc.redraw({ wake: 1, note: true, noteA: '다음 · 14:00', noteB: '논현동 정OO님', ring: .42 });
    const w = makeWatch(sc); w.rotation.set(-.18, -.8, .2); S.add(w);
    const cam = new THREE.PerspectiveCamera(16, 720 / 820, .1, 50); cam.position.set(.06, .02, 4.2);
    R.render(S, cam); const url = shot(720, 820); R.render(S, cam); const url2 = R.domElement.toDataURL('image/png');
    ws.forEach(el => { const img = new Image(); img.alt = '워치 체크인 화면'; img.className = 'still'; img.src = url2 || url; img.onload = () => el.classList.add('ready'); el.appendChild(img); });
    S.remove(w);
  }
  if (ps.length) {
    const ph = makePhone(screen(8, 8, () => { }));
    const hole = new THREE.MeshBasicMaterial({ colorWrite: false });
    ph.traverse(o => { if (o.isMesh && o.material === M.cover) o.visible = false; });
    ph.userData.scr.material = hole; ph.userData.scr.position.z += .004; ph.userData.scr.renderOrder = -1;
    S.add(ph);
    const FW = .86, FH = FW * 502 / 250, cam = new THREE.OrthographicCamera(-FW / 2, FW / 2, FH / 2, -FH / 2, .1, 20); cam.position.set(0, 0, 5);
    R.setSize(500, 1004, false); R.render(S, cam); const url = R.domElement.toDataURL('image/png');
    ps.forEach(el => { const img = new Image(); img.alt = ''; img.className = 'still'; img.src = url; img.onload = () => el.classList.add('ready'); el.appendChild(img); });
  }
  R.dispose(); R.forceContextLoss();
})();
