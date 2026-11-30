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
  fmtDate(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
};
