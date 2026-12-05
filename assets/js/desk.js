/**
 * La table de l'établi : autocollants de matériel d'ingénieur posés autour du tapis.
 * Purement décoratif (aria-hidden). Chaque autocollant flotte, réagit à la souris
 * (parallaxe) et fait un petit « boing » au clic.
 */
(function () {
  const ns = 'xmlns="http://www.w3.org/2000/svg"';

  // ---------- Générateurs ----------
  function gearPath(cx, cy, r, teeth, depth) {
    const pts = [];
    const step = Math.PI * 2 / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      [[a - step * 0.30, r - depth], [a - step * 0.16, r], [a + step * 0.16, r], [a + step * 0.30, r - depth]].forEach(([t, rr]) => {
        pts.push((cx + rr * Math.cos(t)).toFixed(1) + ',' + (cy + rr * Math.sin(t)).toFixed(1));
      });
    }
    return 'M' + pts.join('L') + 'Z';
  }

  function rulerSvg() {
    let ticks = '', nums = '';
    for (let i = 0; i <= 300; i += 2) {
      const x = 14 + i * 1.24;
      const h = i % 10 === 0 ? 16 : i % 5 === 0 ? 11 : 7;
      ticks += `<path d="M${x.toFixed(1)} 4v${h}" stroke="#3a2a10" stroke-width="${i % 10 === 0 ? 1.4 : 0.9}"/>`;
      if (i % 10 === 0) nums += `<text x="${x.toFixed(1)}" y="31" text-anchor="middle">${i / 10}</text>`;
    }
    return `<svg ${ns} viewBox="0 0 400 54"><rect x="1" y="1" width="398" height="52" rx="5" fill="#f4c542"/><rect x="1" y="40" width="398" height="13" rx="4" fill="#e2ad2a"/>${ticks}<g font-family="Barlow Condensed,Arial Narrow,sans-serif" font-size="9" font-weight="600" fill="#3a2a10">${nums}</g><text x="386" y="49" text-anchor="end" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-size="9" font-weight="700" fill="#7a5a14" letter-spacing="1">CLUBLAB · EPT · 30 CM</text></svg>`;
  }

  const SVG = {
    ruler: rulerSvg(),
    square: `<svg ${ns} viewBox="0 0 160 160"><path fill-rule="evenodd" d="M8 152H152L8 8Z M34 130H98L34 66Z" fill="#7cc0ff" fill-opacity=".6" stroke="#2f78c4" stroke-width="2.5" stroke-linejoin="round"/>${Array.from({ length: 13 }, (_, i) => `<path d="M${14 + i * 11} 152v-${i % 5 === 0 ? 9 : 5}" stroke="#2f78c4" stroke-width="1.2"/>`).join('')}<text x="60" y="146" font-family="Barlow Condensed,sans-serif" font-size="8" font-weight="700" fill="#2f78c4">45° · 90°</text></svg>`,
    compass: `<svg ${ns} viewBox="0 0 80 170"><rect x="35" y="2" width="10" height="14" rx="3" fill="#596079"/><circle cx="40" cy="22" r="11" fill="#9aa1b5" stroke="#596079" stroke-width="3"/><path d="M36 30 15 150M44 30 64 140" stroke="#c3c9d8" stroke-width="7" stroke-linecap="round"/><path d="M36 30 15 150M44 30 64 140" stroke="#8b92a6" stroke-width="2" stroke-linecap="round"/><path d="M15 150 13 166" stroke="#3b3f52" stroke-width="2.5" stroke-linecap="round"/><path d="M60 136l9 4-2 14z" fill="#f4c542"/><path d="M66 150l1 7 2-6z" fill="#333"/><circle cx="40" cy="22" r="3.5" fill="#596079"/></svg>`,
    gears: `<svg ${ns} viewBox="0 0 120 110"><g class="spin"><path d="${gearPath(44, 44, 38, 12, 8)}" fill="#e8b54a" stroke="#b8841f" stroke-width="2.5"/><circle cx="44" cy="44" r="12" fill="#fff8e6" stroke="#b8841f" stroke-width="2.5"/></g><g class="spin rev"><path d="${gearPath(92, 82, 24, 8, 7)}" fill="#8483d4" stroke="#4a49a8" stroke-width="2.5"/><circle cx="92" cy="82" r="7" fill="#eef" stroke="#4a49a8" stroke-width="2.5"/></g></svg>`,
    pencil: `<svg ${ns} viewBox="0 0 230 34"><path d="M30 4H192V30H30Z" fill="#f6c343"/><path d="M30 13H192M30 21H192" stroke="#d9a21f" stroke-width="2"/><path d="M30 4 4 17 30 30Z" fill="#ecc89a"/><path d="M4 17 12 13V21Z" fill="#2c2c34"/><rect x="192" y="3" width="16" height="28" fill="#c9ced8"/><path d="M196 3v28M201 3v28M206 3v28" stroke="#9aa1b5" stroke-width="1.5"/><rect x="208" y="3" width="20" height="28" rx="6" fill="#f08aa0"/><text x="60" y="21" font-family="Barlow Condensed,sans-serif" font-size="10" font-weight="700" fill="#7a5410" letter-spacing="1.5">HB · EPT 2026</text></svg>`,
    calc: `<svg ${ns} viewBox="0 0 84 116"><rect x="2" y="2" width="80" height="112" rx="11" fill="#2d2f45"/><rect x="10" y="10" width="64" height="24" rx="4" fill="#b9d6a8"/><text x="70" y="28" text-anchor="end" font-family="ui-monospace,Consolas,monospace" font-size="13" font-weight="700" fill="#28401c">3.1416</text>${[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => `<rect x="${10 + c * 17}" y="${42 + r * 17}" width="13" height="12" rx="3" fill="${r === 3 && c === 3 ? '#e8b54a' : c === 3 ? '#8483d4' : '#e9e6f6'}"/>`).join('')).join('')}</svg>`,
    board: `<svg ${ns} viewBox="0 0 140 96"><rect x="2" y="2" width="136" height="92" rx="7" fill="#178a87"/><rect x="2" y="2" width="136" height="92" rx="7" fill="none" stroke="#0e5f5d" stroke-width="2"/><rect x="0" y="34" width="20" height="22" rx="2" fill="#c9ced8"/><rect x="58" y="38" width="44" height="20" rx="2" fill="#1d1d26"/>${Array.from({ length: 8 }, (_, i) => `<path d="M${62 + i * 5} 38v-5M${62 + i * 5} 58v5" stroke="#c9ced8" stroke-width="2"/>`).join('')}${Array.from({ length: 14 }, (_, i) => `<rect x="${34 + i * 7}" y="8" width="5" height="7" fill="#1d1d26"/><rect x="${34 + i * 7}" y="81" width="5" height="7" fill="#1d1d26"/>`).join('')}<circle cx="120" cy="24" r="4" class="blink" fill="#ffd54a"/><circle cx="120" cy="40" r="4" fill="#5ee08a"/><text x="62" y="74" font-family="Barlow Condensed,sans-serif" font-size="11" font-weight="700" fill="#e8fffd" letter-spacing="1">EPT-DUINO</text><circle cx="12" cy="12" r="4" fill="#0e5f5d"/><circle cx="128" cy="84" r="4" fill="#0e5f5d"/></svg>`,
    led: `<svg ${ns} viewBox="0 0 110 70"><path d="M4 50H30M64 50H84" stroke="#a7adbd" stroke-width="3"/><rect x="30" y="42" width="34" height="16" rx="7" fill="#e9d3a6"/><path d="M38 42v16M45 42v16M52 42v16" stroke-width="4" stroke="#8a4b20"/><path d="M38 42v16" stroke="#c0392b" stroke-width="4"/><path d="M57 42v16" stroke="#d4af37" stroke-width="3"/><path d="M90 66V44M100 66V44" stroke="#a7adbd" stroke-width="3"/><circle class="glow" cx="95" cy="28" r="18" fill="#ff5a4e" opacity=".35"/><path d="M84 46V26a11 11 0 0 1 22 0v20Z" fill="#ff5a4e"/><path d="M89 26a6 6 0 0 1 6-6" stroke="#fff" stroke-opacity=".7" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
    mug: `<svg ${ns} viewBox="0 0 120 110"><path d="M88 40c22 0 22 30 0 30" fill="none" stroke="#f3ecdf" stroke-width="11"/><circle cx="54" cy="55" r="46" fill="#f3ecdf"/><circle cx="54" cy="55" r="46" fill="none" stroke="#2a2775" stroke-width="5"/><circle cx="54" cy="55" r="36" fill="#6b3f22"/><g class="spin slow"><path d="M30 50a26 26 0 0 1 30-20" stroke="#a0673d" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="66" cy="66" r="5" fill="#c58b5a" opacity=".8"/></g><text x="54" y="104" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-size="9" font-weight="700" fill="#2a2775">EPT</text></svg>`,
    code: `<svg ${ns} viewBox="0 0 100 100"><path d="M50 4 90 27V73L50 96 10 73V27Z" fill="#1f1c5c"/><path d="M50 10 85 30V70L50 90 15 70V30Z" fill="none" stroke="#e8b54a" stroke-width="2"/><text x="50" y="58" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" font-size="26" font-weight="700" fill="#e8b54a">&lt;/&gt;</text></svg>`,
    badge: `<svg ${ns} viewBox="0 0 110 110"><circle cx="55" cy="55" r="52" fill="#e8b54a"/><circle cx="55" cy="55" r="44" fill="none" stroke="#1f1c5c" stroke-width="2" stroke-dasharray="4 4"/><g class="spin slow"><path d="${gearPath(55, 50, 20, 10, 5)}" fill="#1f1c5c"/><circle cx="55" cy="50" r="7" fill="#e8b54a"/></g><text x="55" y="88" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-size="12" font-weight="700" fill="#1f1c5c" letter-spacing="1.5">MADE AT EPT</text></svg>`
  };

  // Position (en % de la table), largeur, rotation, profondeur de parallaxe ; sm = visible sur mobile
  const LAYOUT = [
    { k: 'note', l: '-4px', t: '-18px', w: 124, r: -5, d: 6 },
    { k: 'square', r0: '-6px', t: '0%', w: 118, r: 12, d: 10 },
    { k: 'compass', l: '-2px', t: '36%', w: 58, r: -14, d: 8 },
    { k: 'calc', l: '1%', b: '9%', w: 62, r: 7, d: 7 },
    { k: 'ruler', l: '14%', b: '-2px', w: 420, r: -1.5, d: 4, sm: 1 },
    { k: 'pencil', r0: '19%', b: '1%', w: 190, r: 8, d: 9 },
    { k: 'gears', r0: '-4px', b: '22%', w: 96, r: 0, d: 12 },
    { k: 'board', r0: '-10px', t: '33%', w: 104, r: -8, d: 8 },
    { k: 'led', l: '42%', t: '-6px', w: 74, r: 4, d: 5, sm: 1 },
    { k: 'mug', r0: '2%', b: '-14px', w: 86, r: 0, d: 6 },
    { k: 'code', l: '-6px', t: '62%', w: 54, r: -10, d: 11 },
    { k: 'badge', r0: '9%', t: '-8px', w: 64, r: 10, d: 7 }
  ];

  function stickerHtml(s, i) {
    const pos = [s.l ? `left:${s.l}` : '', s.r0 ? `right:${s.r0}` : '', s.t ? `top:${s.t}` : '', s.b ? `bottom:${s.b}` : ''].filter(Boolean).join(';');
    const inner = s.k === 'note'
      ? `<div class="postit"><span class="tape"></span><b id="deskNoteTitle">Bienvenue !</b><span id="deskNoteText">Posez vos clubs sur l'établi.</span></div>`
      : SVG[s.k];
    return `<div class="sticker s-${s.k}"${s.sm ? ' data-sm' : ''} style="${pos};--w:${s.w}px;--rot:${s.r}deg;--d:${s.d};--i:${i}"><div class="sticker-in">${inner}</div></div>`;
  }

  function mount(table) {
    if (!table || table.querySelector('.desk')) return;
    const desk = document.createElement('div');
    desk.className = 'desk';
    desk.setAttribute('aria-hidden', 'true');
    desk.innerHTML = LAYOUT.map(stickerHtml).join('');
    table.prepend(desk);

    // Parallaxe douce
    let raf = 0;
    const bench = table.closest('.bench') || table;
    bench.addEventListener('pointermove', e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = bench.getBoundingClientRect();
        desk.style.setProperty('--mx', (((e.clientX - r.left) / r.width) - 0.5).toFixed(3));
        desk.style.setProperty('--my', (((e.clientY - r.top) / r.height) - 0.5).toFixed(3));
      });
    });
    bench.addEventListener('pointerleave', () => { desk.style.setProperty('--mx', 0); desk.style.setProperty('--my', 0); });

    // « Boing » au clic
    desk.addEventListener('click', e => {
      const s = e.target.closest('.sticker-in');
      if (!s) return;
      s.classList.remove('boing');
      void s.offsetWidth;
      s.classList.add('boing');
    });
    desk.addEventListener('animationend', e => { if (e.animationName === 'boing') e.target.classList.remove('boing'); });
  }

  function setNote(title, text) {
    const t = document.getElementById('deskNoteTitle'), x = document.getElementById('deskNoteText');
    if (t) t.textContent = title;
    if (x) x.textContent = text;
  }

  window.ClubLabDesk = { mount, setNote };
})();
