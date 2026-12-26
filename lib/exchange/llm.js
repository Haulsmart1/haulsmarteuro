/**
 * Optional LLM enhancement. Deterministic fallbacks always run first.
 * @param {string} prompt
 * @param {() => any} fallback
 */
export async function enhanceWithLlm(prompt, fallback) {
  const deterministic = fallback();
  const key = process.env.HAULSMART_AI_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return { ...wrap(deterministic), engine: "deterministic" };
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.HAULSMART_AI_MODEL || "gpt-4o-mini",
        temperature: 0,
        messages: [
          { role: "system", content: "Return compact JSON only. Do not invent compliance certificates." },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { ...wrap(deterministic), engine: "deterministic" };
    const json = await response.json();
    const text = json.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(text.replace(/^```json|```$/g, "").trim());
    return { ...wrap(deterministic), llm: parsed, engine: "llm+deterministic" };
  } catch {
    return { ...wrap(deterministic), engine: "deterministic" };
  }
}

function wrap(value) {
  return value && typeof value === "object" ? value : { result: value };
}
