# Parreira Fit 💪

App de acompanhamento para alunas e alunos de academia: meta diária de água e calorias, medidas, **tamanho da roupa hoje e previsão de quando o número vai baixar**, medalhas, gráficos de evolução, guia de aparelhos e painel do treinador.

Faz parte da família Parreira: Parreira Restaurante, Parreira Gestão e Parreira Fit.

| Início | Progresso | Aparelhos |
|---|---|---|
| ![Início](prints/inicio.png) | ![Progresso](prints/progresso.png) | ![Aparelhos](prints/aparelhos.png) |

| Perfil | Ranking | Card Instagram |
|---|---|---|
| ![Perfil](prints/perfil.png) | ![Ranking](prints/ranking.png) | ![Card](prints/card-instagram.png) |

| Mapa de músculos | Refeição com foto + IA | Relatório para a nutri |
|---|---|---|
| ![Mapa](prints/mapa-musculos.png) | ![Refeição](prints/refeicao-ia.png) | ![Relatório](prints/relatorio-nutri.png) |

| Painel do treinador | Tema neon |
|---|---|
| ![Painel](prints/painel-treinador.png) | ![Neon](prints/tema-neon.png) |

## O que tem nesta versão (MVP)
- **Perfil**: nome, sexo, nascimento, altura, objetivo (perder, manter, ganhar) e nível de atividade.
- **Metas diárias**: calorias pela fórmula de Mifflin-St Jeor (com piso de segurança), macros (gordura 25%, resto carboidrato) e água = 35 ml por kg. O treinador pode ajustar calorias e água.
- **Proteína com faixa do treinador**: o treinador define a faixa em g/kg de cada aluna (ex.: 1,8–2,2 para ganhar massa; padrão por objetivo). A aluna só vê a barra: quanto comeu, % do mínimo, quanto falta (com equivalência em frango/ovo/whey) e a zona ideal entre o mínimo e o máximo.
- **IA das refeições dentro do app**: tirou a foto, a IA (Gemini Flash-Lite, com reserva na Cloudflare Workers AI) devolve prato, itens, kcal e macros e já preenche o formulário. Funciona com um servidorzinho grátis na Cloudflare (`servidor/worker.js`, passo a passo em `servidor/PASSO-A-PASSO.md`); o endereço vai em `config.js`. Sem endereço, o app usa o modo manual.
- **Refeição com foto + IA (modo manual)**: a pessoa copia o comando pronto, manda junto com a foto do prato para o ChatGPT, Claude ou Gemini e cola a resposta no app, que lê sozinho kcal, carboidrato, proteína e gordura. Também dá para repetir refeições recentes ou digitar.
- **Relatório para a nutricionista**: 30 dias de refeições, macros, água e medidas, pronto para imprimir ou salvar em PDF.
- **Diário**: copos de água, refeições do dia com macros, treino do dia.
- **Roupa**: número e letra pela tabela média brasileira (cintura e quadril) e previsão do próximo número pelo ritmo das medidas (ou pelo plano de calorias, quando ainda há poucas medições).
- **Avatar 3D animado** (Quaternius, CC0): corpo feminino e masculino com roupa de academia, respira parado, dança ao tocar, gira com o dedo. A forma muda com peso, cintura, quadril, busto, braço e coxa (shape keys calibradas em cm). Na medição guiada, um anel amarelo mostra onde passar a fita. Corpo "liso" ou definido conforme o % de gordura e o objetivo, roupa com faixa, cós, sola e logo Parreira Fit, plataforma com halteres. Na tela Início ele fala o que falta no dia (água, proteína, treino) e dança quando o dia fecha; dança também quando sobe de nível. **Máquina do tempo**: arrastando de hoje até a meta, o corpo e o número da roupa vão mudando com a data prevista. Se o celular não tiver WebGL, volta para o desenho 2D.
- **Avatar que muda com as medidas**: o boneco (feminino ou masculino) fica mais largo ou mais fino pelo peso, cintura, quadril, busto, braço e coxa, mostra o número da roupa de hoje e, ao lado, o avatar no **peso meta** com a roupa estimada ("desce 2 tamanhos, 44 → 40") e a data prevista. Tom de pele, cabelo e cor da roupa personalizáveis.
- **Peso meta sugerido**: faixa saudável pela altura (IMC 18,5–24,9; 22–27 acima de 65 anos) e sugestão pelo objetivo (perda em etapas de até 15%). A aluna ou o treinador ajustam. É referência, não substitui avaliação profissional.
- **Medição guiada com fita métrica** (no cadastro, no Perfil e no Progresso): uma medida por tela (peso, pescoço, busto/peito, cintura, quadril, braço, coxa), com o avatar mostrando onde passar a fita, como medir e pra que serve cada número.
- **Composição corporal**: % de gordura pelo método da Marinha americana (pescoço, cintura, quadril e altura), massa magra e gorda, cintura ÷ altura e cintura ÷ quadril. Com o % de gordura, as calorias passam a usar Katch-McArdle (massa magra). Gráfico de % de gordura no Progresso.
- **Fotos de evolução** (frente, lado, costas) com comparador antes × depois de arrastar, dicas de como tirar e opção de liberar para o treinador. Ficam só no aparelho (IndexedDB); não vão para o ranking nem para o card.
- **Avatar como foto de perfil**: o rosto do avatar pode ser o ícone do perfil e do ranking, e o corpo inteiro aparece no card do Instagram (sem peso nem medidas).
- **Perfil público**: tocando em alguém no ranking aparece só apelido, foto (ou avatar/emoji), nível, academia, posição, sequência e medalhas de constância. Peso, altura, medidas, medalhas de corpo, fotos de evolução e alimentação nunca aparecem. A pessoa pode pôr o @ do Instagram e escolher se ele aparece (desligado por padrão). Botão "Ver como as outras alunas me veem".
- **Progresso**: gráficos de peso e medidas, água/calorias dos últimos 14 dias, histórico.
- **Perfil gamificado**: XP por constância (água, refeições, treino, proteína, medições, medalhas), 10 níveis com títulos (Iniciante → Lenda, versão feminina e masculina), foto ou avatar, apelido e academia.
- **Ranking da semana** (zera toda segunda): Geral, Minha academia e Academias (Dumble, Sky Fit, Evolução, Alto Nível), pódio e títulos tipo "Rainha da Sky Fit". Só por constância; peso e medidas nunca aparecem. *Na demonstração as outras alunas são fictícias.*
- **Desafio da semana** definido pelo treinador (+200 XP) e **card para Instagram** (stories 1080×1920).
- **17 medalhas** (água, proteína, calorias, treinos, sequência, quilos, cintura, desceu um número).
- **Mapa do corpo interativo, feminino e masculino** (desenho próprio, sem direitos de terceiros): toque no músculo e veja os aparelhos que trabalham ele; cada aparelho mostra os músculos principais e os que ajudam, de frente e de costas.
- **Ilustrações anatômicas por aparelho** (feitas com IA, versão feminina e masculina; comandos em `ferramentas/comandos-ilustracoes.md`).
- **Guia de aparelhos com foto e vídeo**: cartões com a foto do aparelho e o vídeo do treinador (YouTube, Instagram ou TikTok) tocando dentro do app, mais como fazer, ajuste, erros comuns e dica. No modo treinador dá para tirar a foto, colar o link do vídeo e criar aparelhos novos.
- **Painel do treinador**: quem está em dia, quem sumiu, evolução de cada aluna, recado que aparece na tela dela.
- Tema claro e tema neon; backup em arquivo.

Os dados ficam salvos no navegador do aparelho. Para ver funcionando, toque em **"Ver com dados de exemplo"**.

## Instalar no celular
Abra o link no navegador e use **Adicionar à tela inicial**: o app abre em tela cheia, com ícone próprio (manifest em `manifest.json`, ícones em `icones/`).

## Como publicar (GitHub Pages)
1. Crie um repositório `parreira-fit` e envie `index.html`, `README.md` e a pasta `prints`.
2. Settings → Pages → Branch `main` / root → Save.
3. Em ~1 minuto o app fica em `https://SEU-USUARIO.github.io/parreira-fit/`. No celular, "Adicionar à tela inicial".

## Como publicar fotos e vídeos dos aparelhos
1. No app, modo treinador → Aparelhos → toque no aparelho → **✏️ Foto e vídeo**.
2. Tire a foto e cole o link do vídeo (no YouTube, poste como *Não listado* ou Short).
3. Toque em **📤 Publicar p/ alunas** → baixe o arquivo de mídias e mande para o Marcelo.
4. As fotos vão para a pasta `midia/` e os links para o `midia.js`; aí aparecem para todo mundo.

## Próxima etapa
Banco de dados (Firebase) com login, para cada aluna usar no próprio celular e aparecer sozinha no painel do treinador. O código já concentra todo acesso a dados no objeto `DB`, então só ele muda.

> Conteúdo educativo. Não substitui avaliação de profissional de Educação Física (CREF), nutricionista ou médico.

## Músculos 3D
Página `musculos3d.html` (botão **🧬 Ver músculos em 3D** na tela de aparelhos): 151 músculos reais em 3D com esqueleto, que giram, dão zoom e acendem ao toque; o botão **Ver aparelhos** volta para o app filtrando pelo músculo.
- Modelo adaptado do **Z-Anatomy** (CC BY-SA 4.0), baseado em **BodyParts3D** (CC BY-SA 2.1 JP). Por isso o projeto inteiro está sob **CC BY-SA 4.0** — ver `LICENSE.md`.
- Gerado com os scripts `ferramentas/z-anatomy-*.py` (Blender). Arquivo `modelos/musculos.glb`: ~740 KB (Draco, via gltf-transform), ~204 mil triângulos, um objeto por músculo (76) com tons alternados e nome em português ao tocar.
- O atlas só existe em corpo masculino.

| Glúteo | Quadríceps |
|---|---|
| ![Glúteo](prints/musculos3d-gluteo.png) | ![Quadríceps](prints/musculos3d-quadriceps.png) |
