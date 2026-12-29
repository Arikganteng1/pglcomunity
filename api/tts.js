export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawText = String(body.text || '').trim();
  if (!rawText) return res.status(400).json({ error: 'Teks TTS kosong.' });

  const cleaned = rawText
    .replace(/```[\s\S]*?```/g, ' potongan kode ')
    .replace(/https?:\/\/\S+/g, ' tautan ')
    .replace(/[*#_`~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Pecah per <= 180 karakter agar tidak terpotong endpoint TTS
  const chunks = [];
  let current = '';
  for (const word of cleaned.split(' ')) {
    if (!word) continue;
    if ((current + ' ' + word).trim().length > 180) {
      chunks.push(current.trim());
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  const limitedChunks = chunks.slice(0, 6);

  try {
    const buffers = [];
    for (const part of limitedChunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=id&q=${encodeURIComponent(part)}`;
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0'
        },
        signal: AbortSignal.timeout(10000)
      });
      if (!r.ok) {
        throw new Error(`Google TTS HTTP ${r.status}`);
      }
      const arr = await r.arrayBuffer();
      buffers.push(Buffer.from(arr));
    }

    const audioBuffer = Buffer.concat(buffers);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(audioBuffer.length));
    return res.status(200).send(audioBuffer);
  } catch (err) {
    return res.status(200).json({
      fallback: true,
      silent: true,
      reason: err?.message || 'TTS fallback ke lokal'
    });
  }
}
