/**
 * Collection d'avatars ClubLab : illustrations plates au trait bleu marine,
 * fond beige, veste marine et haut doré (même style que l'avatar « principal »).
 * Le choix est mémorisé dans ce navigateur, par jeton de connexion.
 */
(function () {
  const INK = '#0d1a4f';
  const SKIN = { clair: '#f8d2b4', rose: '#f1bfa0', mat: '#dca37a', brun: '#b9784f', fonce: '#8a5434' };
  const HAIR = { noir: '#151a3d', brun: '#5a3420', chatain: '#8a5a32', roux: '#b5562b', blond: '#d9a441', gris: '#9aa0b4' };

  const line = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

  function hairBack(o) {
    const c = HAIR[o.hair] || HAIR.noir;
    if (o.style === 'long') return `<path d="M36 52C34 30 46 22 60 22S86 30 84 52L88 96C78 102 42 102 32 96Z" fill="${c}" ${line}/>`;
    if (o.style === 'bun') return `<circle cx="60" cy="20" r="10" fill="${c}" ${line}/>`;
    return '';
  }

  function hairFront(o) {
    const c = HAIR[o.hair] || HAIR.noir;
    switch (o.style) {
      case 'quiff': return `<path d="M38 52C35 34 44 20 58 19C66 14 80 16 84 26C88 34 84 46 82 52C80 42 76 36 70 34C62 40 50 38 42 42C40 46 39 49 38 52Z" fill="${c}" ${line}/>`;
      case 'short': return `<path d="M38 50C37 32 47 24 61 24C75 24 85 32 82 50C79 42 73 37 65 37C57 41 47 40 40 45Z" fill="${c}" ${line}/>`;
      case 'curly': return `<g fill="${c}" ${line}>${[[42, 40], [48, 31], [57, 27], [66, 27], [75, 31], [80, 40], [52, 36], [62, 34], [71, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('')}</g>`;
      case 'long': return `<path d="M39 50C38 33 48 26 61 26C74 26 83 33 81 50C76 40 66 34 58 36C52 38 44 42 39 50Z" fill="${c}" ${line}/>`;
      case 'bun': return `<path d="M38 50C37 33 47 26 60 26C73 26 83 33 82 50C78 41 70 36 60 36C50 36 42 41 38 50Z" fill="${c}" ${line}/>`;
      case 'bald': return `<path d="M42 40C46 32 54 29 60 29C66 29 74 32 78 40" fill="none" stroke="${INK}" stroke-width="1.6" opacity=".35"/>`;
      default: return '';
    }
  }

  function avatarSvg(o) {
    const skin = SKIN[o.skin] || SKIN.clair;
    const jacket = o.jacket || '#0f1b52', shirt = o.shirt || '#c9962d', bg = o.bg || '#f1dfb5';
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${bg}"/>`;
    if (o.robot) {
      return s + `<path d="M18 120C20 98 36 90 60 90S100 98 102 120Z" fill="${jacket}" ${line}/><rect x="52" y="76" width="16" height="16" fill="#aab3c8" ${line}/>
        <path d="M60 18V28" ${line}/><circle cx="60" cy="16" r="5" fill="${shirt}" ${line}/>
        <rect x="34" y="28" width="52" height="50" rx="14" fill="#cdd5e6" ${line}/><rect x="28" y="44" width="8" height="16" rx="3" fill="${shirt}" ${line}/><rect x="84" y="44" width="8" height="16" rx="3" fill="${shirt}" ${line}/>
        <rect x="42" y="40" width="36" height="20" rx="8" fill="${INK}"/><circle cx="52" cy="50" r="4" fill="#7ee0ff"/><circle cx="68" cy="50" r="4" fill="#7ee0ff"/>
        <path d="M50 68H70" ${line}/><path d="M54 68v-3M60 68v-3M66 68v-3" stroke="${INK}" stroke-width="2"/></svg>`;
    }
    s += hairBack(o);
    if (o.hijab) {
      const h = o.hijab;
      s += `<path d="M18 120C20 100 34 92 50 90L70 90C86 92 100 100 102 120Z" fill="${jacket}" ${line}/>`;
      s += `<path d="M34 54C34 32 46 20 60 20S86 32 86 54C86 70 82 84 74 94L60 104 46 94C38 84 34 70 34 54Z" fill="${h}" ${line}/>`;
      s += `<path d="M44 96L60 104 76 96 80 120H40Z" fill="${h}" ${line}/>`;
      s += `<ellipse cx="60" cy="56" rx="17" ry="20" fill="${skin}" ${line}/>`;
      s += `<path d="M43 44C50 38 70 38 77 44" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`;
    } else {
      s += `<path d="M16 120C18 98 34 88 60 88S102 98 104 120Z" fill="${jacket}" ${line}/>`;
      s += `<path d="M44 89C50 97 70 97 76 89L78 120H42Z" fill="${shirt}" ${line}/>`;
      s += `<path d="M52 70V90C56 94 64 94 68 90V70Z" fill="${skin}" ${line}/>`;
      s += `<circle cx="38.5" cy="55" r="5" fill="${skin}" ${line}/><circle cx="81.5" cy="55" r="5" fill="${skin}" ${line}/>`;
      s += `<ellipse cx="60" cy="53" rx="21" ry="24" fill="${skin}" ${line}/>`;
    }
    const ey = o.hijab ? 54 : 52;
    s += `<circle cx="52" cy="${ey}" r="2.2" fill="${INK}"/><circle cx="68" cy="${ey}" r="2.2" fill="${INK}"/>`;
    s += `<path d="M60 ${ey + 3}Q58 ${ey + 8} 61.5 ${ey + 8.5}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
    s += `<path d="M53 ${ey + 12}Q60 ${ey + 17} 67 ${ey + 11}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
    if (o.blush) s += `<circle cx="47" cy="${ey + 9}" r="3.5" fill="#f08a7a" opacity=".35"/><circle cx="73" cy="${ey + 9}" r="3.5" fill="#f08a7a" opacity=".35"/>`;
    if (o.beard) {
      const c = HAIR[o.hair] || HAIR.noir;
      s += `<path d="M40 56C40 74 50 80 60 80S80 74 80 56C77 66 72 70 66 69Q60 66 54 69C48 70 43 66 40 56Z" fill="${c}" ${line}/>`;
      s += `<path d="M54 ${ey + 13}Q60 ${ey + 16} 66 ${ey + 13}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`;
    }
    if (!o.hijab) s += hairFront(o);
    if (o.glasses) s += `<g fill="none" stroke="${INK}" stroke-width="2.4"><rect x="43" y="${ey - 6}" width="15" height="12" rx="4.5"/><rect x="62" y="${ey - 6}" width="15" height="12" rx="4.5"/><path d="M58 ${ey - 1}h4M43 ${ey - 1}h-4M77 ${ey - 1}h4"/></g>`;
    return s + '</svg>';
  }

  const PRESETS = [
    { id: 'principal', label: 'Principal', img: 'assets/img/avatars/principal.png' },
    { id: 'ingenieur', label: 'Ingénieur', o: { style: 'short', hair: 'brun', skin: 'mat', glasses: 1 } },
    { id: 'codeuse', label: 'Codeuse', o: { style: 'long', hair: 'noir', skin: 'clair', glasses: 1, blush: 1 } },
    { id: 'hijab-marine', label: 'Hijab marine', o: { hijab: '#24306e', skin: 'mat', shirt: '#c9962d', blush: 1 } },
    { id: 'boucles', label: 'Boucles', o: { style: 'curly', hair: 'noir', skin: 'fonce' } },
    { id: 'chignon', label: 'Chignon', o: { style: 'bun', hair: 'chatain', skin: 'rose', blush: 1, jacket: '#1d5a63' } },
    { id: 'barbu', label: 'Barbu', o: { style: 'quiff', hair: 'noir', skin: 'brun', beard: 1 } },
    { id: 'hijab-or', label: 'Hijab doré', o: { hijab: '#c9962d', skin: 'clair', glasses: 1, shirt: '#f3e3bf', blush: 1 } },
    { id: 'prof', label: 'Prof', o: { style: 'bald', hair: 'gris', skin: 'rose', beard: 1, glasses: 1, jacket: '#3a2f5c' } },
    { id: 'rousse', label: 'Rousse', o: { style: 'long', hair: 'roux', skin: 'clair', blush: 1, jacket: '#5b1f2e' } },
    { id: 'hijab-bordeaux', label: 'Hijab bordeaux', o: { hijab: '#7a2238', skin: 'brun', blush: 1 } },
    { id: 'blond', label: 'Blond', o: { style: 'short', hair: 'blond', skin: 'clair', jacket: '#1d5a63' } },
    { id: 'datascientist', label: 'Data', o: { style: 'curly', hair: 'brun', skin: 'mat', glasses: 1, jacket: '#3a2f5c' } },
    { id: 'robot', label: 'Robot', o: { robot: 1, jacket: '#0f1b52', shirt: '#e8b54a' } }
  ];

  const cache = {};
  function src(id) {
    const p = PRESETS.find(x => x.id === id) || PRESETS[0];
    if (p.img) return p.img;
    if (!cache[p.id]) cache[p.id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(p.o));
    return cache[p.id];
  }

  const keyFor = user => 'clublab.avatar.' + String((user && (user.tokenId || user.libelle)) || 'anon');
  function getChoice(user) {
    let v = null;
    try { v = localStorage.getItem(keyFor(user)); } catch (e) { /* stockage indisponible */ }
    if (v && PRESETS.some(p => p.id === v)) return v;
    if (user && user.role === 'admin') return 'principal';
    const name = String((user && user.libelle) || '');
    let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return PRESETS[1 + (h % (PRESETS.length - 1))].id;
  }
  function setChoice(user, id) {
    try { localStorage.setItem(keyFor(user), id); } catch (e) { /* stockage indisponible */ }
  }

  window.ClubLabAvatars = { list: PRESETS.map(p => ({ id: p.id, label: p.label })), src, getChoice, setChoice };
})();
