# IA das refeições: passo a passo (grátis)

O app manda a foto do prato para um "servidorzinho" na Cloudflare. Ele guarda a chave do Gemini escondida, pergunta à IA e devolve kcal, carboidrato, proteína e gordura.
Se o Gemini falhar ou bater o limite do dia, o servidor tenta a IA de visão da própria Cloudflare (Workers AI).

**Custo:** R$ 0 no plano grátis. Pelos números de out/2026, o Gemini Flash-Lite grátis dá ~500 fotos/dia (≈ 100 alunas registrando 4 refeições) e a reserva da Cloudflare mais algumas centenas. Os limites do Google mudam sem aviso: confira em aistudio.google.com.

> Os nomes dos menus podem mudar um pouco com o tempo. Se algo estiver diferente, me mande um print.

## 1. Chave do Gemini (Google AI Studio)
1. Entre em **aistudio.google.com** com sua conta Google.
2. Clique em **Get API key** → **Create API key**.
3. Copie a chave (começa com `AQ.` ou, nas antigas, `AIza`). **Não mande essa chave para ninguém nem cole no app**: ela só vai na Cloudflare (passo 3).

## 2. Conta na Cloudflare
1. Crie a conta grátis em **dash.cloudflare.com** (não pede cartão).

## 3. Criar o servidor (pelo site, sem instalar nada)
1. No painel: **Workers & Pages** → **Create** → **Create Worker** (modelo "Hello World").
2. Nome: `parreira-fit-ia` → **Deploy**.
3. Clique em **Edit code**, apague tudo e cole o conteúdo do arquivo `servidor/worker.js` deste repositório → **Deploy**.
4. Volte ao Worker → **Settings**:
   - **Bindings** → **Add** → **Workers AI** → nome da variável: `AI` → salvar.
   - **Variables and Secrets** → **Add**:
     - Tipo **Secret**, nome `GEMINI_KEY`, valor = a chave do passo 1.
     - Tipo **Text**, nome `ORIGENS`, valor `https://jmarcelogomesparreira-ship-it.github.io`
   - Salve e faça **Deploy** de novo se pedir.
5. Copie o endereço do Worker (algo como `https://parreira-fit-ia.SEU-USUARIO.workers.dev`).
6. Abra esse endereço no navegador: tem que aparecer `{"ok":true, ... "gemini":true, "cloudflare":true}`.

## 4. Ligar no app
- Me mande o endereço do passo 3.5 que eu coloco no `config.js` (vale para todas as alunas), **ou**
- Edite o `config.js` no GitHub (lápis ✏️) e troque `iaUrl: ''` por `iaUrl: 'https://parreira-fit-ia.SEU-USUARIO.workers.dev'`.
- Para testar antes só no seu celular: app → modo treinador → **Ajustes** → **IA das refeições** → cole o endereço → **Testar**.

## Alternativa por linha de comando
```
cd servidor
npx wrangler login
npx wrangler secret put GEMINI_KEY
npx wrangler deploy
```

## Segurança e privacidade
- A chave fica só na Cloudflare (secret). O app nunca vê a chave.
- O servidor só aceita pedidos vindos do site do app (`ORIGENS`) e fotos de até 1,5 MB.
- No plano grátis, o Google pode usar o que é enviado para melhorar os produtos dele. O app avisa a aluna e pede para não fotografar pessoas nem documentos. Isso entra também no termo de uso.
- Para limitar gasto se um dia ligar o plano pago: no Google Cloud, crie um alerta de orçamento (ex.: R$ 20/mês).
