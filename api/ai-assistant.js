export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const message = String(body.message || '').trim();
  const theme = String(body.theme || 'Normal').trim();
  const customSystemPrompt = String(body.systemPrompt || '').trim();

  if (!message) {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
  }

  const defaultTongkronganPrompt =
    'Jawab singkat dan secukupnya (maksimal 2–4 kalimat atau 1 opsi pendek), bahasa Indonesia santai ala anak tongkrongan (nyeleneh/roasting tipis wajar), langsung ke inti, jangan bikin banyak kategori atau esai.';

  const defaultNormalPrompt =
    'Jawab jelas, ringkas, dan membantu dalam bahasa Indonesia.';

  const systemInstruction =
    customSystemPrompt ||
    (theme.toLowerCase().includes('tongkrongan')
      ? defaultTongkronganPrompt
      : defaultNormalPrompt);

  // Urutan model: utamakan seri terbaru, buang 2.5-flash-lite & 2.0-flash yang sudah ditolak/pensiun
  const models = [
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash'
  ];

  const isTongkrongan = theme.toLowerCase().includes('tongkrongan');
  const payload = {
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ],
    generationConfig: {
      maxOutputTokens: isTongkrongan ? 220 : 512,
      temperature: isTongkrongan ? 0.85 : 0.65
    }
  };

  let lastError = 'Server AI sedang sibuk, coba kirim ulang sebentar lagi.';

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(15000)
          }
        );

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          const reply =
            data?.candidates?.[0]?.content?.parts
              ?.map(part => part?.text || '')
              .join('')
              .trim() || '';

          if (reply) {
            return res.status(200).json({ reply, model });
          }
        }

        const errMsg = data?.error?.message || `HTTP ${response.status}`;
        lastError = errMsg;

        if (response.status === 503 || response.status === 429) {
          await new Promise(resolve => setTimeout(resolve, 650 * (attempt + 1)));
          continue;
        }
        break;
      } catch (err) {
        lastError = err?.message || lastError;
      }
    }
  }

  return res.status(503).json({
    error: `AI lagi rame banget (${lastError}). Coba pencet Kirim sekali lagi ya.`
  });
}
