export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');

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

  const fetchJson = async (endpoint) => {
    const response = await fetch(endpoint, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json,text/plain,*/*'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  };

  try {
    // Provider 1: TikWM
    try {
      const data = await fetchJson(
        `https://www.tikwm.com/api/?url=${encodeURIComponent(rawUrl)}&hd=1`
      );
      const videoUrl = data?.data?.hdplay || data?.data?.play || data?.data?.wmplay || '';
      if (videoUrl) {
        return res.status(200).json({
          videoUrl,
          title: data?.data?.title || 'tiktok-no-wm',
          cover: data?.data?.cover || ''
        });
      }
    } catch {
      // Lanjut ke fallback
    }

    // Provider 2: TikLYDown
    try {
      const data = await fetchJson(
        `https://api.tiklydown.eu.org/api/download?url=${encodeURIComponent(rawUrl)}`
      );
      const videoUrl =
        data?.result?.video?.noWatermark ||
        data?.result?.video?.watermark ||
        data?.data?.play ||
        '';
      if (videoUrl) {
        return res.status(200).json({
          videoUrl,
          title: data?.result?.title || 'tiktok-no-wm',
          cover: data?.result?.cover || ''
        });
      }
    } catch {
      // Lanjut ke response error
    }

    return res.status(502).json({
      error: 'Semua resolver TikTok sedang gagal atau video tidak mendukung mode MP4.'
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.name === 'TimeoutError'
        ? 'Request ke server TikTok timeout.'
        : (err?.message || 'Terjadi kesalahan server.')
    });
  }
}
