import { z } from 'zod';
import { env } from '../../config/env.js';
import { HttpError } from '../../utils/http.js';

const generated = z.object({ text: z.string().min(1), model: z.string() });

// kind is "summary" or "report"
export async function generate(kind, context) {
  try {
    const response = await fetch(`${env.aiServiceUrl}/${kind}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ context }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return generated.parse(await response.json());
  } catch (err) {
    console.error('AI service failed:', err.message);
    throw new HttpError(502, 'The AI service is unavailable right now');
  }
}
