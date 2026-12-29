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

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawText = String(body.text || '').trim();
  if (!rawText) {
    return res.status(400).json({ error: 'Teks TTS tidak boleh kosong.' });
  }

  const text = rawText
    .replace(/```[\s\S]*?```/g, ' potongan kode ')
    .replace(/https?:\/\/\S+/g, ' tautan ')
    .replace(/[*#_`~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
  const modelId = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';

  if (!apiKey) {
    return res.status(200).json({ fallback: true, reason: 'ELEVENLABS_API_KEY belum diatur' });
  }

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg'
        },
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
            style: 0.25,
            use_speaker_boost: true
          }
        }),
        signal: AbortSignal.timeout(18000)
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return res.status(200).json({
        fallback: true,
        reason: `ElevenLabs HTTP ${response.status}: ${errText.slice(0, 120)}`
      });
    }

    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(audioBuffer.length));
    return res.status(200).send(audioBuffer);
  } catch (err) {
    return res.status(200).json({
      fallback: true,
      reason: err?.message || 'TTS request timeout'
    });
  }
}
