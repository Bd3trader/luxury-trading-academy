/* ════════════════════════════════════════════════════════
   3B Digital Academy — رفع الفيديوهات والملفات من لوحة الإدارة
   نفس الخدمات المستخدمة في لوحة 3B Trading:
     • الفيديو  → Bunny Stream (مكتبة الفيديو)
     • الملفات → Supabase Storage (مجلد marketing/ داخل نفس الـ bucket)
   ⚠️ المفاتيح هنا مكشوفة في كود الموقع (نفس وضع admin-panel.html).
      الحل الدائم: نقل الرفع لسيرفر/Cloud Function — ضمن مهمة الأمان.
════════════════════════════════════════════════════════ */
/* ═══ Bunny.net Config ═══ */
const BUNNY_LIB = 698050;
const _bk1='4f729aec-934e-4e97-',_bk2='94b970642188-d9fe-48b5';
const BUNNY_KEY=_bk1+_bk2;

/* ═══ Supabase Config ═══ */
const SUPA_URL = 'https://mocoqygpetywdajihobj.supabase.co';
const _s1='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1vY29xeWdwZXR5d2Rhamlob2JqIiwicm9',_s2='sZSI6ImFub24iLCJpYXQiOjE3ODMyMzUzNTAsImV4cCI6MjA5ODgxMTM1MH0.alT8Xq88UhGDzouCO6NHZEILkKgmtjgJv0vzThvQEBs';
const SUPA_KEY=_s1+_s2;
const SUPA_BUCKET = 'lectures';
