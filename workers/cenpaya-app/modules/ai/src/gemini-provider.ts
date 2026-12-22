export type GeminiMessage = { role: 'user' | 'assistant'; content: string };
export async function generateGeminiReply(key: string, messages: GeminiMessage[], model = 'gemini-2.5-flash'): Promise<string> {
  if (!/^gemini-[a-z0-9.-]+$/.test(model)) throw new Error('invalid_gemini_model');
  const response = await fetch(`https://<scrubbed-url-domain>/v1beta/models/$%7BencodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: 'You are CenPaya Assistant. Be helpful and concise in English or French. Never invent live account balances, payment statuses, or marketplace listings. Do not claim to perform transactions or account changes. Do not ask for passwords, OTPs, or secrets.' }] },
      contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 900 }
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) { console.error('gemini_http_error', response.status); throw new Error('gemini_unavailable'); }
  const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  return payload.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim() || '';
}
