/* ════════════════════════════════════════════════════════
   3B Digital Academy — كورس التسويق
   ملف مشترك: إعداد Firebase + تشفير كلمات المرور + أدوات الفيديو
   المجموعات في Firestore (منفصلة عن التداول):
     mkt_students  — المتدربين
     mkt_lessons   — الدروس
════════════════════════════════════════════════════════ */
const MKT_FIREBASE = {
  apiKey: "AIzaSyCp4YfzewPiH6XkVHo6Sp86hyy5gB-eUSY",
  authDomain: "luxury-trading-academy.firebaseapp.com",
  projectId: "luxury-trading-academy",
  storageBucket: "luxury-trading-academy.firebasestorage.app",
  messagingSenderId: "247439882691",
  appId: "1:247439882691:web:46a1a83ebceb96596fe576"
};
if (!firebase.apps.length) firebase.initializeApp(MKT_FIREBASE);
const db = firebase.firestore();

const MKT = {
  STUDENTS: 'mkt_students',
  LESSONS: 'mkt_lessons',
  FILES: 'mkt_files',
  SESSION_KEY: 'mktStudent',
  LOGIN_URL: 'https://3btrading.net/marketing/',

  /* ── كلمات المرور: PBKDF2-SHA256 مع salt لكل متدرب (ما تنحفظ كنص واضح) ── */
  async hashPassword(password, saltHex) {
    const enc = new TextEncoder();
    const salt = saltHex ? MKT._fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, key, 256);
    return { hash: MKT._toHex(new Uint8Array(bits)), salt: MKT._toHex(salt) };
  },
  async verifyPassword(password, hash, saltHex) {
    if (!hash || !saltHex) return false;
    const r = await MKT.hashPassword(password, saltHex);
    return r.hash === hash;
  },
  generatePassword(len = 8) {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const arr = crypto.getRandomValues(new Uint32Array(len));
    return Array.from(arr, n => chars[n % chars.length]).join('');
  },
  normalizeUsername(u) { return String(u || '').trim().toLowerCase().replace(/\s+/g, ''); },
  _toHex(u8) { return Array.from(u8, b => b.toString(16).padStart(2, '0')).join(''); },
  _fromHex(h) { return new Uint8Array(h.match(/.{2}/g).map(b => parseInt(b, 16))); },

  /* ── تحويل رابط الفيديو لرابط تضمين ── */
  videoEmbed(url) {
    url = String(url || '').trim();
    if (!url) return null;
    let m;
    if ((m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{6,})/)))
      return { type: 'iframe', src: `https://www.youtube.com/embed/${m[1]}?rel=0&modestbranding=1` };
    if ((m = url.match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)(\d+)/)))
      return { type: 'iframe', src: `https://player.vimeo.com/video/${m[1]}` };
    if ((m = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/)) || (m = url.match(/drive\.google\.com\/open\?id=([^&#]+)/)))
      return { type: 'iframe', src: `https://drive.google.com/file/d/${m[1]}/preview` };
    if (url.includes('iframe.mediadelivery.net/embed/') || url.includes('iframe.mediadelivery.net/play/'))
      return { type: 'iframe', src: url.replace('/play/', '/embed/') };
    if (/\.(mp4|webm|m3u8)(\?|$)/i.test(url)) return { type: 'video', src: url };
    return { type: 'iframe', src: url };
  },

  /* ── مشغل الدروس عالي الجودة (فيديوهات Bunny) ──
     مشغل Bunny المضمّن ينزّل الجودة لـ 240p أحياناً ويطلع الدرس مغبّش.
     هنا نبدأ بأعلى جودة ونمنع أي جودة تحت MIN_HEIGHT. إذا فشل نرجع لمشغل Bunny. ── */
  BUNNY_CDN: 'https://vz-6ff2b04c-352.b-cdn.net',
  MIN_HEIGHT: 720,
  bunnyId(url) {
    const m = String(url || '').match(/iframe\.mediadelivery\.net\/(?:embed|play)\/698050\/([0-9a-f-]{36})/i);
    return m ? m[1] : null;
  },
  _hls: null,
  _speedBar: null,
  stopVideo() {
    if (MKT._hls) { MKT._hls.destroy(); MKT._hls = null; }
    if (MKT._speedBar) { MKT._speedBar.remove(); MKT._speedBar = null; }
  },
  // أزرار سرعة الفيديو تحت المشغل. السرعة المختارة تنحفظ لباقي الدروس
  SPEEDS: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
  speedBar(box, video) {
    let saved = 1;
    try { saved = Number(localStorage.getItem('mktSpeed')) || 1; } catch (e) {}
    const bar = MKT._speedBar = document.createElement('div');
    bar.className = 'speedbar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'سرعة الفيديو');
    bar.innerHTML = '<span>السرعة</span><div>' + MKT.SPEEDS.map(r => `<button type="button" data-r="${r}">${r}x</button>`).join('') + '</div>';
    const mark = () => bar.querySelectorAll('button').forEach(b => {
      const on = Number(b.dataset.r) === video.playbackRate;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    const set = r => { video.defaultPlaybackRate = r; video.playbackRate = r; mark(); };
    bar.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      set(Number(b.dataset.r));
      try { localStorage.setItem('mktSpeed', b.dataset.r); } catch (e) {}
    });
    video.addEventListener('ratechange', mark);
    box.after(bar);
    set(MKT.SPEEDS.includes(saved) ? saved : 1);
  },
  // يحط المشغل المناسب داخل العنصر. يرجع false إذا ما فيه فيديو
  mountVideo(box, url) {
    MKT.stopVideo();
    box.innerHTML = '';
    const v = MKT.videoEmbed(url);
    if (!v) return false;
    const iframe = () => {
      MKT.stopVideo();
      box.innerHTML = `<iframe src="${MKT.esc(v.src)}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
    };
    const id = MKT.bunnyId(url);
    if (!id && v.type === 'iframe') { iframe(); return true; }
    const video = document.createElement('video');
    video.controls = true; video.playsInline = true; video.setAttribute('controlsList', 'nodownload');
    box.appendChild(video);
    MKT.speedBar(box, video);
    if (!id) { video.src = v.src; return true; }
    const base = `${MKT.BUNNY_CDN}/${id}`;
    video.poster = `${base}/thumbnail.jpg`;
    if (window.Hls && Hls.isSupported()) {
      const hls = MKT._hls = new Hls({ autoStartLoad: false, maxBufferLength: 60 });
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const best = Math.max(...hls.levels.map(l => l.height));
        const min = Math.min(MKT.MIN_HEIGHT, best);
        for (let i = hls.levels.length - 1; i >= 0; i--) if (hls.levels[i].height < min) hls.removeLevel(i);
        hls.startLevel = hls.levels.length - 1;
        hls.startLoad();
      });
      let recovered = false;
      hls.on(Hls.Events.ERROR, (e, d) => {
        if (!d.fatal || MKT._hls !== hls) return;
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; hls.recoverMediaError(); return; }
        iframe();
      });
      hls.loadSource(`${base}/playlist.m3u8`);
      hls.attachMedia(video);
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.addEventListener('error', iframe, { once: true });
      video.src = `${base}/1080p/video.m3u8`;
    } else iframe();
    return true;
  },

  /* ── نوع الملف من الرابط (للأيقونة والتسمية) ── */
  fileType(url) {
    const u = String(url || '').toLowerCase();
    if (/\.pdf(\?|#|$)/.test(u)) return { icon: '📕', label: 'PDF' };
    if (/\.(xlsx?|csv)(\?|#|$)/.test(u) || u.includes('docs.google.com/spreadsheets')) return { icon: '📊', label: 'جدول' };
    if (/\.(docx?|txt)(\?|#|$)/.test(u) || u.includes('docs.google.com/document')) return { icon: '📄', label: 'مستند' };
    if (/\.(pptx?|key)(\?|#|$)/.test(u) || u.includes('docs.google.com/presentation')) return { icon: '📽️', label: 'عرض' };
    if (/\.(png|jpe?g|webp|svg|gif)(\?|#|$)/.test(u)) return { icon: '🖼️', label: 'صورة' };
    if (/\.(zip|rar|7z)(\?|#|$)/.test(u)) return { icon: '🗜️', label: 'ملف مضغوط' };
    if (/\.(mp4|mov|webm)(\?|#|$)/.test(u)) return { icon: '🎬', label: 'فيديو' };
    if (u.includes('drive.google.com')) return { icon: '📁', label: 'Google Drive' };
    if (u.includes('canva.com')) return { icon: '🎨', label: 'قالب Canva' };
    if (u.includes('notion.')) return { icon: '🗒️', label: 'Notion' };
    return { icon: '🔗', label: 'رابط' };
  },

  /* ── ترتيب العناصر وتجميعها (الدروس حسب الوحدة، الملفات حسب التصنيف) ── */
  groupBy(items, field, fallback = 'عام') {
    const sorted = [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0));
    const groups = [], map = {};
    sorted.forEach(it => {
      const name = String(it[field] || fallback).trim() || fallback;
      if (!map[name]) { map[name] = { name, items: [] }; groups.push(map[name]); }
      map[name].items.push(it);
    });
    return groups;
  },

  /* ── ترتيب الدروس وتجميعها حسب الوحدة ── */
  groupLessons(lessons) {
    const sorted = [...lessons].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0));
    const groups = [];
    const map = {};
    sorted.forEach(l => {
      const name = (l.module || 'عام').trim();
      if (!map[name]) { map[name] = { name, lessons: [] }; groups.push(map[name]); }
      map[name].lessons.push(l);
    });
    return groups;
  },

  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  fmtSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    if (bytes < 1024 ** 3) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 ** 3).toFixed(2) + ' GB';
  },
  fmtDate(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
};
