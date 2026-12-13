(() => {
const ML_HTML="<svg width=\"0\" height=\"0\" data-art=\"ml0\" aria-hidden=\"true\">  <defs>\n    <symbol id=\"ml-logo\" viewBox=\"0 0 128 128\">\n      <mask id=\"ml-lm\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"128\" height=\"128\"><rect width=\"128\" height=\"128\" fill=\"#fff\"/><rect x=\"24\" y=\"42\" width=\"80\" height=\"22\" rx=\"1.5\" fill=\"#000\"/><rect x=\"53\" y=\"42\" width=\"22\" height=\"88\" fill=\"#000\"/></mask>\n      <g mask=\"url(#ml-lm)\"><path fill=\"#2456A6\" d=\"M 0,0 H 36 A 28,28 0 0 1 64,28 V 64 H 28 A 28,28 0 0 1 0,36 Z\"/><path fill=\"#6740A6\" d=\"M 128,0 H 92 A 28,28 0 0 0 64,28 V 64 H 100 A 28,28 0 0 0 128,36 Z\"/><path fill=\"#276C50\" d=\"M 0,128 V 92 A 28,28 0 0 1 28,64 H 64 V 100 A 28,28 0 0 1 36,128 Z\"/><path fill=\"#94501D\" d=\"M 128,128 V 92 A 28,28 0 0 0 100,64 H 64 V 100 A 28,28 0 0 0 92,128 Z\"/></g>\n    </symbol>\n    <!-- orla de pergamino: marco doble y esquinas con volutas -->\n    <symbol id=\"ml-orla-perg\" viewBox=\"0 0 300 400\" preserveAspectRatio=\"none\">\n      <g fill=\"none\" stroke=\"#A9772F\" vector-effect=\"non-scaling-stroke\">\n        <rect x=\"14\" y=\"14\" width=\"272\" height=\"372\" rx=\"6\" stroke-width=\"2.2\" vector-effect=\"non-scaling-stroke\"/>\n        <rect x=\"21\" y=\"21\" width=\"258\" height=\"358\" rx=\"4\" stroke-width=\"1\" stroke-opacity=\".7\" vector-effect=\"non-scaling-stroke\"/>\n      </g>\n    </symbol>\n    <symbol id=\"ml-voluta\" viewBox=\"0 0 60 60\">\n      <g fill=\"none\" stroke=\"#A9772F\" stroke-width=\"2\" stroke-linecap=\"round\">\n        <path d=\"M4 56 C4 26 26 4 56 4\"/>\n        <path d=\"M12 56 C12 34 34 12 56 12\" stroke-opacity=\".6\"/>\n        <path d=\"M20 30 c-8 0 -10 -10 -3 -12 c6 -2 9 5 4 8\"/>\n        <path d=\"M30 20 c0 -8 10 -10 12 -3 c2 6 -5 9 -8 4\"/>\n        <circle cx=\"10\" cy=\"10\" r=\"3.2\" fill=\"#C9963F\" stroke=\"none\"/>\n      </g>\n    </symbol>\n    <symbol id=\"ml-voluta-oro\" viewBox=\"0 0 60 60\">\n      <g fill=\"none\" stroke=\"#E9C77A\" stroke-width=\"2.2\" stroke-linecap=\"round\">\n        <path d=\"M4 56 C4 26 26 4 56 4\"/>\n        <path d=\"M12 56 C12 34 34 12 56 12\" stroke-opacity=\".55\"/>\n        <path d=\"M20 30 c-8 0 -10 -10 -3 -12 c6 -2 9 5 4 8\"/>\n        <path d=\"M30 20 c0 -8 10 -10 12 -3 c2 6 -5 9 -8 4\"/>\n        <circle cx=\"10\" cy=\"10\" r=\"3.6\" fill=\"#F3D88F\" stroke=\"none\"/>\n      </g>\n    </symbol>\n  </defs>\n</svg>\n<div class=\"ml-escena\" id=\"ml-escena\" aria-hidden=\"true\">\n  <div class=\"ml-velo\" id=\"ml-velo\"></div>\n  <div class=\"ml-vuelo\" id=\"ml-vuelo\"><div class=\"ml-giro\" id=\"ml-giro\"><div class=\"ml-libro\" id=\"ml-libro\">\n    <!-- mitad derecha: página derecha + contracubierta -->\n    <div class=\"ml-mitad\" id=\"ml-der\">\n      <div class=\"ml-cara ml-perg ml-der\"><svg class=\"ml-orla\" aria-hidden=\"true\"><use href=\"#ml-orla-perg\"/></svg>\n        <svg aria-hidden=\"true\" data-art=\"ml1\"><use href=\"#ml-voluta\"/></svg>\n        <svg aria-hidden=\"true\" data-art=\"ml2\"><use href=\"#ml-voluta\"/></svg>\n        <div class=\"ml-texto\"><span class=\"ml-escrito\" id=\"ml-txtDer\">¡Que descanses!</span><div class=\"ml-sub\" id=\"ml-subDer\">Hasta mañana, <span data-book-name></span></div></div>\n        <div class=\"ml-folio\">II</div></div>\n      <div class=\"ml-cara ml-dorso ml-tapa ml-trasera\"></div>\n      <div class=\"ml-canto\"><div class=\"ml-cara\"></div></div>\n    </div>\n    <!-- hojas sueltas (vuelan en el cierre); la de arriba lleva el texto izquierdo -->\n    <div class=\"ml-hoja\" id=\"ml-h3\" data-art=\"ml3\"><div class=\"ml-cara ml-perg ml-der\"></div><div class=\"ml-cara ml-dorso ml-perg ml-izq\"><svg class=\"ml-orla\" aria-hidden=\"true\"><use href=\"#ml-orla-perg\"/></svg>\n        <svg aria-hidden=\"true\" data-art=\"ml4\"><use href=\"#ml-voluta\"/></svg>\n        <svg aria-hidden=\"true\" data-art=\"ml5\"><use href=\"#ml-voluta\"/></svg>\n        <div class=\"ml-texto\"><span class=\"ml-escrito\" id=\"ml-txtIzq\">¡Buen trabajo!</span><div class=\"ml-sub\" id=\"ml-subIzq\"><span data-book-day></span></div></div>\n        <div class=\"ml-folio\">I</div></div></div>\n    <div class=\"ml-hoja\" id=\"ml-h2\" data-art=\"ml6\"><div class=\"ml-cara ml-perg ml-der\"></div><div class=\"ml-cara ml-dorso ml-perg ml-izq\"></div></div>\n    <div class=\"ml-hoja\" id=\"ml-h1\" data-art=\"ml7\"><div class=\"ml-cara ml-perg ml-der\"></div><div class=\"ml-cara ml-dorso ml-perg ml-izq\"></div></div>\n    <!-- mitad izquierda: cubierta (portada por fuera) + guarda -->\n    <div class=\"ml-mitad\" id=\"ml-izq\">\n      <div class=\"ml-cara ml-tapa ml-portada\" id=\"ml-portada\">\n        <div class=\"ml-arte\" id=\"ml-arte\">\n          <svg class=\"ml-orla\" aria-hidden=\"true\" viewBox=\"0 0 300 400\" preserveAspectRatio=\"none\" data-art=\"ml8\"><g fill=\"none\" stroke=\"#E9C77A\"><rect x=\"16\" y=\"16\" width=\"268\" height=\"368\" rx=\"8\" stroke-width=\"2.4\" vector-effect=\"non-scaling-stroke\"/><rect x=\"24\" y=\"24\" width=\"252\" height=\"352\" rx=\"5\" stroke-width=\"1\" stroke-opacity=\".6\" vector-effect=\"non-scaling-stroke\"/></g></svg>\n          <svg aria-hidden=\"true\" data-art=\"ml9\"><use href=\"#ml-voluta-oro\"/></svg>\n          <svg aria-hidden=\"true\" data-art=\"ml10\"><use href=\"#ml-voluta-oro\"/></svg>\n          <svg aria-hidden=\"true\" data-art=\"ml11\"><use href=\"#ml-voluta-oro\"/></svg>\n          <svg aria-hidden=\"true\" data-art=\"ml12\"><use href=\"#ml-voluta-oro\"/></svg>\n          <div class=\"ml-sello\"><svg aria-hidden=\"true\"><use href=\"#ml-logo\"/></svg></div>\n          <div class=\"ml-sle\">SLE</div>\n          <div class=\"ml-nombre\">EDUcaT</div>\n          <div class=\"ml-lema\">Cuaderno de la jornada</div>\n        </div>\n      </div>\n      <div class=\"ml-cara ml-dorso ml-perg ml-izq\"></div>\n    </div>\n    <!-- lomo -->\n    <div class=\"ml-lomo\"><div class=\"ml-cara\"><span class=\"ml-banda\"></span><svg class=\"ml-lg\" aria-hidden=\"true\"><use href=\"#ml-logo\"/></svg><span class=\"ml-tit\">SLE EDUcaT</span><svg class=\"ml-lg\" aria-hidden=\"true\"><use href=\"#ml-logo\"/></svg><span class=\"ml-banda\"></span></div></div>\n  </div></div></div>\n  <canvas class=\"ml-chispas\" id=\"ml-chispas\"></canvas>\n</div>\n";
window.Edu.dayBook = function escenaLibro(boton, alFinal, nombre, fecha){
  if (document.getElementById('ml-capa')) return;
  const capa=document.createElement('div'); capa.id='ml-capa'; capa.innerHTML=ML_HTML;
  capa.querySelector('[data-book-name]').textContent=nombre;
  capa.querySelector('[data-book-day]').textContent=fecha;
   document.body.appendChild(capa);
'use strict';
const $ = (s) => capa.querySelector(s);
const escena = $('#ml-escena'), velo = $('#ml-velo'), vuelo = $('#ml-vuelo'), giro = $('#ml-giro'), libro = $('#ml-libro');
const izq = $('#ml-izq'), der = $('#ml-der'), hojas = [$('#ml-h3'), $('#ml-h2'), $('#ml-h1')], arte = $('#ml-arte'), portada = $('#ml-portada');
const lienzo = $('#ml-chispas'), ctx = lienzo.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// grano para la desintegración (máscara SVG de ruido, sin dependencias)
const grano = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='4'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.2 1.75'/><\/filter><rect width='180' height='180' filter='url(%23n)'/><\/svg>") + "\")";
capa.style.setProperty('--grano', grano);

/* ---------------- partículas (canvas, mezcla aditiva) ---------------- */
const ORO = ['#FFF6D8', '#FFE7A3', '#F5C451', '#E8A93A', '#FFFFFF', '#F3D88F'];
const TINTE = ['#BFD3F5', '#D9C9F2', '#CFE8DC', '#F6DCC4'];
let dpr = 1, VW = 0, VH = 0;
const sprites = {};
function sprite(color, tipo) {
  const k = color + tipo; if (sprites[k]) return sprites[k];
  const c = document.createElement('canvas'), s = 64; c.width = c.height = s; const g = c.getContext('2d');
  if (tipo === 'p') {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, '#fff'); r.addColorStop(.18, color); r.addColorStop(.5, color + '55'); r.addColorStop(1, color + '00');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  } else {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, color + 'aa'); r.addColorStop(1, color + '00'); g.fillStyle = r; g.fillRect(0, 0, s, s);
    g.fillStyle = '#fff'; g.beginPath();
    const c0 = s / 2, L = s * .48, w = s * .07;
    g.moveTo(c0, c0 - L); g.quadraticCurveTo(c0 + w, c0 - w, c0 + L, c0); g.quadraticCurveTo(c0 + w, c0 + w, c0, c0 + L);
    g.quadraticCurveTo(c0 - w, c0 + w, c0 - L, c0); g.quadraticCurveTo(c0 - w, c0 - w, c0, c0 - L); g.fill();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.globalAlpha = .55; g.fillRect(0, 0, s, s);
  }
  return (sprites[k] = c);
}
let parts = [];
function emitir(x, y, n, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = o.ang != null ? o.ang + (Math.random() - .5) * (o.abre ?? 6.28) : Math.random() * 6.28;
    const v = (o.v ?? 80) * (.35 + Math.random() * .9);
    const pal = o.pal || ORO;
    parts.push({
      x: x + (Math.random() - .5) * (o.dx ?? 0), y: y + (Math.random() - .5) * (o.dy ?? 0),
      vx: Math.cos(a) * v + (o.vx ?? 0), vy: Math.sin(a) * v + (o.vy ?? 0),
      t: 0, vida: (o.vida ?? 1.1) * (.6 + Math.random() * .8), tam: (o.tam ?? 10) * (.5 + Math.random()),
      col: pal[(Math.random() * pal.length) | 0], tipo: Math.random() < (o.estrellas ?? .35) ? 's' : 'p',
      giro: (Math.random() - .5) * 6, rot: Math.random() * 6.28, g: o.g ?? 30, roce: o.roce ?? 1.6,
      cx: o.cx, cy: o.cy, w: o.w ?? 0, sube: o.sube ?? 0
    });
  }
}
function pasoParticulas(dt) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, VW, VH);
  ctx.globalCompositeOperation = 'lighter';
  const vivos = [];
  for (const p of parts) {
    p.t += dt; if (p.t >= p.vida) continue;
    if (p.w && p.cx != null) { // remolino: componente tangencial alrededor de (cx,cy)
      const rx = p.x - p.cx, ry = p.y - p.cy, d = Math.hypot(rx, ry) || 1;
      p.vx += (-ry / d) * p.w * dt * 60 + (rx / d) * 14 * dt * 60 * .1;
      p.vy += (rx / d) * p.w * dt * 60 + (ry / d) * 14 * dt * 60 * .1;
    }
    const f = Math.exp(-p.roce * dt); p.vx *= f; p.vy *= f; p.vy += (p.g - p.sube) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.giro * dt;
    const k = p.t / p.vida, al = k < .15 ? k / .15 : 1 - (k - .15) / .85;
    const s = p.tam * (p.tipo === 's' ? (0.8 + .4 * Math.sin(p.t * 18 + p.rot)) : 1) * (1 - k * .4);
    ctx.globalAlpha = Math.max(0, al);
    if (p.tipo === 's') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * .3); ctx.drawImage(sprite(p.col, 's'), -s, -s, s * 2, s * 2); ctx.restore(); }
    else ctx.drawImage(sprite(p.col, 'p'), p.x - s, p.y - s, s * 2, s * 2);
    vivos.push(p);
  }
  parts = vivos;
  ctx.globalAlpha = 1;
}
function halo(x, y, r, a) { // resplandor detrás del libro
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,226,150,.55)'); g.addColorStop(.4, 'rgba(233,180,80,.18)'); g.addColorStop(1, 'rgba(233,180,80,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
}
function medir() {
  dpr = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight;
  lienzo.width = VW * dpr; lienzo.height = VH * dpr;
}

/* ---------------- utilidades de tiempo ---------------- */
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (k) => Math.max(0, Math.min(1, k));
const eio = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const eo = (k) => 1 - Math.pow(1 - k, 3);
const fase = (t, a, b) => clamp((t - a) / (b - a));
const bez = (p0, p1, p2, p3, k) => { const u = 1 - k; return u * u * u * p0 + 3 * u * u * k * p1 + 3 * u * k * k * p2 + k * k * k * p3; };

/* ---------------- guion (ms) ---------------- */
const G = {
  brilla: [0, 800],      // el botón brilla, vibra y suelta chispas
  muta: [450, 1050],     // el botón se convierte en libro cerrado
  vuela: [1050, 3500],   // vuelo curvo aleteando, crece
  abre: [3500, 4350],    // llega al centro y se abre (90 %)
  escribeI: [4350, 5250], escribeD: [5050, 5950],
  cierra: [7250, 8350],  // ~3 s abierto; cierre izquierda → derecha
  muestra: [8350, 8950], // gira y enseña portada y lomo
  deshace: [8800, 10500],// levita y se desintegra
  fin: 11100
};

let corriendo = false, t0 = 0, raf = 0, geo = null;

function geometria() {
  const W = Math.min(VW * .92, VH * .88 * 1.42), H = W / 1.42, T = W * .045;
  const r = boton.getBoundingClientRect();
  return { W, H, T, cx: VW / 2, cy: VH / 2, b: { x: r.left, y: r.top, w: r.width, h: r.height, mx: r.left + r.width / 2, my: r.top + r.height / 2 } };
}

// estado del libro en el instante t → transformaciones
function poseLibro(t) {
  const { W, H, cx, cy, b } = geo;
  // escala del libro cerrado al salir del botón: alto ≈ 2,4 veces el botón
  const s0 = Math.min(.5, (b.h * 2.4) / H), s1 = .42;
  let x, y, s, rz = 0, rx = 0, ry = 0;
  const kv = fase(t, ...G.vuela), ka = fase(t, ...G.abre);
  const xi = b.mx - s0 * W / 4, yi = b.my; // centro del lomo para que el libro cerrado quede sobre el botón
  if (t < G.vuela[0]) { x = xi; y = yi; s = s0; }
  else if (t < G.abre[0]) {
    const k = eio(kv);
    // curva con personalidad: sube, hace una S y entra al centro desde arriba
    const ex = cx + s1 * W * .0, ey = cy;
    x = bez(xi, xi - VW * .28, cx + VW * .34, ex, k) + Math.sin(kv * Math.PI * 3) * VW * .03 * (1 - kv);
    y = bez(yi, yi - VH * .55, cy - VH * .42, ey, k) + Math.sin(kv * Math.PI * 5) * VH * .025;
    s = lerp(s0, s1, eo(kv));
    rz = Math.sin(kv * Math.PI * 4) * 14 * (1 - kv * .6);
    rx = Math.sin(kv * Math.PI * 3 + 1) * 12;
    ry = Math.sin(kv * Math.PI * 2.5) * 18 - 8;
  } else {
    const k = eo(ka); x = cx; y = cy; s = lerp(s1, 1, k) + Math.sin(ka * Math.PI) * .03;
    rz = 0; rx = lerp(6, 0, k); ry = 0;
  }
  // tras cerrarse queda sobre la mitad derecha: lo recentramos y giramos para ver portada y lomo
  const kc = fase(t, ...G.cierra), km = fase(t, ...G.muestra), kd = fase(t, ...G.deshace);
  let ox = 0, giroY = 0, giroX = 0, sube = 0;
  if (t >= G.cierra[0]) {
    ox = -W / 4 * eio(clamp((kc - .35) / .65));
    giroY = 32 * eio(km) + Math.sin(kd * Math.PI * 2) * 6 * kd;
    giroX = 8 * eio(km) + Math.sin(kd * Math.PI * 3) * 3;
    sube = -Math.sin(kd * Math.PI) * H * .05 - eo(kd) * H * .04;
    s = lerp(1, .78, eio(km)) + Math.sin(kd * Math.PI * 4) * .012;
  }
  return { tx: x - cx + ox * s, ty: y - cy + sube, s, rz, rx, ry, giroY, giroX };
}

// ángulos de las mitades y hojas (grados). 0 = sobre la derecha, -180 = sobre la izquierda
function angulos(t) {
  const kv = fase(t, ...G.vuela), ka = fase(t, ...G.abre), kc = fase(t, ...G.cierra);
  let L = 0, R = 0;
  if (t >= G.vuela[0] && t < G.abre[0]) {
    // aleteo: 5 batidas, más amplias en medio del vuelo
    const am = Math.sin(kv * Math.PI);
    const b = .5 - .5 * Math.cos(kv * Math.PI * 2 * 5);
    L = -(8 + 58 * b * am) - 6 * kv; R = (4 + 32 * b * am);
  } else if (t >= G.abre[0]) {
    L = lerp(-6, -180, eio(ka)); R = lerp(0, 0, ka);
  }
  const hojasA = [L, L, L];
  if (t >= G.vuela[0] && t < G.abre[0]) { // las hojas siguen al ala con retraso (aleteo blando)
    for (let i = 0; i < 3; i++) { const tt = Math.max(G.vuela[0], t - 45 * (i + 1)); const k2 = fase(tt, ...G.vuela); const b2 = .5 - .5 * Math.cos(k2 * Math.PI * 2 * 5); hojasA[i] = -(8 + 58 * b2 * Math.sin(k2 * Math.PI)) * (0.55 + .15 * i); }
  } else if (t >= G.abre[0] && t < G.cierra[0]) {
    for (let i = 0; i < 3; i++) { const k2 = eio(fase(t - 60 * (2 - i), ...G.abre)); hojasA[i] = lerp(-4, -180, k2); }
  }
  const curl = [0, 0, 0];
  if (t >= G.cierra[0]) {
    // cierre: primero la hoja de arriba (h3), luego h2, h1 y al final la cubierta
    const dur = G.cierra[1] - G.cierra[0];
    for (let i = 0; i < 3; i++) {
      const k = clamp((t - G.cierra[0] - i * dur * .12) / (dur * .62));
      hojasA[i] = lerp(-180, 0, eio(k)); curl[i] = Math.sin(k * Math.PI) * (12 - i * 2);
    }
    const kL = clamp((t - G.cierra[0] - dur * .3) / (dur * .7));
    L = lerp(-180, 0, eio(kL));
  }
  return { L, R, hojasA, curl, kL: t >= G.cierra[0] ? clamp((t - G.cierra[0] - (G.cierra[1] - G.cierra[0]) * .3) / ((G.cierra[1] - G.cierra[0]) * .7)) : 0 };
}

function aplicar(t) {
  const p = poseLibro(t), a = angulos(t), T = geo.T;
  vuelo.style.transform = `translate3d(${p.tx}px,${p.ty}px,0) rotateZ(${p.rz}deg) rotateX(${p.rx}deg) rotateY(${p.ry}deg) scale(${p.s})`;
  giro.style.transform = `rotateY(${p.giroY}deg) rotateX(${p.giroX}deg)`;
  const zc = (z) => z * T / 4;
  // las capas se separan en Z solo cuando están sobre la derecha
  der.style.transform = `rotateY(${a.R}deg)`;
  hojas.forEach((h, i) => {
    const z = zc(i + 1);
    const curv = a.curl[i];
    h.style.transform = `rotateY(${a.hojasA[i]}deg) translateZ(${z}px) skewY(${curv * .35}deg) scaleX(${1 - Math.abs(curv) * .012})`;
  });
  izq.style.transform = `rotateY(${a.L}deg) translateZ(${zc(4)}px)`;
  return { p, a };
}

/* ---------------- escritura mágica ---------------- */
function escribir(el, k) {
  el.style.clipPath = `inset(-20% ${100 - k * 100}% -20% 0)`;
  if (k > 0 && k < 1) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width * k, y = r.top + r.height * (.35 + Math.random() * .4);
    emitir(x, y, 3, { v: 60, vida: .9, tam: geo.W * .009, g: -20, estrellas: .5 });
  }
}

/* ---------------- piel del botón (transformación continua) ---------------- */
let piel = null;
function crearPiel() {
  const b = geo.b;
  piel = document.createElement('div'); piel.className = 'ml-piel'; piel.innerHTML = boton.innerHTML;
  Object.assign(piel.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  piel.querySelector('svg')?.setAttribute('style', 'margin-right:8px');
  escena.appendChild(piel);
  boton.style.visibility = 'hidden';
}
function pasoPiel(t) {
  if (!piel) return;
  const b = geo.b, kb = fase(t, ...G.brilla), km = eio(fase(t, ...G.muta));
  const s0 = Math.min(.5, (b.h * 2.4) / geo.H), w1 = s0 * geo.W / 2, h1 = s0 * geo.H;
  const w = lerp(b.w, w1, km), h = lerp(b.h, h1, km);
  const vib = (1 - km) * Math.sin(t * .09) * 2.2 * Math.min(1, kb * 3);
  piel.style.left = (b.mx - w / 2 + vib) + 'px'; piel.style.top = (b.my - h / 2) + 'px';
  piel.style.width = w + 'px'; piel.style.height = h + 'px';
  piel.style.borderRadius = lerp(Math.min(b.h / 2, h / 2), geo.W * .012 * s0, km) + 'px';
  const brillo = Math.sin(kb * Math.PI) * .9 + km * .4;
  piel.style.boxShadow = `0 0 ${10 + 30 * brillo}px ${4 + 10 * brillo}px rgba(245,196,81,${.25 + .45 * brillo}), inset 0 0 ${12 * brillo}px rgba(255,231,163,${.6 * brillo})`;
  piel.style.color = `rgba(255,255,255,${1 - fase(t, 350, 700)})`;
  if (t > G.muta[1]) { piel.remove(); piel = null; }
}

/* ---------------- bucle ---------------- */
let ult = 0, mostrado = false, estalloCierre = false, estalloFinal = false, pasos = 0;
function bucle(now) {
  if (!capa.isConnected) return terminar();
  const t = now - t0, dt = Math.min(.05, (now - ult) / 1000 || .016); ult = now;
  pasoPiel(t);
  if (t >= G.muta[1] && !mostrado) { vuelo.style.visibility = 'visible'; mostrado = true; }
  arte.style.opacity = fase(t, G.muta[1] - 50, G.muta[1] + 450);
  const { p } = aplicar(t);
  // velo: se oscurece y desenfoca
  const kvelo = fase(t, 700, 3300), kfuera = fase(t, G.deshace[1] + 100, G.fin);
  velo.style.opacity = (eio(kvelo) * (1 - kfuera)).toFixed(3);
  const bl = (8 * eio(kvelo) * (1 - kfuera)).toFixed(2);
  velo.style.backdropFilter = velo.style.webkitBackdropFilter = `blur(${bl}px)`;

  pasoParticulas(dt);
  const b = geo.b;
  // fase 1: chispas desde el botón
  if (t < G.muta[1]) {
    const k = fase(t, ...G.brilla);
    const n = t < G.brilla[1] ? 3 + (k * 5 | 0) : 2;
    for (let i = 0; i < n; i++) {
      const lado = Math.random() * 2 * (b.w + b.h); let x, y;
      if (lado < b.w) { x = b.x + lado; y = b.y; } else if (lado < b.w + b.h) { x = b.x + b.w; y = b.y + lado - b.w; }
      else if (lado < 2 * b.w + b.h) { x = b.x + lado - b.w - b.h; y = b.y + b.h; } else { x = b.x; y = b.y + lado - 2 * b.w - b.h; }
      emitir(x, y, 1, { v: 50, vida: .9, tam: 7, g: -25 });
    }
  }
  // posición proyectada del libro
  let c = null;
  if (mostrado) { const r = portada.getBoundingClientRect(); c = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }
  // fase 2: estela del vuelo
  if (c && t >= G.vuela[0] && t < G.abre[1]) {
    halo(c.x, c.y, Math.max(c.w, c.h) * 1.1, .8);
    emitir(c.x, c.y, 6, { dx: c.w * .8, dy: c.h * .8, v: 40, vida: 1.4, tam: 9 + c.w * .02, g: 18, roce: 2.2, estrellas: .45 });
    if (Math.random() < .5) emitir(c.x, c.y, 2, { dx: c.w, dy: c.h, v: 30, vida: 1.8, tam: 6, pal: TINTE, g: 10 });
  }
  // apertura: destello
  if (t >= G.abre[0] && t < G.abre[0] + 40 && c) emitir(VW / 2, VH / 2, 70, { v: 520, vida: 1.2, tam: 14, roce: 2.8, g: 20, estrellas: .55 });
  // fase 3: escritura
  escribir($('#ml-txtIzq'), eio(fase(t, ...G.escribeI)));
  escribir($('#ml-txtDer'), eio(fase(t, ...G.escribeD)));
  $('#ml-subIzq').style.opacity = fase(t, G.escribeI[1] - 100, G.escribeI[1] + 400);
  $('#ml-subDer').style.opacity = fase(t, G.escribeD[1] - 100, G.escribeD[1] + 400);
  if (t > G.abre[1] && t < G.cierra[0] && Math.random() < .35) { // centelleo suave mientras se lee
    emitir(VW / 2 + (Math.random() - .5) * geo.W, VH / 2 + (Math.random() - .5) * geo.H, 1, { v: 10, vida: 1.6, tam: 8, g: -8, estrellas: .8 });
  }
  // fase 4: cierre y estallido al juntarse las tapas
  const kL = fase(t, G.cierra[0] + (G.cierra[1] - G.cierra[0]) * .3, G.cierra[1]);
  if (!estalloCierre && kL >= .97) {
    estalloCierre = true;
    const r = portada.getBoundingClientRect();
    const x = r.left + r.width * .1, y = r.top + r.height / 2;
    emitir(x, y, 110, { dy: r.height * .9, v: 460, ang: Math.PI, abre: 2.2, vida: 1.5, tam: 13, roce: 2.4, g: 30, estrellas: .5 });
    emitir(r.right, y, 60, { dy: r.height * .9, v: 380, ang: 0, abre: 1.6, vida: 1.3, tam: 11, roce: 2.4 });
  }
  if (t > G.cierra[0] && t < G.cierra[1] && c) halo(c.x, c.y, geo.W * .45, .35);
  // fase 6: levita y se deshace en polvo que gira en espiral
  if (t >= G.deshace[0] && !libro.classList.contains('ml-deshace')) libro.classList.add('ml-deshace');
  if (t >= G.deshace[0] && t < G.deshace[1] + 150 && c) {
    const k = fase(t, ...G.deshace);
    const rr = 1.08 - k; // radio relativo del borde que se deshace
    const n = 18 + (k * 40 | 0);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * 6.28;
      const x = c.x + Math.cos(ang) * c.w * .52 * Math.max(.05, rr) * (.9 + Math.random() * .2);
      const y = c.y + Math.sin(ang) * c.h * .52 * Math.max(.05, rr) * (.9 + Math.random() * .2);
      emitir(x, y, 1, { v: 70, ang: ang, abre: 1, vida: 1.6 + Math.random(), tam: 6 + Math.random() * 7, g: -40, sube: 30, roce: .9,
        cx: c.x, cy: c.y, w: 3.2 * (Math.random() < .5 ? 1 : -1), estrellas: .3 });
    }
    halo(c.x, c.y, Math.max(c.w, c.h) * (0.9 - k * .5), .6 * (1 - k));
  }
  if (!estalloFinal && t >= G.deshace[1] - 120 && c) {
    estalloFinal = true;
    emitir(c.x, c.y, 140, { v: 300, vida: 1.8, tam: 10, g: -60, roce: 1.2, cx: c.x, cy: c.y, w: 4, estrellas: .45 });
  }
  if (t >= G.deshace[1]) vuelo.style.visibility = 'hidden';
  if (t >= G.fin - 450 && !avisado) { avisado = true; terminar(); alFinal(); return; }
  if (t < G.fin + 600 || parts.length) { raf = requestAnimationFrame(bucle); }
  else terminar();
}

function terminar() {
  corriendo = false; escena.hidden = true; cancelAnimationFrame(raf);
  ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  // en la app real: aquí se cierra la sesión y se carga el login (no tocamos esa lógica)
  capa.remove(); boton.style.visibility = '';
}

function preparar() {
  medir(); geo = geometria();
  escena.style.setProperty('--W', geo.W + 'px'); escena.style.setProperty('--H', geo.H + 'px'); escena.style.setProperty('--T', geo.T + 'px');
  parts = []; mostrado = false; estalloCierre = false; estalloFinal = false;
  vuelo.style.visibility = 'hidden'; libro.classList.remove('ml-deshace');
  ['#ml-txtIzq', '#ml-txtDer'].forEach((s) => ($(s).style.clipPath = 'inset(-20% 100% -20% 0)'));
}

let avisado = false;
corriendo = true; preparar(); crearPiel(); aplicar(0);
t0 = performance.now(); ult = t0; raf = requestAnimationFrame(bucle);

};
})();
