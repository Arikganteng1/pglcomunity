export default async function handler(req, res) {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    return res.status(400).json({ error: 'Masukkan link TikTok terlebih dahulu.' });
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Format link TikTok tidak valid.' });
  }

  const host = parsed.hostname.toLowerCase();
  const isTikTok =
    host === 'tiktok.com' ||
    host.endsWith('.tiktok.com') ||
    host === 'vm.tiktok.com' ||
    host === 'vt.tiktok.com';

  if (!isTikTok) {
    return res.status(400).json({ error: 'Link harus berasal dari TikTok.' });
  }

  try {
    // Contoh resolver publik TikWM (bisa diganti provider lain jika limit/down)
    const apiRes = await fetch(
      `https://www.tikwm.com/api/?url=${encodeURIComponent(rawUrl)}&hd=1`,
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    const data = await apiRes.json().catch(() => ({}));

    const videoUrl =
      data?.data?.hdplay ||
      data?.data?.play ||
      data?.data?.wmplay ||
      '';

    if (!apiRes.ok || !videoUrl) {
      return res.status(502).json({
        error: data?.msg || 'Gagal mengambil video TikTok tanpa watermark.'
      });
    }

    return res.status(200).json({
      videoUrl,
      title: data?.data?.title || 'tiktok-no-wm',
      cover: data?.data?.cover || ''
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Terjadi kesalahan server.' });
  }
}
