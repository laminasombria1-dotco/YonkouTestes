# Mundo grande (modo de teste)

O mapa de 38,2 km² feito no Blender (`D:\teste\mapa_biomas\mundo`, fora do repositório), pronto para o jogo.
Só é usado com `?mundo=grande` no endereço (ex.: `http://localhost:8765/?mundo=grande`).

## Arquivos

| Arquivo | O que tem |
|---|---|
| `dados/mapa.json` | tamanho, Reino, biomas, vilas, masmorras, dungeons, estradas, lagos e a lista de objetos |
| `dados/alturas.bin` | a altura do chão a cada 8 m (Float32, 772 × 772; a água do Blender fica em 0) |
| `dados/bioma.bin` | o bioma de cada ponto (1 Reino, 2 Gelo, 3 Vulcânico, 4 Floresta, 5 Arquipélago, 6 Deserto) |
| `dados/superficie.bin` | 0 terra, 1 mar, 2 lago, 3 congelado, 4 ácido, 5 oásis, 6 pântano, 7 rio, 8 lava, 9 estrada |
| `dados/cores.bin` | a cor do chão (sRGB, 3 bytes por ponto) |
| `dados/objetos.bin` | árvores, pedras e plantas: 8 números por objeto (x, y, z, giro, escala x/y/z, variação) |
| `modelos/pecas.glb` | as peças dos objetos (`Tipo_00`, e a versão leve `Tipo_L_00` para longe) |
| `modelos/construcoes_*.glb` | Reino, vilas, pontes e peças únicas de cada região (só visuais) |

Medidas: 1 = 1 metro, Y para cima, norte = −Z. No jogo tudo desce 0,55 m (a água do jogo fica em −0,55).

## Como refazer

1. No Blender, rode `exportar_jogo.py` (ele roda o `gerar_mundo.py` e escreve `para_o_jogo/`).
2. Copie `para_o_jogo/dados/*` para `dados/` e `para_o_jogo/modelos/pecas/pecas.glb` + `construcoes_*.glb` para `modelos/`.
3. Se o mapa mudou, suba a `versaoMapa` em `js/mapa/config.js` (o modo grande usa 1000 + ela).

O código que lê esses arquivos: `js/mapa/grande.js` e `js/mapa/grande-objetos.js`.
