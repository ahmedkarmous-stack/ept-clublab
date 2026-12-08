/**
 * Ciel animé en arrière-plan : étoiles scintillantes, constellations, comètes et planètes dessinées.
 * - Mode sombre : nuit étoilée lumineuse, comètes blanches, halo autour des astres.
 * - Mode clair : « ciel de papier » : étincelles à l'encre, comètes dorées, astres illustrés.
 * Étoiles et comètes sur un <canvas> (fluide), planètes en SVG (net à toutes les tailles).
 * Rien n'est animé si l'utilisateur a demandé moins d'animations ; pause quand l'onglet est caché.
 */
(function () {
  const root = document.getElementById('sky');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = () => document.documentElement.getAttribute('data-theme') === 'dark';

  /* ---------------- Planètes (SVG) ---------------- */
  const PLANETS = {
    ringed: `<svg viewBox="0 0 220 150" aria-hidden="true">
      <defs>
        <radialGradient id="pg-r" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".55" stop-color="#e8b54a"/><stop offset="1" stop-color="#a8761e"/></radialGradient>
        <radialGradient id="pg-rs" cx="30%" cy="25%" r="85%"><stop offset=".55" stop-color="#17154a" stop-opacity="0"/><stop offset="1" stop-color="#17154a" stop-opacity=".45"/></radialGradient>
        <clipPath id="pc-r"><circle cx="110" cy="75" r="46"/></clipPath>
      </defs>
      <g transform="rotate(-16 110 75)">
        <path class="ring" d="M14 75a96 24 0 0 1 192 0" fill="none" stroke-width="7" stroke-linecap="round" opacity=".55"/>
        <path class="ring2" d="M24 75a86 19 0 0 1 172 0" fill="none" stroke-width="2.2" opacity=".7"/>
      </g>
      <circle cx="110" cy="75" r="46" fill="url(#pg-r)"/>
      <g clip-path="url(#pc-r)" fill="none" stroke="#a8761e" stroke-linecap="round">
        <path d="M58 58c18 6 34-4 52 2s34 6 54-2" stroke-width="5" opacity=".35"/>
        <path d="M60 78c20 5 36-3 54 1s32 5 52-1" stroke-width="7" stroke="#1f1c5c" opacity=".22"/>
        <path d="M62 97c16 4 32-2 48 1s30 3 50-2" stroke-width="4" opacity=".4"/>
        <ellipse cx="128" cy="86" rx="9" ry="4.5" fill="#c9862a" stroke="none" opacity=".55"/>
      </g>
      <circle cx="110" cy="75" r="46" fill="url(#pg-rs)"/>
      <path d="M86 48a34 34 0 0 1 22-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>
      <g transform="rotate(-16 110 75)">
        <path class="ring" d="M206 75a96 24 0 0 1-192 0" fill="none" stroke-width="7" stroke-linecap="round"/>
        <path class="ring2" d="M196 75a86 19 0 0 1-172 0" fill="none" stroke-width="2.2"/>
      </g>
    </svg>`,
    moon: `<svg viewBox="0 0 130 130" aria-hidden="true">
      <defs>
        <radialGradient id="pg-m" cx="38%" cy="32%" r="72%"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#f0e2c4"/><stop offset="1" stop-color="#cdb486"/></radialGradient>
        <radialGradient id="pg-mh" cx="50%" cy="50%" r="50%"><stop offset=".62" stop-color="#ffeec2" stop-opacity=".55"/><stop offset="1" stop-color="#ffeec2" stop-opacity="0"/></radialGradient>
        <mask id="pm-m"><rect width="130" height="130" fill="#fff"/><circle cx="88" cy="50" r="44" fill="#000"/></mask>
        <clipPath id="pc-m"><circle cx="65" cy="65" r="44"/></clipPath>
      </defs>
      <circle class="halo" cx="65" cy="65" r="64" fill="url(#pg-mh)"/>
      <circle cx="65" cy="65" r="44" fill="url(#pg-m)"/>
      <g clip-path="url(#pc-m)" fill="#b89a66">
        <circle cx="48" cy="52" r="8" opacity=".45"/><circle cx="46" cy="50" r="8" fill="#fffaf0" opacity=".5"/><circle cx="48" cy="52" r="6" opacity=".35"/>
        <circle cx="70" cy="84" r="11" opacity=".35"/><circle cx="68" cy="82" r="9" fill="#fffaf0" opacity=".35"/>
        <circle cx="40" cy="80" r="4.5" opacity=".45"/><circle cx="78" cy="40" r="3.5" opacity=".4"/><circle cx="90" cy="70" r="5" opacity=".3"/>
        <circle cx="58" cy="104" r="3" opacity=".4"/>
      </g>
      <circle class="shade" cx="65" cy="65" r="44" fill="#17154a" mask="url(#pm-m)" opacity="0"/>
      <circle cx="65" cy="65" r="44" fill="none" stroke="#a8875a" stroke-width="1.2" opacity=".5"/>
    </svg>`,
    blue: `<svg viewBox="0 0 160 120" aria-hidden="true">
      <defs>
        <radialGradient id="pg-b" cx="35%" cy="30%" r="78%"><stop offset="0" stop-color="#9fd1ff"/><stop offset=".5" stop-color="#4a6fd8"/><stop offset="1" stop-color="#1f1c5c"/></radialGradient>
        <clipPath id="pc-b"><circle cx="80" cy="60" r="30"/></clipPath>
        <clipPath id="pc-bf"><rect x="0" y="60" width="160" height="60"/></clipPath>
      </defs>
      <ellipse cx="80" cy="60" rx="62" ry="21" class="orbit" fill="none" stroke-width="1.2" stroke-dasharray="2 5"/>
      <circle r="5.5" class="sat"><animateMotion dur="14s" repeatCount="indefinite" path="M142 60A62 21 0 1 1 18 60A62 21 0 1 1 142 60"/></circle>
      <circle cx="80" cy="60" r="30" fill="url(#pg-b)"/>
      <g clip-path="url(#pc-b)" fill="#7cc0a0" opacity=".55">
        <path d="M58 48c6-6 16-4 18 2s-4 10-10 12-12 2-12-4 2-6 4-10Z"/>
        <path d="M84 64c8-2 16 2 18 8s-6 12-14 10-12-6-10-12 2-5 6-6Z"/>
      </g>
      <path d="M64 40a22 22 0 0 1 14-6" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>
      <g clip-path="url(#pc-bf)"><ellipse cx="80" cy="60" rx="62" ry="21" class="orbit" fill="none" stroke-width="1.2" stroke-dasharray="2 5"/><circle r="5.5" class="sat"><animateMotion dur="14s" repeatCount="indefinite" path="M142 60A62 21 0 1 1 18 60A62 21 0 1 1 142 60"/></circle></g>
    </svg>`,
    red: `<svg viewBox="0 0 60 60" aria-hidden="true">
      <defs><radialGradient id="pg-d" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffb08a"/><stop offset=".6" stop-color="#d4593e"/><stop offset="1" stop-color="#7a2a22"/></radialGradient></defs>
      <circle cx="30" cy="30" r="20" fill="url(#pg-d)"/>
      <circle cx="24" cy="34" r="4" fill="#7a2a22" opacity=".35"/><circle cx="36" cy="24" r="2.5" fill="#7a2a22" opacity=".35"/>
      <path d="M18 22a14 14 0 0 1 8-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    </svg>`
  };
  const canvas = document.createElement('canvas');
  root.appendChild(canvas);
  Object.keys(PLANETS).forEach(k => {
    const d = document.createElement('div');
    d.className = 'astro astro-' + k;
    d.innerHTML = PLANETS[k];
    root.appendChild(d);
  });

  /* ---------------- Étoiles, constellations, comètes (canvas) ---------------- */
  const g = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, stars = [], comets = [], nextComet = 0, last = 0, running = false;
  const CONSTELLATIONS = [ // coordonnées relatives (0..1) ; l'une à gauche, l'autre à droite
    [[.05, .55], [.09, .5], [.13, .53], [.16, .47], [.2, .5], [.18, .58], [.13, .53]],
    [[.82, .62], [.86, .58], [.9, .6], [.93, .54], [.9, .6], [.92, .67]]
  ];

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    const n = Math.round(Math.min(220, Math.max(60, W * H / 7000)));
    stars = Array.from({ length: n }, () => ({
      x: Math.random(), y: Math.random(),
      r: Math.pow(Math.random(), 2.4) * 1.7 + .35,
      p: Math.random() * Math.PI * 2, s: .6 + Math.random() * 1.8,
      hue: Math.random()
    }));
    if (!running) draw(performance.now());
  }

  function spark(x, y, r, color, a) {
    g.globalAlpha = a; g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, y - r * 2.6); g.quadraticCurveTo(x, y, x + r * 2.6, y);
    g.quadraticCurveTo(x, y, x, y + r * 2.6); g.quadraticCurveTo(x, y, x - r * 2.6, y);
    g.quadraticCurveTo(x, y, x, y - r * 2.6); g.fill();
  }

  // Les comètes tombent dans les marges (de part et d'autre du contenu central), en diagonale.
  function spawnComet(now) {
    const left = Math.random() < .5;
    const band = Math.max(.16, Math.min(.3, 260 / W));
    const x = left ? W * band * (.35 + .65 * Math.random()) : W * (1 - band * (.35 + .65 * Math.random()));
    const out = left ? -1 : 1; // toujours vers le bord : la comète reste visible dans la marge
    const ang = (.12 + Math.random() * .38) * out; // écart à la verticale (rad)
    const speed = H / (1500 + Math.random() * 1300); // px par ms
    comets.push({
      x, y: -40 - Math.random() * 60, vx: Math.sin(ang) * speed, vy: Math.cos(ang) * speed,
      len: 110 + Math.random() * 150, w: 1.5 + Math.random() * 1.5, born: now
    });
    nextComet = now + 2200 + Math.random() * 4200;
  }

  function draw(now) {
    const dk = dark();
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    const t = now / 1000;

    // Constellations : traits fins façon carnet
    g.lineWidth = 1; g.setLineDash([2, 5]);
    g.strokeStyle = dk ? 'rgba(244,220,160,.22)' : 'rgba(31,28,92,.16)';
    CONSTELLATIONS.forEach(c => {
      g.globalAlpha = 1; g.beginPath();
      c.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
      g.stroke();
    });
    g.setLineDash([]);
    CONSTELLATIONS.forEach((c, k) => c.forEach(([x, y], i) => {
      const a = .55 + .45 * Math.sin(t * 1.3 + i + k * 2);
      spark(x * W, y * H, dk ? 1.6 : 1.4, dk ? '#fff3cf' : '#1f1c5c', dk ? .5 + a * .5 : .25 + a * .25);
    }));

    // Étoiles
    for (const s of stars) {
      const tw = reduce ? .8 : .55 + .45 * Math.sin(t * s.s + s.p);
      const x = s.x * W, y = s.y * H;
      if (dk) {
        const col = s.hue < .15 ? '#cfe2ff' : s.hue < .3 ? '#ffe7b0' : '#ffffff';
        if (s.r > 1.35) { spark(x, y, s.r * .9, col, .35 + tw * .6); }
        g.globalAlpha = .25 + tw * .75; g.fillStyle = col;
        g.beginPath(); g.arc(x, y, s.r, 0, 6.283); g.fill();
      } else if (s.hue < .55) { // moins d'étoiles le jour, dessinées à l'encre
        const col = s.hue < .2 ? '#1f1c5c' : '#a8761e';
        if (s.r > 1.1) spark(x, y, s.r * .8, col, (.2 + tw * .3));
        else { g.globalAlpha = .16 + tw * .24; g.fillStyle = col; g.beginPath(); g.arc(x, y, s.r * .9, 0, 6.283); g.fill(); }
      }
    }

    // Comètes
    if (!reduce) {
      if (now > nextComet && comets.length < 3) spawnComet(now);
      const dt = Math.min(50, now - (last || now));
      comets = comets.filter(c => c.x > -400 && c.x < W + 400 && c.y < H + 300);
      for (const c of comets) {
        c.x += c.vx * dt; c.y += c.vy * dt;
        const n = Math.hypot(c.vx, c.vy), ux = c.vx / n, uy = c.vy / n;
        const tx = c.x - ux * c.len, ty = c.y - uy * c.len;
        const age = Math.min(1, (now - c.born) / 400);
        // queue principale
        const grad = g.createLinearGradient(c.x, c.y, tx, ty);
        if (dk) { grad.addColorStop(0, 'rgba(255,248,225,.95)'); grad.addColorStop(.25, 'rgba(255,226,150,.45)'); grad.addColorStop(1, 'rgba(160,190,255,0)'); }
        else { grad.addColorStop(0, 'rgba(212,150,30,1)'); grad.addColorStop(.3, 'rgba(232,181,74,.6)'); grad.addColorStop(1, 'rgba(232,181,74,0)'); }
        g.globalAlpha = age; g.strokeStyle = grad; g.lineCap = 'round';
        g.lineWidth = c.w * 2.2; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(tx, ty); g.stroke();
        // fil fin plus long (traînée)
        const grad2 = g.createLinearGradient(c.x, c.y, c.x - ux * c.len * 1.6, c.y - uy * c.len * 1.6);
        grad2.addColorStop(0, dk ? 'rgba(200,220,255,.6)' : 'rgba(31,28,92,.55)'); grad2.addColorStop(1, 'rgba(0,0,0,0)');
        g.strokeStyle = grad2; g.lineWidth = .9;
        g.beginPath(); g.moveTo(c.x - uy * 2, c.y + ux * 2); g.lineTo(c.x - ux * c.len * 1.6 - uy * 2, c.y - uy * c.len * 1.6 + ux * 2); g.stroke();
        // tête lumineuse
        const hr = c.w * 5;
        const hg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, hr);
        hg.addColorStop(0, dk ? 'rgba(255,255,255,1)' : 'rgba(255,250,235,1)');
        hg.addColorStop(.35, dk ? 'rgba(255,236,180,.8)' : 'rgba(232,181,74,.85)');
        hg.addColorStop(1, 'rgba(232,181,74,0)');
        g.fillStyle = hg; g.beginPath(); g.arc(c.x, c.y, hr, 0, 6.283); g.fill();
        if (!dk) { g.globalAlpha = age * .7; g.strokeStyle = '#1f1c5c'; g.lineWidth = 1; g.beginPath(); g.arc(c.x, c.y, c.w * 1.6, 0, 6.283); g.stroke(); }
      }
    }
    g.globalAlpha = 1;
    last = now;
  }

  function loop(now) {
    if (!running) return;
    if (now - last >= 30) draw(now); // ~30 images/s suffisent pour un fond
    requestAnimationFrame(loop);
  }
  function start() { if (reduce || running) return; running = true; last = performance.now(); nextComet = last + 1200; requestAnimationFrame(loop); }
  function stop() { running = false; }

  resize();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  // Redessine immédiatement au changement de thème (utile sans animation).
  new MutationObserver(() => { if (!running) draw(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  start();
  window.ClubLabSky = { count: () => comets.length, list: () => comets.map(c => [Math.round(c.x), Math.round(c.y)]) };
})();
