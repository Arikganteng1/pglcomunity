export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const rawUrl = (req.query.url || '').trim();
  if (!rawUrl) {
    return res.status(400).json({ error: 'Link Pinterest wajib diisi.' });
  }

  let targetUrl = rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ error: 'Format link tidak valid.' });
    }
  } catch {
    return res.status(400).json({ error: 'URL Pinterest tidak valid.' });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const response = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8'
      }
    });
    clearTimeout(timer);

    const html = await response.text();

    // Cari kandidat URL MP4 dari Pinterest CDN (termasuk yang ter-escape di JSON)
    const cleanHtml = html.replace(/\\u002F/g, '/').replace(/\\\//g, '/');
    const mp4Matches = cleanHtml.match(/https?:\/\/v1\.pinimg\.com\/videos\/[^"'\s<>]+\.mp4/g) || [];

    // Prioritaskan kualitas tertinggi (720p / 1080p) bila ada
    const uniqueVideos = [...new Set(mp4Matches)];
    const bestVideo =
      uniqueVideos.find(u => /1080|720p|orig/i.test(u)) || uniqueVideos[0];

    if (!bestVideo) {
      return res.status(404).json({
        error: 'Video MP4 tidak ditemukan dari halaman Pinterest (kemungkinan diblokir atau bukan pin video).'
      });
    }

    return res.status(200).json({
      success: true,
      videoUrl: bestVideo
    });
  } catch (err) {
    return res.status(502).json({
      error: err?.name === 'AbortError'
        ? 'Timeout saat mengambil data dari Pinterest.'
        : 'Gagal mengambil video Pinterest di server.'
    });
  }
}
