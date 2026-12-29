export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');

  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    return res.status(400).json({ error: 'Masukkan link Instagram terlebih dahulu.' });
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Format link Instagram tidak valid.' });
  }

  const host = parsed.hostname.toLowerCase();
  const isInstagram =
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am';

  if (!isInstagram) {
    return res.status(400).json({ error: 'Link harus berasal dari Instagram.' });
  }

  const providers = [
    async () => {
      const r = await fetch(
        `https://api.ryzendesu.vip/api/downloader/igdl?url=${encodeURIComponent(rawUrl)}`,
        { signal: AbortSignal.timeout(12000) }
      );
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      const items = Array.isArray(d) ? d : (d?.data || d?.result || []);
      return items
        .map(it => ({
          type: (it?.type || it?.url || '').toString().includes('mp4') || it?.isVideo ? 'video' : 'image',
          url: it?.url || it?.video_url || it?.download_url || ''
        }))
        .filter(it => it.url);
    },
    async () => {
      const r = await fetch(
        `https://api.siputzx.my.id/api/d/igdl?url=${encodeURIComponent(rawUrl)}`,
        { signal: AbortSignal.timeout(12000) }
      );
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      const items = Array.isArray(d?.data) ? d.data : [];
      return items
        .map(it => ({
          type: /\.(mp4|mov|webm)/i.test(it?.url || '') ? 'video' : 'image',
          url: it?.url || ''
        }))
        .filter(it => it.url);
    }
  ];

  for (const runProvider of providers) {
    try {
      const media = await runProvider();
      if (media.length > 0) {
        return res.status(200).json({
          media,
          videoUrl: media.find(m => m.type === 'video')?.url || '',
          imageUrl: media.find(m => m.type === 'image')?.url || ''
        });
      }
    } catch {
      // Lanjut ke provider berikutnya
    }
  }

  return res.status(502).json({
    error: 'Gagal mengambil media Instagram. Pastikan postingan publik atau coba lagi.'
  });
}
