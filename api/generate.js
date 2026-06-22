// api/generate.js
// Vercel serverless function — proxies to Higgsfield API
// Handles both starting a generation (POST) and polling a job (GET ?id=xxx).
// Key lives in Vercel environment variables, never in the browser.

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const key = process.env.HIGGSFIELD_API_KEY;
  if (!key) {
    return res.status(500).json({ error: 'Higgsfield API key not configured in Vercel environment variables.' });
  }

  // ── GET /api/generate?id=xxx  →  poll an existing job ──────────────────
  if (req.method === 'GET') {
    const { id } = req.query;
    if (!id) return res.status(400).json({ error: 'Job id is required as query param: ?id=xxx' });

    try {
      const response = await fetch(`https://api.higgsfield.ai/v1/generation/${id}`, {
        headers: { 'Authorization': `Bearer ${key}` }
      });
      const data = await response.json();
      return res.status(200).json(data);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // ── POST /api/generate  →  start a new generation ─────────────────────
  if (req.method === 'POST') {
    const { prompt, model = 'nano_banana_2' } = req.body || {};
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: 'prompt is required' });
    }

    const isVideo = model.includes('seedance') || model.includes('kling');
    const endpoint = isVideo
      ? 'https://api.higgsfield.ai/v1/generation/video'
      : 'https://api.higgsfield.ai/v1/generation/image';

    const body = isVideo
      ? { model, prompt: prompt.trim(), aspect_ratio: '16:9', duration: 5, count: 1 }
      : { model, prompt: prompt.trim(), aspect_ratio: '16:9', count: 1 };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const err = await response.json();
        return res.status(response.status).json({ error: err.message || err.error || 'Higgsfield API error' });
      }

      const data = await response.json();
      return res.status(200).json(data);

    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
