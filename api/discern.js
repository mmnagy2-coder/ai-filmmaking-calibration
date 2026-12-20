// api/discern.js
// Vercel serverless function — proxies to Anthropic API
// Key lives in Vercel environment variables, never in the browser.

const LIMITATIONS = [
  { id:'CAL-01', c:'PERCEPTION', t:'Emotional Subtext in Frame',       s:'STRUCTURALLY IMPOSSIBLE', v:8  },
  { id:'CAL-02', c:'PERCEPTION', t:'Atmospheric Truth of a Location',  s:'UNRESOLVED',              v:12 },
  { id:'CAL-03', c:'PERCEPTION', t:'Presence vs Performance',          s:'PARTIAL',                 v:23 },
  { id:'CAL-04', c:'JUDGMENT',   t:'The Productive Mistake',           s:'STRUCTURALLY IMPOSSIBLE', v:6  },
  { id:'CAL-05', c:'JUDGMENT',   t:'Felt Pacing of a Shoot Day',       s:'UNRESOLVED',              v:15 },
  { id:'CAL-06', c:'JUDGMENT',   t:'Knowing When the Film Is Finished',s:'STRUCTURALLY IMPOSSIBLE', v:9  },
  { id:'CAL-07', c:'EMOTION',    t:'Colour Grade from Emotional Arc',  s:'PARTIAL',                 v:19 },
  { id:'CAL-08', c:'EMOTION',    t:'Cutting on Breath',                s:'STRUCTURALLY IMPOSSIBLE', v:5  },
  { id:'CAL-09', c:'EMOTION',    t:'The Louder Silence',               s:'UNRESOLVED',              v:11 },
  { id:'CAL-10', c:'CULTURE',    t:'Cultural Weight of Gesture',       s:'STRUCTURALLY IMPOSSIBLE', v:7  },
  { id:'CAL-11', c:'CULTURE',    t:'Ethics of Representation',         s:'STRUCTURALLY IMPOSSIBLE', v:3  },
  { id:'CAL-12', c:'CULTURE',    t:'What to Leave Out',                s:'STRUCTURALLY IMPOSSIBLE', v:4  },
  { id:'CAL-13', c:'CRAFT',      t:'Handheld Physical Intuition',      s:'STRUCTURALLY IMPOSSIBLE', v:14 },
  { id:'CAL-14', c:'CRAFT',      t:'Building Documentary Trust',       s:'STRUCTURALLY IMPOSSIBLE', v:2  },
  { id:'CAL-15', c:'CRAFT',      t:'Creative Disagreement on Set',     s:'UNRESOLVED',              v:17 },
  { id:'CAL-16', c:'ETHICS',     t:'Protecting the Vulnerable Contributor', s:'STRUCTURALLY IMPOSSIBLE', v:1 },
  { id:'CAL-17', c:'ETHICS',     t:'Whether to Tell the Story at All', s:'STRUCTURALLY IMPOSSIBLE', v:2  },
  { id:'CAL-18', c:'ETHICS',     t:'Long-term Responsibility to Subjects', s:'STRUCTURALLY IMPOSSIBLE', v:3 },
];

module.exports = async function handler(req, res) {
  // CORS — allow requests from your own Vercel domain
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return res.status(500).json({ error: 'Anthropic API key not configured in Vercel environment variables.' });
  }

  const { prompt, tasks = [] } = req.body || {};
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'prompt is required' });
  }

  const limitList = LIMITATIONS
    .map(l => `${l.id}: ${l.t} [${l.s}, ${l.v}% replication potential]`)
    .join('\n');

  const taskStr = tasks.length > 0 ? tasks.join(', ') : 'general creative task';

  const systemPrompt = `You are a critical calibration instrument for filmmakers using AI tools. \
You apply the 4Ds Framework: Delegation (what to hand to AI), Description (how to prompt well), \
Discernment (evaluating output critically), Diligence (iterating with judgment in the loop).

Known AI limitations in filmmaking:
${limitList}

Write a structured 4Ds analysis using exactly these four plain-text headings — no asterisks, \
no markdown formatting, just the heading word followed by a line break:

DELEGATION
DESCRIPTION
DISCERNMENT
DILIGENCE

Under DISCERNMENT, cite specific limitation IDs (e.g. CAL-08) that apply to this task. \
Under DILIGENCE, give 2–3 concrete iteration suggestions. \
Keep the total response under 380 words. Be direct and practically useful to a working filmmaker.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 700,
        system: systemPrompt,
        messages: [{
          role: 'user',
          content: `Tasks delegated to AI: ${taskStr}\nCreative prompt: "${prompt.trim()}"\n\nProvide the 4Ds analysis.`
        }]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      return res.status(response.status).json({ error: err.error?.message || 'Anthropic API error' });
    }

    const data = await response.json();
    return res.status(200).json({ text: data.content[0].text });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
