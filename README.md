# Parreira Fit 💪

App de acompanhamento para alunas e alunos de academia: meta diária de água e calorias, medidas, **tamanho da roupa hoje e previsão de quando o número vai baixar**, medalhas, gráficos de evolução, guia de aparelhos e painel do treinador.

Faz parte da família Parreira: Parreira Restaurante, Parreira Gestão e Parreira Fit.

| Início | Progresso | Aparelhos |
|---|---|---|
| ![Início](prints/inicio.png) | ![Progresso](prints/progresso.png) | ![Aparelhos](prints/aparelhos.png) |

| Painel do treinador | Tema neon |
|---|---|
| ![Painel](prints/painel-treinador.png) | ![Neon](prints/tema-neon.png) |

## O que tem nesta versão (MVP)
- **Perfil**: nome, sexo, nascimento, altura, objetivo (perder, manter, ganhar) e nível de atividade.
- **Metas diárias**: calorias pela fórmula de Mifflin-St Jeor (com piso de segurança) e água = 35 ml por kg. O treinador pode ajustar as duas.
- **Diário**: copos de água, refeições com atalhos de alimentos comuns, treino do dia.
- **Roupa**: número e letra pela tabela média brasileira (cintura e quadril) e previsão do próximo número pelo ritmo das medidas (ou pelo plano de calorias, quando ainda há poucas medições).
- **Progresso**: gráficos de peso e medidas, água/calorias dos últimos 14 dias, histórico.
- **15 medalhas** (água, calorias, treinos, sequência, quilos, cintura, desceu um número).
- **Guia de 19 aparelhos**: como fazer, ajuste, erros comuns e dica, com busca e filtro.
- **Painel do treinador**: quem está em dia, quem sumiu, evolução de cada aluna, recado que aparece na tela dela.
- Tema claro e tema neon; backup em arquivo.

Os dados ficam salvos no navegador do aparelho. Para ver funcionando, toque em **"Ver com dados de exemplo"**.

## Como publicar (GitHub Pages)
1. Crie um repositório `parreira-fit` e envie `index.html`, `README.md` e a pasta `prints`.
2. Settings → Pages → Branch `main` / root → Save.
3. Em ~1 minuto o app fica em `https://SEU-USUARIO.github.io/parreira-fit/`. No celular, "Adicionar à tela inicial".

## Próxima etapa
Banco de dados (Firebase) com login, para cada aluna usar no próprio celular e aparecer sozinha no painel do treinador. O código já concentra todo acesso a dados no objeto `DB`, então só ele muda.

> Conteúdo educativo. Não substitui avaliação de profissional de Educação Física (CREF), nutricionista ou médico.
