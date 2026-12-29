export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const message = String(body.message || '').trim();
  const history = Array.isArray(body.history) ? body.history : [];
  const customSystemPrompt = String(body.systemPrompt || '').trim();
  const allowLongCode = Boolean(body.allowLongCode);

  let imageBase64 = String(body.imageBase64 || '').trim();
  let imageMimeType = String(body.imageMimeType || '').trim();

  const rawImage = imageBase64 || String(body.image || '').trim();
  if (rawImage.startsWith('data:')) {
    const match = rawImage.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      imageMimeType = imageMimeType || match[1];
      imageBase64 = match[2];
    }
  } else if (rawImage) {
    imageBase64 = rawImage;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum dikonfigurasi di Vercel.' });
  }

  if (!message && !imageBase64) {
    return res.status(400).json({ error: 'Pesan atau foto wajib diisi.' });
  }

  const isCodeRequest =
    allowLongCode ||
    /\b(kode|code|script|html|css|js|luau|lua|sql|api|json|fungsi|function|bug|error|endpoint|handler)\b/i.test(
      message
    );

  const basePersona =
    customSystemPrompt ||
    'Kamu adalah ARIK AI dengan mode Toxic: sarkas, tajam, nyablak, dan blak-blakan.';

  const systemInstruction = [
    basePersona,
    'Dilarang keras pakai gaya customer service, motivator, atau frasa alim seperti "ada yang bisa dibantu", "santai bro", "aman bos", "ngopi dulu", atau menenangkan user.',
    imageBase64
      ? 'User mengirim foto: lihat dan roasting langsung detail visual di foto tersebut (wajah, ekspresi, outfit, pose, latar, pencahayaan) tanpa bilang fotonya tidak ada atau tidak terkirim.'
      : '',
    isCodeRequest
      ? 'User meminta kode: berikan kode lengkap dan panjang bila perlu, tapi pengantar/penutup/komentar tetap toxic dan tajam.'
      : 'Obrolan biasa: jawab singkat, padat, 2-4 kalimat, langsung nyambung ke konteks chat.'
  ]
    .filter(Boolean)
    .join(' ');

  const contents = [];

  for (const item of history.slice(-8)) {
    const role = item?.role === 'assistant' || item?.role === 'model' ? 'model' : 'user';
    const text = String(item?.content ?? item?.text ?? '').trim();
    if (!text) continue;
    contents.push({
      role,
      parts: [{ text }]
    });
  }

  const userParts = [];
  if (imageBase64) {
    userParts.push({
      inlineData: {
        mimeType: imageMimeType || 'image/jpeg',
        data: imageBase64
      }
    });
  }
  userParts.push({
    text: message || (imageBase64 ? 'Roasting foto ini sepedas mungkin.' : '')
  });

  contents.push({
    role: 'user',
    parts: userParts
  });

  const rawModel = String(process.env.GEMINI_MODEL || '')
    .replace(/^models\//, '')
    .trim();

  const modelCandidates = Array.from(
    new Set(
      [
        rawModel && rawModel !== 'gemini-2.5-flash' ? rawModel : '',
        'gemini-3.5-flash-lite',
        'gemini-2.5-flash-lite'
      ].filter(Boolean)
    )
  );

  const payload = {
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    },
    contents,
    generationConfig: {
      temperature: isCodeRequest ? 0.75 : 0.95,
      maxOutputTokens: isCodeRequest ? 4096 : 600
    }
  };

  let lastError = 'ARIK AI gagal membalas.';
  let lastStatus = 500;

  try {
    for (const modelName of modelCandidates) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const upstream = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        );

        const data = await upstream.json().catch(() => ({}));
        const reply =
          data?.candidates?.[0]?.content?.parts
            ?.map((part) => (typeof part?.text === 'string' ? part.text : ''))
            .join('')
            .trim() || '';

        if (upstream.ok && reply) {
          return res.status(200).json({ reply, modelUsed: modelName });
        }

        lastStatus = upstream.status || 500;
        lastError = data?.error?.message || lastError;

        const isTransient =
          upstream.status === 429 ||
          upstream.status === 503 ||
          /high demand|overloaded|temporarily|unavailable/i.test(lastError);

        if (!isTransient) {
          return res.status(lastStatus).json({ error: lastError });
        }

        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      }
    }

    return res.status(lastStatus).json({ error: lastError });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Terjadi kesalahan pada server AI.'
    });
  }
}
