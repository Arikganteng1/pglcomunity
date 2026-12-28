export default async function handler(req, res) {
  // Mengizinkan akses dari frontend
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ error: 'Link Pinterest wajib diisi.' });
  }

  try {
    // Ambil HTML halaman Pinterest
    const response = await fetch(url, {
      headers
      
