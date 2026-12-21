// Parreira Fit — servidorzinho da IA de refeições (Cloudflare Workers, plano grátis)
// Recebe a foto do prato, pergunta ao Gemini (chave guardada aqui, escondida) e devolve kcal e macros.
// Se o Gemini falhar ou bater o limite, tenta a IA de visão da própria Cloudflare.

const MODELOS_GEMINI = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'];
const TEMPO_GEMINI = 25000, TEMPO_CF = 12000;
let modelosDaConta = null;   // nomes que a chave realmente tem (descobertos 1x por instância)

async function listarModelos(env) {
  if (modelosDaConta) return modelosDaConta;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_KEY }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const d = await r.json();
    const nomes = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''));
    const lite = nomes.filter(n => /flash-lite/.test(n) && !/preview|exp|tts|image|audio|live/.test(n))
      .sort((a, b) => parseFloat(b.match(/(\d+(?:\.\d+)?)/)?.[1] || 0) - parseFloat(a.match(/(\d+(?:\.\d+)?)/)?.[1] || 0));
    modelosDaConta = { todos: nomes, lite };
    return modelosDaConta;
  } catch (e) { return null; }
}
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
  const conta = await listarModelos(env);
  let modelos = [...(conta?.lite || []).slice(0, 2), ...MODELOS_GEMINI];
  if (conta?.todos?.length) modelos = modelos.filter(m => conta.todos.includes(m));
  if (env.GEMINI_MODELO) modelos.unshift(env.GEMINI_MODELO);
  modelos = [...new Set(modelos)].slice(0, 3);
  if (!modelos.length) modelos = MODELOS_GEMINI;
  for (const m of modelos) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY }, signal: AbortSignal.timeout(TEMPO_GEMINI),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCAO }] },
        contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: obs ? `Observação do usuário: ${obs}` : 'Analise o prato.' }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: ESQUEMA, maxOutputTokens: 800 }
      })
    }).catch(e => ({ ok: false, status: e.name === 'TimeoutError' ? 'tempo esgotado' : 'falha de rede' }));
    if (r.ok) {
      const d = await r.json();
      const txt = d?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      try { return { ...limpar(JSON.parse(txt)), fonte: m }; } catch (e) { ultimoErro = 'resposta inválida'; continue; }
    }
    ultimoErro = `${m}: HTTP ${r.status}` + (r.status === 400 && r.text ? ' ' + (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220) : '');
    if (![404, 429, 500, 503, 'falha de rede'].includes(r.status)) break;   // chave errada etc.: não adianta tentar outro
  }
  throw new Error(ultimoErro);
}

async function perguntarCloudflare(env, bytes, obs) {
  if (!env.AI) throw new Error('sem Workers AI');
  const pedido = { image: [...bytes], max_tokens: 400,
    prompt: INSTRUCAO + (obs ? `\nObservação do usuário: ${obs}` : '') + '\nResponda só o JSON.' };
  let r;
  const comTempo = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Cloudflare: tempo esgotado')), TEMPO_CF))]);
  try { r = await comTempo(env.AI.run(MODELO_CF, pedido)); }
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
    if (req.method === 'GET') {
      const url = new URL(req.url);
      if (url.searchParams.has('diag') && env.GEMINI_KEY) {   // diagnóstico: quais modelos a chave tem e se responde (não mostra a chave)
        const conta = await listarModelos(env), m = conta?.lite?.[0] || MODELOS_GEMINI[0], t0 = Date.now();
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(TEMPO_GEMINI),
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Responda só: ok' }] }] }) })
          .catch(e => ({ ok: false, status: String(e.name), text: async () => '' }));
        const corpo = r.ok ? '' : (await r.text()).slice(0, 300);
        return json({ ok: true, chaveListaModelos: !!conta, flashLite: conta?.lite || [], teste: { modelo: m, status: r.status, ms: Date.now() - t0, erro: corpo } }, 200, headers);
      }
      if (url.searchParams.has('teste')) {   // teste completo com uma imagem minúscula (verifica formato e tempo)
        const png = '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';
        const t0 = Date.now();
        try { const r = await perguntarGemini(env, png, 'image/jpeg', ''); return json({ ok: true, ms: Date.now() - t0, resposta: r }, 200, headers); }
        catch (e) { return json({ ok: false, ms: Date.now() - t0, erro: String(e.message || e) }, 200, headers); }
      }
      return json({ ok: true, servico: 'Parreira Fit IA', versao: 2, gemini: !!env.GEMINI_KEY, cloudflare: !!env.AI }, 200, headers);
    }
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
    try { const t0 = Date.now(); const res = await perguntarGemini(env, b64, mime, obs); console.log('ok', res.fonte, Date.now() - t0, 'ms'); return json(res, 200, headers); } catch (e) { erros.push(String(e.message || e)); }
    try {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      return json(await perguntarCloudflare(env, bytes, obs), 200, headers);
    } catch (e) { erros.push(String(e.message || e)); }
    console.log('falhou', JSON.stringify({ erros, tamanho: b64.length, mime }));
    return json({ erro: 'IA indisponível agora. Tente de novo em 1 minuto ou use o modo manual.', detalhes: erros }, 503, headers);
  }
};
