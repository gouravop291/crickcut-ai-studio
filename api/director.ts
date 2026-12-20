import type { VercelRequest, VercelResponse } from '@vercel/node';

interface DirectorProxyBody {
  model?: string;
  temperature?: number;
  messages?: unknown[];
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-app-passcode');
  res.setHeader('Access-Control-Expose-Headers', 'x-routed-via');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const baseUrl = (process.env.FREELLMAPI_BASE_URL || '').replace(/\/+$/, '');
  const apiKey = process.env.FREELLMAPI_API_KEY || '';
  const appPasscode = process.env.APP_PASSCODE || '';

  if (req.method === 'GET') {
    res.status(200).json({
      configured: Boolean(baseUrl && apiKey),
      requiresPasscode: Boolean(appPasscode),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!baseUrl || !apiKey) {
    res.status(503).json({
      error: 'Server proxy is not configured. Set FREELLMAPI_BASE_URL and FREELLMAPI_API_KEY in Vercel env vars.',
    });
    return;
  }

  if (appPasscode) {
    const provided = req.headers['x-app-passcode'];
    const token = Array.isArray(provided) ? provided[0] : provided;
    if (token !== appPasscode) {
      res.status(401).json({ error: 'Invalid app passcode.' });
      return;
    }
  }

  try {
    const body = (req.body || {}) as DirectorProxyBody;
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: body.model || 'auto',
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.35,
        messages: Array.isArray(body.messages) ? body.messages : [],
      }),
    });

    const routedVia = upstream.headers.get('x-routed-via');
    if (routedVia) {
      res.setHeader('x-routed-via', routedVia);
    }

    const text = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proxy request failed';
    res.status(502).json({ error: `Upstream FreeLLMAPI error: ${message}` });
  }
}
