export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { targetUrl, sourceUrl, hairMode = 'keep', quality = 'hd', swapMode = 'natural' } = req.body || {};
  if (!targetUrl || !sourceUrl) {
    return res.status(400).json({ error: 'targetUrl dan sourceUrl wajib diisi.' });
  }

  const apiUrl = process.env.FACE_SWAP_API_URL;
  const apiKey = process.env.FACE_SWAP_API_KEY;

  if (!apiUrl || !apiKey) {
    return res.status(501).json({
      error: 'Endpoint FACE_SWAP_API_URL / FACE_SWAP_API_KEY belum dikonfigurasi di Vercel.'
    });
  }

  try {
    const upstream = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        target_image_url: targetUrl,
        source_face_url: sourceUrl,
        hair_mode: hairMode,
        quality,
        swap_mode: swapMode
      })
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error || data?.detail || `Upstream Face Swap gagal (HTTP ${upstream.status})`
      });
    }

    const resultUrl = data?.resultUrl || data?.output_url || data?.image_url || '';
    if (!resultUrl) {
      return res.status(502).json({ error: 'Respons API tidak mengembalikan URL hasil.' });
    }

    return res.status(200).json({ resultUrl });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal memproses Face Swap.' });
  }
}
