/* =====================================================================
   PARREIRA FIT — fotos e vídeos dos aparelhos publicados para todas as alunas.
   Cada linha: 'id-do-aparelho': { foto: 'midia/arquivo.jpg', video: 'link', ilustracao_f: 'midia/x-f.jpg', ilustracao_m: 'midia/x-m.jpg' }
   O id é o nome do aparelho em minúsculas, sem acento, com hífens (ex.: 'leg-press-45').
   Fotos ficam na pasta /midia do repositório.
   ===================================================================== */
window.MIDIA = {
  'cadeira-extensora': { ilustracao_f: 'midia/cadeira-extensora-f.jpg' },
  'leg-press-45': { ilustracao_f: 'midia/leg-press-45-f.jpg' },
  'elevacao-pelvica-hip-thrust': { ilustracao_f: 'midia/elevacao-pelvica-hip-thrust-f.jpg' },
  // 'leg-press-45': { foto: 'midia/leg-press-45.jpg', video: 'https://youtube.com/shorts/XXXXXXXXXXX' },
};

/* Aparelhos novos criados pelo treinador (mesmo formato do app). */
window.APARELHOS_EXTRA = [];
