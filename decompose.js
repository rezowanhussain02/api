export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { goalText, category, detail } = req.body;
  const GROQ_API_KEY = process.env.GROQ_API_KEY;

  if (!GROQ_API_KEY) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768',
        messages: [
          {
            role: 'system',
            content: 'You are a task breakdown expert. Break goals into micro-steps that are achievable in 1-5 minutes each. Return ONLY a JSON array with no markdown, like: [{"text":"step 1","min":2},{"text":"step 2","min":3}]'
          },
          {
            role: 'user',
            content: `Break this goal into ${detail === 'concise' ? '4' : detail === 'granular' ? '10' : '6'} micro-steps (${detail} detail level): "${goalText}". Each step should take 1-5 minutes. Return ONLY valid JSON array, no other text.`
          }
        ],
        temperature: 0.7,
        max_tokens: 1000,
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'GROQ API error' });
    }

    const content = data.choices[0].message.content.trim();
    let steps = [];
    
    try {
      steps = JSON.parse(content);
    } catch (e) {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        steps = JSON.parse(jsonMatch[0]);
      }
    }

    if (!Array.isArray(steps)) {
      steps = [];
    }

    res.status(200).json({ steps });
  } catch (error) {
    console.error('Decompose error:', error);
    res.status(500).json({ error: 'Failed to decompose goal' });
  }
}
