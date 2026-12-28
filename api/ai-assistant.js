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

    const systemPrompt = `Kamu adalah Asisten AI resmi di website PGL COMUNITY CREATOR khusus kreator template CapCut target non-domestik (internasional).
Tugasmu menjawab dengan singkat, rapi, dan langsung siap pakai dalam Bahasa Indonesia (judul/hashtag/keyword dalam Bahasa Inggris).
Saat user bertanya tentang tema (seperti Vlog, Travel, Travel Recap, JJ/Velocity, AI/Cinematic, Aesthetic, Nature), selalu berikan:
1. Rekomendasi Sound (judul/vibe/genre + perkiraan bagian durasi 30 detik atau 45-60 detik yang enak dipakai).
2. Judul Template (Bahasa Inggris, pendek & catchy).
3. Hashtag Non-Domestik (12-15 hashtag relevan).
4. Ide keyword B-roll Pinterest (jika relevan).`;

    const payload = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Tema dipilih: ${theme || 'Umum'}\nPertanyaan: ${message}` }]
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
