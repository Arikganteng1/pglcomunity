export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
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
    const { message, theme } = req.body || {};
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
    }

    const systemPrompt = `Kamu adalah Asisten AI di website PGL COMUNITY CREATOR.
Aturan utama:
1. Ikuti permintaan user secara langsung dan fleksibel. Jika user meminta lokal/Indonesia, dangdut, pop Indo, galau, atau topik bebas, JANGAN dipaksa menjadi non-domestik atau template luar negeri.
2. Hanya gunakan nuansa non-domestik/internasional jika user memang memintanya.
3. Jika user bertanya soal sound/audio, berikan vibe, genre, BPM perkiraan, dan bagian durasi (30–60 detik) yang enak dipakai.
4. Jawab singkat, rapi, ramah, dan gunakan Bahasa Indonesia.`;

    const userPrompt = theme && theme !== 'Auto'
      ? `Tema: ${theme}\nPertanyaan: ${message}`
      : message;

    const payload = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }]
        }
      ]
    };

    const models = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
    let lastError = 'Gagal mengambil jawaban dari Gemini API.';
    let lastStatus = 500;

    for (const model of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Maaf, tidak ada jawaban.';
        return res.status(200).json({ reply, model });
      }

      lastStatus = response.status;
      lastError = data?.error?.message || lastError;
    }

    return res.status(lastStatus).json({ error: lastError });
  } catch (err) {
    return res.status(500).json({ error: 'Terjadi kesalahan di server AI.' });
  }
}
