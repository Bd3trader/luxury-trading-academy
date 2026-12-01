/* ════════════════════════════════════════════════════════
   3B Digital Academy — دوال الرفع (تحتاج mkt-upload-config.js + tus-js-client)
════════════════════════════════════════════════════════ */
const MKTUpload = {
  SUPA_PREFIX: 'marketing/files',
  MAX_FILE_MB: 50,      // حد Supabase الافتراضي للملف الواحد
  MAX_VIDEO_GB: 5,

  safeName(name) {
    const dot = name.lastIndexOf('.');
    const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    const base = (dot > 0 ? name.slice(0, dot) : name).normalize('NFKD')
      .replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
    return `${Date.now()}-${base}${ext ? '.' + ext : ''}`;
  },
  fmtSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    if (bytes < 1024 ** 3) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 ** 3).toFixed(2) + ' GB';
  },
  async _sha256(msg) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  },

  /* ── فيديو → Bunny Stream ── */
  async video(file, title, onProgress) {
    if (file.size > MKTUpload.MAX_VIDEO_GB * 1024 ** 3) throw new Error(`حجم الفيديو أكبر من ${MKTUpload.MAX_VIDEO_GB} GB`);
    const res = await fetch(`https://video.bunnycdn.com/library/${BUNNY_LIB}/videos`, {
      method: 'POST',
      headers: { AccessKey: BUNNY_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `3B Digital — ${title || file.name}` })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.guid) throw new Error('تعذّر إنشاء الفيديو في Bunny (' + res.status + ')');
    const videoId = data.guid;
    const expire = Math.floor(Date.now() / 1000) + 6 * 3600;
    const sig = await MKTUpload._sha256(BUNNY_LIB + BUNNY_KEY + expire + videoId);
    await new Promise((resolve, reject) => {
      const up = new tus.Upload(file, {
        endpoint: 'https://video.bunnycdn.com/tusupload',
        retryDelays: [0, 3000, 5000, 10000],
        headers: { AuthorizationSignature: sig, AuthorizationExpire: expire, VideoId: videoId, LibraryId: String(BUNNY_LIB) },
        metadata: { filetype: file.type, title: title || file.name },
        chunkSize: 5 * 1024 * 1024,
        onProgress: (u, t) => onProgress && onProgress(Math.round(u / t * 100)),
        onSuccess: resolve,
        onError: err => reject(new Error(err.message || 'فشل رفع الفيديو'))
      });
      up.start();
    });
    return { url: `https://iframe.mediadelivery.net/embed/${BUNNY_LIB}/${videoId}`, bunnyId: videoId };
  },
  async deleteVideo(bunnyId) {
    if (!bunnyId) return;
    const r = await fetch(`https://video.bunnycdn.com/library/${BUNNY_LIB}/videos/${bunnyId}`, { method: 'DELETE', headers: { AccessKey: BUNNY_KEY } });
    if (!r.ok && r.status !== 404) throw new Error('تعذّر حذف الفيديو من Bunny (' + r.status + ')');
  },

  /* ── ملف → Supabase Storage ── */
  file(file, onProgress) {
    if (file.size > MKTUpload.MAX_FILE_MB * 1024 * 1024) return Promise.reject(new Error(`حجم الملف أكبر من ${MKTUpload.MAX_FILE_MB} MB — ارفعه على Google Drive وحط الرابط`));
    const path = `${MKTUpload.SUPA_PREFIX}/${MKTUpload.safeName(file.name)}`;
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${SUPA_URL}/storage/v1/object/${SUPA_BUCKET}/${path}`, true);
      xhr.setRequestHeader('Authorization', 'Bearer ' + SUPA_KEY);
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => xhr.status >= 200 && xhr.status < 300
        ? resolve({ url: `${SUPA_URL}/storage/v1/object/public/${SUPA_BUCKET}/${path}`, path })
        : reject(new Error('تعذّر رفع الملف (' + xhr.status + ')'));
      xhr.onerror = () => reject(new Error('انقطع الاتصال أثناء الرفع'));
      xhr.send(file);
    });
  },
  async deleteFile(path) {
    if (!path || !path.startsWith(MKTUpload.SUPA_PREFIX + '/')) return; // نحذف فقط ملفات الكورس
    const r = await fetch(`${SUPA_URL}/storage/v1/object/${SUPA_BUCKET}/${path}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + SUPA_KEY } });
    if (!r.ok && r.status !== 404) throw new Error('تعذّر حذف الملف من التخزين (' + r.status + ')');
  }
};
