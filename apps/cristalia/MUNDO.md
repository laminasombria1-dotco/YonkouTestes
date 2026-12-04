# Cristalia: o mundo (vilas, dungeons e masmorras)

Resumo para consulta, tirado do `README.md` e do `CLAUDE.md` do jogo. Se algo mudar no jogo, o README é a fonte de verdade.

## 1. Visão geral do mundo

- **Mapa redondo**, raio de **390 m**, igual para todos (uma semente só, `CONFIG_MAPA.semente`).
- **O Reino fica no meio** (100 m de raio, muralha e 5 portões, um para cada bioma).
- **5 biomas em fatias**, numa ordem fixa: **Gelo** (Raio, noroeste) > **Vulcânico** (Fogo, nordeste) > **Floresta** (Planta, leste) > **Arquipélago** (Água, sul) > **Deserto** (Terra, oeste).
- Cada bioma tem: **1 vila**, **2 masmorras**, **3 dungeons ativas** (de 6 lugares possíveis) e o seu "guia" de visual.
- **Regra fundamental:** todo ser vivo do mundo é um monstro capturável. Nada de bichos decorativos.

### Como as três coisas se diferenciam

| | Vila | Dungeon | Masmorra |
|---|---|---|---|
| Dificuldade | Treinadores Nv.55–75 | **Fácil** | **Difícil e demorada** |
| Quantas | 1 por bioma (5) | 3 ativas por bioma (15) | 2 por bioma (10 no total) |
| Onde | No mapa, zona segura | Área separada, entrada no mapa | Área separada (ou corredor aberto) |
| Entrada | Cerca com 2 portões | Vórtice com cristal flutuando | Porta escondida (algumas à vista) |
| Fim | Campeão da vila | **Rei da Dungeon** (capturável) | **Chefe** (forma final; Cristal Supremo) |
| Renova | Revanches | 2 h de jogo depois do Rei | No próximo amanhecer |

---

## 2. Vilas

Uma por bioma, **30 m de raio**, num chão plano, no lugar guardado pela semente (no Arquipélago, numa ilha).

| Vila | Bioma | Campeão (elemento do bioma) |
|---|---|---|
| Vila da Neve | Gelo | Raio (**Joker**) |
| Vila das Folhas | Floresta | Planta (**Rox**) |
| Vila da Areia | Deserto | Terra (**Pedro**) |
| Vila das Cinzas | Vulcânico | Fogo (**Saphira**) |
| Vila das Marés | Arquipélago | Água (**Serena**) |

### O que tem em cada vila
- Cerca baixa com **2 entradas** (uma virada para o Reino, outra para fora).
- **Praça** com estátua de cristal na cor do elemento.
- **Loja de Poções** (só poções, mesmos preços do Reino; sementes só na Loja do Reino).
- **5 casas** com a cara do bioma (no Arquipélago, sobre estacas).
- **Arena** no fundo (coliseu de 13 m, com plateia).
- **Zona segura:** nenhum selvagem entra e não dá para fincar a bandeira lá dentro.

### Arena e regras de luta
- 5 plataformas: **4 treinadores + o Campeão** (a do Campeão é dourada).
- Luta em ordem, um monstro de cada vez, **sem captura**.
- Níveis da 1ª vez: Nv.55, 60, 65, 70 e o Campeão Nv.75 (forma final). **Revanches:** Nv.75, 80, 85, 90 e o Campeão Nv.100.
- **Prêmios da 1ª vitória:** treinadores 1 e 2: 2 Cristais Fortes (250 e 300 de ouro); 3 e 4: 3 Fortes (350 e 400); Campeão: 3 Fortes + 2 Supremos (800 de ouro). Nas revanches: 1 Forte e metade do ouro.
- **Vencer o Campeão (1ª vez):** título ("Campeão da Vila ..."), **1.000 de ouro**, **1 ovo**, e a vila passa a guardar **75 de ouro a cada 10 min de jogo** (até 300), resgatado no **saquinho 💰** da tela.
- Perdeu na arena: você acorda na fonte do castelo, curado.

### Os treinadores de cada vila

**Vila das Cinzas (Vulcânico)**

| # | Treinador | Elemento | Monstros (1ª vez) | Revanche |
|---|---|---|---|---|
| 1 | Sandy | Luz | Luz, Sol, Luz · Nv.55 | Nv.75 |
| 2 | Brawn | Terra | Terra, Terra + Raio, Terra · Nv.60 | Nv.80 |
| 3 | Blaze | Raio | Raio, Raio, Terra + Raio · Nv.65 | Nv.85 |
| 4 | Sotty | Água | Água, Aquaraia, Água · Nv.70 | Nv.90 |
| 5 | **Saphira** (Campeã) | Fogo | Fogo, Vulcarapa, Fogo, Fogo · Nv.75 | Nv.100 |

**Vila da Areia (Deserto)**

| # | Treinador | Elemento | Monstros (1ª vez) | Revanche |
|---|---|---|---|---|
| 1 | Nicky | Trevas | Trevas, Lua, Trevas · Nv.55 | Nv.75 |
| 2 | Rony | Fogo | Fogo, Fogo + Planta, Fogo · Nv.60 | Nv.80 |
| 3 | Jean | Água | Água, Água + Fogo, Água · Nv.65 | Nv.85 |
| 4 | Nando | Planta | Planta, Espinhal, Planta · Nv.70 | Nv.90 |
| 5 | **Pedro** (Campeão) | Terra | Terra, Terra + Raio, Terra, Terra · Nv.75 | Nv.100 |

**Vila da Neve (Gelo)**

| # | Treinador | Elemento | Monstros (1ª vez) | Revanche |
|---|---|---|---|---|
| 1 | Clayton | Água | Água, Aquaraia, Água · Nv.55 | Nv.75 |
| 2 | Siberius | Planta | Planta, Fogo + Planta, Planta · Nv.60 | Nv.80 |
| 3 | Hela | Raio | Raio, Luz, Raio · Nv.65 | Nv.85 |
| 4 | Tila | Fogo | Fogo, Vulcarapa, Fogo · Nv.70 | Nv.90 |
| 5 | **Joker** (Campeão) | Raio | Raio, Terra + Raio, Raio, Raio · Nv.75 | Nv.100 |

**Vila das Folhas (Floresta)**

| # | Treinador | Elemento | Monstros (1ª vez) | Revanche |
|---|---|---|---|---|
| 1 | Richard | Fogo | Fogo, Fogo + Planta, Fogo · Nv.55 | Nv.75 |
| 2 | Sally | Planta | Planta, Espinhal, Planta · Nv.60 | Nv.80 |
| 3 | Pâmela | Água | Água, Água + Fogo, Água · Nv.65 | Nv.85 |
| 4 | Lais | Planta | Planta, Luz, Planta · Nv.70 | Nv.90 |
| 5 | **Rox** (Campeã) | Planta | Planta, Espinhal, Fogo + Planta, Planta · Nv.75 | Nv.100 |

**Vila das Marés (Arquipélago)**

| # | Treinador | Elemento | Monstros (1ª vez) | Revanche |
|---|---|---|---|---|
| 1 | Karah | Fogo | Fogo, Fogo + Planta, Fogo · Nv.55 | Nv.75 |
| 2 | Angelica | Fogo | Fogo, Vulcarapa, Fogo · Nv.60 | Nv.80 |
| 3 | Lanny | Raio | Raio, Terra + Raio, Raio · Nv.65 | Nv.85 |
| 4 | Ilia | Trevas | Trevas, Lua, Trevas · Nv.70 | Nv.90 |
| 5 | **Serena** (Campeã) | Água | Água, Aquaraia, Água + Fogo, Água · Nv.75 | Nv.100 |

### Código
`js/vilas.js` (`Vilas`, `NOMES_VILA`, `TREINADORES_VILA`, `TESOURO_VILA`, `PREMIO_VILA`); chão plano em `alturaBase` (`VILAS` no `js/mapa/gerador.js`). Salvo em `estado.vilas` e `estado.titulo`. No GM (aba Mundo): conquistar cada vila, zerar as vilas, encher os cofres e teleportar.

---

## 3. Dungeons (as fáceis)

Lugares isolados (área separada, mesmo motor das masmorras) com **2 ou 3 grupos de monstros** e o **Rei da Dungeon**. **Todos são capturáveis** (o Rei nunca vem na forma final). Código em `js/dungeons/` (guia completo em `js/dungeons/GUIA.md`).

### Regras
- **3 dungeons ativas por bioma** = **15 no mapa ao mesmo tempo**. Cada bioma tem **6 lugares possíveis** (`js/dungeons/lugares.js`, presos à semente, sem mudar o mapa) e **6 variações** do guia do Lâmina (nunca duas iguais ao mesmo tempo no bioma).
- **Entrada:** arco de pedra com **vórtice**. A **25 m** aparece "Você descobriu...", e um **cristal flutua em cima** da entrada (cinza depois do Rei). Não há mapa na tela: é assim que se acha.
- **Lá dentro:** porta de luz do começo (sair a qualquer hora), salas com os grupos (níveis dos grupos do mapa, +1 a cada grupo) e o **portão selado do Rei**, que só abre com **todos os grupos vencidos**. Os grupos vencidos ficam salvos.
- **O Rei:** maior, com coroa, no trono da última sala. Nível = média da equipe + 2 (+10%), +1 se forem 3 grupos.
- **Prêmio do Rei:** 1 Cristal Forte, **20% de um Supremo**, **80 + 10 de ouro por nível da equipe** e a sorte de Galho Raro (50%) e Asa do Anjo (25%).
- **Reset:** vencido o Rei, o cristal fica cinza. Após **2 horas de jogo**, a dungeon **muda de lugar e de variação**, sorteia de novo grupos e Rei, e precisa ser descoberta de novo.
- Não dá para fincar a bandeira lá dentro. Salvo em `estado.dungeons`.
- GM, aba Dungeons: ir à entrada, entrar, ir ao Rei, resetar e trocar a variação.

### As 30 variações (Rei = última sala)

**Arquipélago** (`arq-*.js`)

| Variação | Grupo 1 | Grupo 2 | Grupo 3 | O Rei |
|---|---|---|---|---|
| Gruta dos Arcos de Maré | Fenda da Maré Baixa | Salão dos Pilares de Calcário | Câmaras de Sifão | Lagoa do Teto Aberto |
| Farol Submerso de Solis | Topo da Escadaria Quebrada | Galeria dos Prismas Salinos | Câmara da Lente Submersa | Base do Recife Profundo |
| Cemitério dos Galeões de Coral | Convés Inclinado da Proa | Porão dos Jardins de Esponja | Passarela das Âncoras Suspensas | Câmara do Leme Cristalino |
| Santuário das Águas Bioluminescentes (sempre de noite) | Cais das Lanternas Âmbar | Corredor das Marés Luminosas | Anfiteatro das Conchas Gigantes | Poço Estelar |
| Caldeira Verde da Ilha Alta (subida ao ar livre) | Garganta das Samambaias Gigantes | Terraços das Cachoeiras Gêmeas | Ponte Pênsil dos Bambuzais | Mirante da Cratera Florido |
| Labirinto do Manguezal Translúcido | Portal das Raízes em Arco | Passarela dos Espelhos Rasos | Clareira das Árvores-Gaiola | Relicário da Maré Parada |

**Vulcânico** (`vulcao.js`)
1. **Forja Primordial das Correntes**: aqueduto de escória, pátio das bigornas, galeria dos foles, núcleo preso por correntes diante da cascata de lava.
2. **Bacia do Vitriol Esmeralda**: fumarolas de enxofre, crostas sobre o ácido em chamas, gruta dos cristais amarelos, altar da chama ciano.
3. **Catedral de Obsidiana Espelhada**: boca de estalactites, nave com canal de lava, abóbada das agulhas, chão de magma.
4. **Pináculos do Basalto Partido**: degraus hexagonais, platô das colunas sobre a lava, ponte de pedra-pomes, coroa das 7 colunas.
5. **Necrópole das Cinzas Silenciosas**: avenida das estátuas, pátio das cascatas de cinza, arquivos de pedra, câmara da brasa eterna.
6. **Garganta dos Gêiseres**: espiral pela parede da cratera, gêiseres, túnel dos fungos laranja, anel de ferro sobre o magma.

**Deserto** (`deserto.js`)
1. **Pirâmide do Espelho Solar**: rampa da esfinge, dutos de luz, espelhos de bronze, pyramidion dourado.
2. **Hipogeu dos Escribas Azuis**: portal do disco alado, escadaria soterrada, salão das colunas de papiro, biblioteca, cripta estrelada.
3. **Templo da Ampulheta Seca**: pátio inclinado, funis de areia, galeria das ondas de areia, contrapeso dourado.
4. **Avenida das Esfinges Soterradas**: obeliscos negros, túnel sob a duna, pátio das esfinges, capela de basalto com turquesa.
5. **Cisterna Secreta do Oásis**: poço das tamareiras, aqueduto de faiança turquesa, salão alagado das colunas de lótus, cofre das ânforas.
6. **Doca das Barcas Solares**: portas falsas, a 1ª barca, ponte de cordas, a barca solar real.

**Floresta** (`floresta.js`)
1. **Catedral das Cortinas de Âmbar**: arco de raízes, nave dos troncos prateados, terraço dos galhos, o bloco dourado.
2. **Observatório dos Freixos Cantantes**: degraus de ardósia, anel dos freixos, passarela de quartzo, cúpula com anéis.
3. **Pântano das Lanternas-do-Brejo**: turfa, passarela entre salgueiros, ilhota dos cogumelos ciano, gruta sob a árvore tombada.
4. **Torre Oca da Árvore-Mãe**: base das raízes, espiral de âmbar, galhos sobre a névoa, ninho na copa.
5. **Garganta das Pontes Vivas**: pontes de raízes em 3 alturas, cipós-lira, cascata de seiva.
6. **Jardim dos Esporos Dourados**: túnel de samambaias, prado dos fungos-tambor, tronco caído, lagoa com castelo de fungos.

**Gelo** (`gelo.js`)
1. **Coração da Geleira Fendida**: fenda azul, galeria das bolhas, ponte de gelo sobre o abismo, câmara do sol com arco-íris.
2. **Mina Abandonada do Passo Norte**: pórtico com lanternas, trilhos congelados, poço dos elevadores, veio de cristal azul.
3. **Templo Rúnico da Névoa Branca**: escadaria, avenida dos obeliscos rúnicos, pátio dos arcos quebrados, o monólito.
4. **Termas Profundas de Vapor e Gelo**: bruma quente, piscinas turquesa em degraus, ponte sob as gotas, domo das estalactites.
5. **Casco do Quebra-Gelo Aprisionado**: lago rachado, convés inclinado, porão com gelo, popa envidraçada.
6. **Torre de Vigia da Cordilheira**: desfiladeiro, ponte pênsil congelada, salão da lareira, mirante do sino.

---

## 4. Masmorras (as difíceis)

**2 por bioma.** As 8 "novas" são **áreas separadas** bem longe do mapa (x = 1800 + 900 por masmorra); as outras 2 (Caminho das Brasas e Trilha Ancestral) são **corredores abertos** que saem pela borda do bioma. Código em `js/masmorras/` e `js/dungeon.js`.

| Bioma | Masmorra 1 | Masmorra 2 |
|---|---|---|
| Gelo | Gruta do Trovão | Torre da Nevasca |
| Deserto | Mina Abandonada | Tumba das Areias |
| Floresta | Trilha Ancestral (aberta) | Pântano Sombrio |
| Vulcânico | Caminho das Brasas (aberta) | Forja Antiga |
| Arquipélago | Templo Submerso | Gruta das Marés |

### Regras das 8 masmorras novas
- **Entrada escondida** (sem ícone no mapa). A 22 m aparece "Você descobriu...". **À vista**, pelas artes do Lâmina: Gruta do Trovão, Tumba das Areias, Forja Antiga e Gruta das Marés. Encostou na boca, a tela escurece e o jogo monta só a masmorra.
- **5 etapas + o chefe.** Cada etapa tem 1 grupo com líder e até 4 monstros soltos. O **portão selado** só abre quando o líder cai (volta a fechar a cada entrada).
- **Níveis:** piso da 1ª do bioma: comuns Nv.55, líder Nv.62, chefe Nv.72. Piso da 2ª: Nv.62 / 70 / 80. Acima do piso: comuns = equipe + 3, líder = + 5, chefe = + 12. Cada etapa soma +2.
- **Nível da Masmorra (1 a 10):** soma +3 níveis por nível, até Nv.98/100. Sobe 1 a cada vitória contra o chefe.
- **Monstros:** só os tipos do bioma; Sol, Luz, Lua e Trevas aparecem como visitantes raros.
- **Chefe:** sorteado entre as formas finais do tipo; **só o Cristal Supremo captura, com metade da chance**. **Prêmio:** 3 Cristais Fortes, 2 Supremos, sorte de Galho e Asa e **300 + 50 de ouro por Nível da Masmorra**. **Não dá ovo.** Vencido, volta no próximo amanhecer.
- **Lendários:** Ignárion (Forja Antiga e Caminho das Brasas) e Silvárion (Pântano Sombrio e Trilha Ancestral), **a partir do Nível 9, com 15%**. Gelo, Deserto e Arquipélago ainda não têm lendário.
- **Sair:** pela porta de luz do começo (a qualquer hora) ou pelo portal do trono depois do chefe. Desmaiou lá dentro? Renasce do lado de fora. Não dá para fincar a bandeira lá dentro.

### Etapas de cada masmorra nova

**Gruta do Trovão (Gelo, 1ª)**: ~600 m de caminho.
1. Vale da Nevasca · 2. Lago Congelado (buracos de água funda empurram para fora) e Boca da Gruta · 3. Galeria de Cristal e Ponte do Abismo · 4. Salão dos Raios (6 pilares com raios, pedras de ímã) · 5. Escadaria Trovejante.
**Chefe:** Trono da Tempestade (**Tempestor** ou **Titanvolt**).

**Torre da Nevasca (Gelo, 2ª; Nv.62/70/80)**
1. Trilha do Penhasco · 2. Acampamento Abandonado · 3. Pátio da Torre (5 cavaleiros de gelo) · 4. Salão do Gelo Eterno e Ponte das Correntes · 5. Cume Gelado.
**Chefe:** Sino da Nevasca (Tempestor ou Titanvolt).

**Mina Abandonada (Deserto, 1ª)**
1. Cânion Vermelho · 2. Pátio da Mina · 3. Túneis de Madeira e Ponte dos Trilhos · 4. Caverna de Minério (pedras de ímã) · 5. Poço Profundo (5 degraus, 11 m).
**Chefe:** Coração da Terra (**Montanhar** ou Titanvolt).

**Tumba das Areias (Deserto, 2ª; Nv.62/70/80)**: tema dos faraós, esfinges com cabeça de gato.
1. Dunas dos Faraós (pirâmides, oásis) · 2. Avenida das Esfinges · 3. Templo do Sol · 4. Câmara dos Sarcófagos e Poço de Areia · 5. Galeria dos Deuses Gato.
**Chefe:** Câmara do Faraó (Montanhar ou Titanvolt).

**Pântano Sombrio (Floresta; Nv.62/70/80)**
1. Charco das Névoas · 2. Bosque dos Cogumelos e Passarela do Brejo · 3. Cabana da Bruxa · 4. Raízes Afogadas · 5. Lagoa dos Esporos.
**Chefe:** Árvore Morta Ancestral (Florestral, Florinferno, Mandacarão no Nível 5+ ou o **Silvárion**).

**Forja Antiga (Vulcânico; Nv.62/70/80)**
1. Campo de Cinzas (poças de lava empurram) · 2. Rio de Lava (ponte de pedras) · 3. Portão da Forja · 4. Salão das Bigornas e Ponte de Obsidiana · 5. Fundição.
**Chefe:** Coração da Forja (Magmalobo, Caldeirax, Florinferno, Colossarapa no Nível 5+ ou o **Ignárion**).

**Templo Submerso (Arquipélago, 1ª)**
1. Praia dos Corais · 2. Recife Raso · 3. Átrio Afundado · 4. Salão das Conchas e Ponte do Abismo Azul · 5. Jardim de Algas.
**Chefe:** Santuário do Tridente (**Tsunamar**, Leviaraia ou Caldeirax).

**Gruta das Marés (Arquipélago, 2ª; Nv.62/70/80)**
1. Enseada dos Naufrágios · 2. Piscinas de Maré · 3. Gruta de Cristal Marinho · 4. Esconderijo Pirata e Ponte de Cordas · 5. Caverna do Polvo.
**Chefe:** Trono das Marés (Tsunamar, Leviaraia ou Caldeirax).

### As 2 masmorras abertas

**Caminho das Brasas (Vulcânico)**: sai da borda do mapa pelo bioma de Lava, seguindo a estrada de braseiros. Sem tela de carregamento. 4 etapas, 1 acampamento por etapa (5 comuns + 1 líder).

| Etapa | Nome | Comuns (equipe Nv.3) | Líder | O que tem |
|---|---|---|---|---|
| 1 | Portão de Cinzas | Nv.5 | Nv.12 | Árvores mortas, ossadas, pedras de lava |
| 2 | Ruínas da Forja | Nv.8 | Nv.15 | Muros quebrados, fornalhas e bigornas |
| 3 | Rio de Lava | Nv.11 | Nv.18 | Rio de lava, só se atravessa pela ponte |
| 4 | Escadaria de Obsidiana | Nv.14 | Nv.21 | Espinhos de obsidiana, estátuas de lobos |

**Trilha Ancestral (Floresta)**: sai da borda pela Floresta, seguindo as lanternas de flor. Mesma base.

| Etapa | Nome | Comuns (equipe Nv.3) | Líder | O que tem |
|---|---|---|---|---|
| 1 | Bosque dos Cogumelos | Nv.5 | Nv.12 | Cogumelos gigantes, troncos caídos |
| 2 | Ruínas de Musgo | Nv.8 | Nv.15 | Muros e arcos com musgo, cabeça de pedra com olhos de jade |
| 3 | Lago Escondido | Nv.11 | Nv.18 | Lago com ponte de madeira, cachoeiras |
| 4 | Raízes Gigantes | Nv.14 | Nv.21 | Árvores enormes, raízes em arco, cipós |

- Ordem da luta nos acampamentos: 2 fracos → 2 médios → 1 forte → o líder. Acampamento vencido ganha outro grupo depois de 2 min.
- Chefes por nível da masmorra:

| Masmorra | Chefes | A partir do nível 5 | A partir do nível 9 |
|---|---|---|---|
| Caminho das Brasas | Magmalobo, Florinferno, Caldeirax | + Colossarapa | **Ignárion** (15%) |
| Trilha Ancestral | Florestral, Florinferno | + Mandacarão | **Silvárion** (15%) |

- A partir do nível 5, metade dos líderes vem na forma final. Perigo na Trilha: moitas de espinhos (curam Planta); no Caminho: calor, cinzas e brasas.

### Os dois lendários
- **Ignárion** (Ígneo): fogo mais forte, só a Água é forte contra ele. Efeito **Combustão** (6% da vida por segundo, impede cura). Entra em **fúria** abaixo de 50% de vida. Usa o **Calor Ígneo** (Ignição = mais dano por 5 s). Trono de Magma.
- **Silvárion** (Silvestre): planta mais forte, só Fogo e Ígneo são fortes contra ele. Efeito **Parasita** (suga 2,5% da vida a cada 0,5 s e deixa 30% mais lento). Usa a **Seiva Vital**. Santuário da Árvore-Mãe, com raízes que prendem.
- Nível do chefe lendário: equipe + 12. Só o **Cristal Supremo** captura, com chance baixa. Deixa 3 Fortes e 2 Supremos, vale o dobro de experiência e volta no próximo amanhecer.
