// Parreira Fit — servidorzinho da IA de refeições (Cloudflare Workers, plano grátis)
// Recebe a foto do prato, pergunta ao Gemini (chave guardada aqui, escondida) e devolve kcal e macros.
// Se o Gemini falhar ou bater o limite, tenta a IA de visão da própria Cloudflare.

const MODELOS_GEMINI = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'];
const MODELO_CF = '@cf/meta/llama-3.2-11b-vision-instruct';
const MAX_BYTES = 1_500_000;

const INSTRUCAO = `Você é nutricionista e analisa a FOTO de uma refeição brasileira.
Estime as porções pelo tamanho do prato e dos talheres. Considere o óleo de preparo comum no Brasil.
Se o usuário mandou uma observação (ex.: "comi metade", "usei 1 colher de azeite"), leve em conta.
Se a foto não for de comida, responda com "comida": false.
Responda SOMENTE com JSON neste formato:
{"comida": true, "refeicao": "nome curto em português (ex.: Arroz, feijão, frango e salada)",
 "itens": [{"nome": "arroz branco", "gramas": 150}],
 "kcal": 0, "carbo": 0, "proteina": 0, "gordura": 0,
 "confianca": "alta|media|baixa", "dica": "1 frase curta e gentil sobre o prato (opcional)"}`;

const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    comida: { type: 'BOOLEAN' }, refeicao: { type: 'STRING' },
    itens: { type: 'ARRAY', items: { type: 'OBJECT', properties: { nome: { type: 'STRING' }, gramas: { type: 'NUMBER' } } } },
    kcal: { type: 'NUMBER' }, carbo: { type: 'NUMBER' }, proteina: { type: 'NUMBER' }, gordura: { type: 'NUMBER' },
    confianca: { type: 'STRING' }, dica: { type: 'STRING' }
  },
  required: ['comida', 'refeicao', 'kcal', 'carbo', 'proteina', 'gordura']
};

function cors(origem, env) {
  const ok = (env.ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean);
  const permitido = !ok.length || ok.includes(origem) || /^http:\/\/localhost(:\d+)?$/.test(origem);
  return { permitido, headers: {
    'Access-Control-Allow-Origin': permitido ? origem || '*' : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } };
}
const json = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });

function limpar(r) {
  const n = v => Math.max(0, Math.round(Number(v) || 0));
  const out = { comida: r.comida !== false, refeicao: String(r.refeicao || 'Refeição').slice(0, 80),
    itens: Array.isArray(r.itens) ? r.itens.slice(0, 12).map(i => ({ nome: String(i.nome || '').slice(0, 40), gramas: n(i.gramas) })) : [],
    kcal: n(r.kcal), carbo: n(r.carbo), proteina: n(r.proteina), gordura: n(r.gordura),
    confianca: ['alta', 'media', 'baixa'].includes(r.confianca) ? r.confianca : 'media', dica: String(r.dica || '').slice(0, 160) };
  const calc = out.carbo * 4 + out.proteina * 4 + out.gordura * 9;
  if (!out.kcal || Math.abs(out.kcal - calc) > calc * 0.35) out.kcal = calc;   // kcal tem que bater com os macros
  return out;
}

async function perguntarGemini(env, b64, mime, obs) {
  let ultimoErro = 'sem chave';
  if (!env.GEMINI_KEY) throw new Error(ultimoErro);
  const modelos = env.GEMINI_MODELO ? [env.GEMINI_MODELO, ...MODELOS_GEMINI] : MODELOS_GEMINI;
  for (const m of modelos) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCAO }] },
        contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: obs ? `Observação do usuário: ${obs}` : 'Analise o prato.' }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: ESQUEMA }
      })
    });
    if (r.ok) {
      const d = await r.json();
      const txt = d?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      try { return { ...limpar(JSON.parse(txt)), fonte: m }; } catch (e) { ultimoErro = 'resposta inválida'; continue; }
    }
    ultimoErro = `${m}: HTTP ${r.status}`;
    if (![404, 429, 500, 503].includes(r.status)) break;   // chave errada etc.: não adianta tentar outro
  }
  throw new Error(ultimoErro);
}

async function perguntarCloudflare(env, bytes, obs) {
  if (!env.AI) throw new Error('sem Workers AI');
  const pedido = { image: [...bytes], max_tokens: 400,
    prompt: INSTRUCAO + (obs ? `\nObservação do usuário: ${obs}` : '') + '\nResponda só o JSON.' };
  let r;
  try { r = await env.AI.run(MODELO_CF, pedido); }
  catch (e) {
    if (/agree/i.test(String(e))) { await env.AI.run(MODELO_CF, { prompt: 'agree' }); r = await env.AI.run(MODELO_CF, pedido); }
    else throw e;
  }
  const txt = r?.response || r?.result?.response || '';
  const m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error('Cloudflare: sem JSON');
  return { ...limpar(JSON.parse(m[0])), fonte: 'cloudflare' };
}

export default {
  async fetch(req, env) {
    const { permitido, headers } = cors(req.headers.get('Origin') || '', env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method === 'GET') return json({ ok: true, servico: 'Parreira Fit IA', gemini: !!env.GEMINI_KEY, cloudflare: !!env.AI }, 200, headers);
    if (req.method !== 'POST') return json({ erro: 'use POST' }, 405, headers);
    if (!permitido) return json({ erro: 'origem não autorizada' }, 403, headers);
    let corpo;
    try { corpo = await req.json(); } catch (e) { return json({ erro: 'JSON inválido' }, 400, headers); }
    const m = String(corpo.imagem || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (!m) return json({ erro: 'mande a foto em data URL (jpeg, png ou webp)' }, 400, headers);
    const [, mime, b64] = m;
    if (b64.length * 0.75 > MAX_BYTES) return json({ erro: 'foto grande demais' }, 413, headers);
    const obs = String(corpo.obs || '').slice(0, 200);
    const erros = [];
    try { return json(await perguntarGemini(env, b64, mime, obs), 200, headers); } catch (e) { erros.push(String(e.message || e)); }
    try {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      return json(await perguntarCloudflare(env, bytes, obs), 200, headers);
    } catch (e) { erros.push(String(e.message || e)); }
    return json({ erro: 'IA indisponível agora. Tente de novo em 1 minuto ou use o modo manual.', detalhes: erros }, 503, headers);
  }
};
