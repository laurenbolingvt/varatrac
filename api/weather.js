import { createClient } from '@supabase/supabase-js'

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

  // ── Verify the caller's Supabase session ──────────────────────────────────
  // Without this, the endpoint is public — anyone who finds the URL can call
  // it directly and generate unlimited reports on our Anthropic bill, since
  // the "2 per day" cap used to live only in client-side React state.
  const authHeader = req.headers.get('authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!token) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })

  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  // ── Enforce the daily generation cap in Postgres, not the client ─────────
  // Atomic check-and-increment (see docs/sql/2026-09-weather-rate-limit.sql).
  // Keyed off the database's own CURRENT_DATE — never the client-supplied
  // date — so a caller can't reset their quota by sending a different date.
  const { error: limitError } = await supabase.rpc('increment_weather_generation', { p_max: 2 })
  if (limitError) {
    if (limitError.message?.includes('GENERATION_LIMIT_REACHED')) {
      return new Response(JSON.stringify({ error: "You've reached today's limit of 2 reports. Come back tomorrow." }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify({ error: 'Could not verify generation limit', detail: limitError.message }), {
      status: 500,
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

  const { answers, date, season } = body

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
  const prompt = `You are writing an Internal Weather Report — a short, lyrical weather bulletin that translates someone's emotional day into meteorological language.

Date: ${date || 'today'}
Season: ${season || 'unknown'}

The person answered six daily check-in questions:

Morning atmosphere: ${answers.morning}
Pressure system: ${answers.pressure}
Visibility: ${answers.visibility}
Storm activity: ${answers.storm}
Sunny spells: ${answers.sunny}
Evening forecast: ${answers.evening}

Write a single paragraph of 80–120 words. Use the observational voice of a weather broadcaster — third person, no "I", do not address the reader directly. Use meteorological language naturally as emotional metaphor: pressure systems, fronts, visibility, precipitation, atmosphere. Let the answers shape the texture; do not simply restate them. Respect the season — a ${season} day has ${season} light, ${season} air, ${season} character. End with one warm, quietly human closing line that reflects the evening forecast without being sentimental. No bullet points, headers, or lists. Output only the report paragraph, nothing else.`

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
