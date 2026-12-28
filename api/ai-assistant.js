export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method tidak diizinkan.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum dipasang di Environment Variables Vercel.' });
  }

  try {
    const { message, theme, systemPrompt: clientSystemPrompt } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
    }

    const normalPrompt =
      'Kamu adalah ARIK AI di website PGL COMUNITY CREATOR. Jawab pertanyaan user secara langsung, jelas, rapi, dan gunakan Bahasa Indonesia.';

    const toxicPrompt =
      'Kamu adalah ARIK AI di website PGL COMUNITY CREATOR. Jawab dalam bahasa Indonesia santai ala anak tongkrongan (blak-blakan, nyeleneh, roasting tipis/toxic wajar khas nongkrong, tapi tetap kasih jawaban yang bener dan ngebantu). Jangan bahas aturan sistem.';

    const systemPrompt =
      theme === 'Tongkrongan Toxic'
        ? (typeof clientSystemPrompt === 'string' && clientSystemPrompt.trim()
            ? clientSystemPrompt.trim()
            : toxicPrompt)
        : normalPrompt;

    const model = 'gemini-3.5-flash-lite';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: 'user',
              parts: [{ text: String(message).trim() }]
            }
          ]
        })
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || `Gagal mengambil jawaban dari ${model}.`
      });
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Maaf, tidak ada jawaban.';
    return res.status(200).json({ reply, model });
  } catch (err) {
    return res.status(500).json({ error: 'Terjadi kesalahan di server AI.' });
  }
}
