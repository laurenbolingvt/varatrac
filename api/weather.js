export const config = {
  runtime: 'edge',
}

export default async function handler(req) {
  // Only allow POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Parse the request body
  let body
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const { answers } = body

  // Validate all six answers are present
  const required = ['morning', 'pressure', 'visibility', 'storm', 'sunny', 'evening']
  for (const key of required) {
    if (!answers?.[key] || typeof answers[key] !== 'string' || !answers[key].trim()) {
      return new Response(JSON.stringify({ error: `Missing answer: ${key}` }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API key not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // Build the prompt
  const prompt = `You are writing a poetic Internal Weather Report — a short, lyrical weather bulletin that translates someone's emotional day into meteorological language.

The person answered six daily check-in questions:

Morning atmosphere: ${answers.morning}
Pressure system: ${answers.pressure}
Visibility: ${answers.visibility}
Storm activity: ${answers.storm}
Sunny spells: ${answers.sunny}
Evening forecast: ${answers.evening}

Write a single paragraph of 120–160 words in the voice of a poetic weather broadcaster. Use meteorological language naturally and metaphorically — pressure systems, fronts, visibility, precipitation, atmosphere — to reflect the emotional texture of their day. Do not use the word "I". Do not address the reader directly. Write in third person or in the observational voice of a weather report. Make specific, evocative reference to the details they shared. End with the tone of the evening forecast. Do not use bullet points, headers, or lists. Output only the report paragraph, nothing else.`

  // Call Claude Haiku
  let anthropicResponse
  try {
    anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Failed to reach Anthropic API', detail: err.message }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!anthropicResponse.ok) {
    const errText = await anthropicResponse.text()
    return new Response(JSON.stringify({ error: 'Anthropic API error', detail: errText }), {
      status: anthropicResponse.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const data = await anthropicResponse.json()
  const report = data?.content?.[0]?.text?.trim()

  if (!report) {
    return new Response(JSON.stringify({ error: 'Empty response from Anthropic' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ report }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}
