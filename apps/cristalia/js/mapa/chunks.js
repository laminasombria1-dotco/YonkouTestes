// =============================================================
// CHUNKS: o mapa em pedaços
// O mundo é dividido em quadrados (chunks). Só os chunks perto do jogador
// existem na memória; quando você anda, os novos são criados aos poucos
// (no máximo alguns milissegundos por quadro, para não travar) e os que
// ficaram longe são apagados.
// Cada chunk tem:
//  - o chão (triângulos coloridos pelo bioma, com "saias" nas bordas para
//    não aparecer fresta entre um chunk detalhado e um simples);
//  - água e lava (só onde o chão fica abaixo do nível);
//  - objetos (árvores, pedras, cactos...) desenhados em lote (InstancedMesh):
//    cada tipo de objeto é 1 desenho por chunk, não importa quantos tenha.
// LOD: os chunks longe têm o chão com menos triângulos e sem objetos pequenos.
// A decoração usa números aleatórios com semente: o chunk sai igual toda vez.
// =============================================================
import * as THREE from 'three';
import { CONFIG_MAPA as C, QUALIDADES } from './config.js';
import {
  SEMENTE, RAIO_MUNDO, NIVEL_AGUA, POIS, RESERVAS, LAGOA, aleatorio, semente3, ruido,
  pesosEm, idDoPeso, N_PESOS, biomaEm, lagoEm, geloEm, naEstradaReal, ESTRADA, CAMINHO_DESERTO, CALDEIRA, naBaciaAcida, FUNDO_BLOQUEIO,
} from './gerador.js';
// Água funda (onde não dá para andar, bloqueadoEm no altura.js): o fundo é bem mais escuro, para ver de longe
const FUNDO = FUNDO_BLOQUEIO;
import { alturaVertice, alturaEm, ESPACO } from './altura.js';
import { TRACADOS, REINO, S_LAGO, foraDungeons } from '../dungeon.js';
import { GELO, naTrilhaGelo } from '../biomas/lugares.js';
import { PAL_GELO, pinheiroNevado } from '../biomas/gelo.js';
import { semIndice, UNI, materialDesbota, atualizarDesbota, materialFuro } from '../biomas/comum.js';
import { variarChao, sombraDeContato, aoDoChao, aoVertical, tomDoObjeto } from './tons.js';
import { FACETA, SUP, sup, tom, cor, mancha, pontoAtual, passo, materialChao } from './solo.js';
import { criarVegetacao, UNI_VEG } from './vegetacao.js';
import { UNI_MOV, VENTO_BIOMA, comVento, aguaViva, lavaViva, eFolhagem, pesoBalanco } from './movimento.js';
import * as DT from './detalhes.js';
import * as AR from '../biomas/arquipelago.js';
import * as FL from '../biomas/floresta.js';
import * as DS from '../biomas/deserto.js';
import * as VU from '../biomas/vulcao.js';
import { G } from './grande.js'; // modo de teste ?mundo=grande (null no jogo normal)
import { objetosDoChunk, obstaculosDoChunk, quantosNoChunk } from './grande-objetos.js';
// Mundo grande: os grãos da textura de detalhe de cada bioma (areia, grama/terra, neve, rocha)
const SUP_GRANDE = { campo: [0, 1, 0, 0], raio: [0, 0, 1, 0.2], fogo: [0.1, 0.2, 0, 0.8], planta: [0, 1, 0, 0.1], agua: [0.9, 0.1, 0, 0], terra: [1, 0, 0, 0.1] };

const T = C.tamChunk, DIV = C.divisoes;

// ---------- peças e materiais (iguais para todos os chunks) ----------
const GEO = {
  tronco: new THREE.CylinderGeometry(0.18, 0.26, 1.3, 5),
  copa: new THREE.IcosahedronGeometry(1.15, 0),
  cone: new THREE.ConeGeometry(1, 1, 6),
  pedra: new THREE.DodecahedronGeometry(0.8, 0),
  cacto: new THREE.CylinderGeometry(0.3, 0.34, 1, 6),
  flor: new THREE.IcosahedronGeometry(0.14, 0),
  cristal: new THREE.OctahedronGeometry(0.5, 0),
  caixa: new THREE.BoxGeometry(1, 1, 1),
  disco: new THREE.CylinderGeometry(1, 1, 0.4, 12),
};
// as formas das melhorias dos biomas (biomas/comum.js), com o prefixo u_ (para não confundir com as de cima)
for (const [k, g] of Object.entries(UNI)) GEO['u_' + k] = g;
for (const [k, g] of Object.entries(DT.FORMAS)) GEO['u_' + k] = g; // Fase 3 (detalhes.js)
const lambert = (o) => new THREE.MeshLambertMaterial({ flatShading: true, ...o });
const MAT = {
  base: lambert({ color: '#ffffff' }), // a cor de cada objeto vem da "cor da instância"
  lava: lambert({ color: '#5a3328', emissive: '#ff5a1f', emissiveIntensity: 0.35 }),
  brilho: lambert({ color: '#fff07a', emissive: '#f7c81a', emissiveIntensity: 0.7 }),
  gelo: lambert({ color: '#cdeefa', emissive: '#5ab8e8', emissiveIntensity: 0.35 }),
  lavaViva: lambert({ color: '#ff8a3a', emissive: '#ff5a1f', emissiveIntensity: 0.9 }),
  // Floresta (o guia do Lâmina): a seiva de âmbar, os cogumelos ciano e o fungo dourado
  ambar: lambert({ color: '#e8a838', emissive: '#d99b26', emissiveIntensity: 0.55, transparent: true, opacity: 0.78 }),
  ciano: lambert({ color: '#9ff0e0', emissive: '#45c4b0', emissiveIntensity: 0.8 }),
  ouro: lambert({ color: '#f2c040', emissive: '#f2a922', emissiveIntensity: 0.55 }),
};
// tipo das peças do Forno (biomas/) -> material dos chunks
// (no chunk o enxofre e a obsidiana usam o material comum com a cor deles: 1 desenho a menos cada, por chunk)
const TIPO_MAT = { n: 'base', a: 'ambar', c: 'ciano', o: 'ouro', f: 'lavaViva', e: 'base', g: 'base', p: 'base_d', i: 'gelo' };
const TIPO_COR = { e: '#f2d84a', g: '#1c191d' };
// Etapa 0 (melhorias dos biomas): os objetos de cada chunk são JUNTADOS numa malha só por
// material (a cor de cada peça vai nos vértices). Mesmo visual, bem menos desenhos por quadro.
// Por isso cada material tem uma cópia com "cor nos vértices" (a peça sem cor fica branca = a cor do material).
const MAT_J = Object.fromEntries(Object.entries(MAT).map(([k, m]) => { const c = m.clone(); c.vertexColors = true; return [k, c]; }));
// os coqueiros do Arquipélago: cada um fica transparente sozinho quando tampa a câmera (biomas/comum.js)
MAT_J.base_d = materialDesbota(MAT_J.base);
// árvores, pedras e o resto: ficam meio transparentes quando tampam o jogador (o chão fica de fora)
for (const [k, m] of [...Object.entries(MAT), ...Object.entries(MAT_J)]) if (k !== 'base_d') materialFuro(m);
// Fase 4 gráfica: as copas, palmeiras e arbustos balançam com o vento (movimento.js; o atributo "balanco" vem do criarObjetos)
comVento(MAT_J.base); comVento(MAT_J.base_d);
// o gelo do Gelo (lagos e rios congelados): o ciano do guia
const GELO_LAGO = ['#4a89aa', '#5596b6', '#3f7d9e', '#6aaac8', '#4a89aa'];
const GELO_RIO = ['#5596b6', '#6aaac8', '#4a89aa', '#8fc4dc'];
// A água tem a cor nos vértices (espuma na margem > rasa clara > funda escura: veja PAL_AGUA e criarLiquidos); a cor do material é só o fundo.
const MAT_AGUA = lambert({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.82 });
const MAT_AGUA_ARQ = lambert({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.55, emissive: '#0a4a5a', emissiveIntensity: 0.25 }); // o mar do Arquipélago: turquesa e transparente
const MAT_ACIDO = lambert({ color: '#b8f060', emissive: '#8ce62e', emissiveIntensity: 0.85 }); // os lagos de ácido do Vulcânico
const MAT_AGUA_OASIS = lambert({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.85, emissive: '#0a3a36', emissiveIntensity: 0.35 }); // o oásis do Deserto: turquesa
const MAT_AGUA_FLORESTA = lambert({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.9, emissive: '#0a1a1e', emissiveIntensity: 0.3 }); // água escura de tanino
// espuma (na margem), rasa e funda de cada água. Quanto mais fundo o chão debaixo, mais escura e azul
const PAL_AGUA = {
  agua: ['#dff8ff', '#7fe3f2', '#2f8fd0'],
  floresta: ['#8fb5a8', '#3f6a70', '#1d3a46'],
  oasis: ['#d8fff0', '#5fd8c0', '#1f8f9a'],
  arq: ['#f0ffff', '#7ff0e0', '#1f9fc0'],
};
for (const k of Object.keys(PAL_AGUA)) PAL_AGUA[k] = PAL_AGUA[k].map((h) => new THREE.Color(h));
const MAT_LAVA = lambert({ color: '#ff7a2a', emissive: '#ff4a10', emissiveIntensity: 0.85 });
// Fase 4 gráfica: a água se mexe (ondinhas, brilho do sol, espuma da margem) e a lava e o ácido correm (movimento.js)
aguaViva(MAT_AGUA); aguaViva(MAT_AGUA_FLORESTA); aguaViva(MAT_AGUA_OASIS); aguaViva(MAT_AGUA_ARQ, 'arq');
lavaViva(MAT_LAVA); lavaViva(MAT_ACIDO, true);

// ---------- cores ----------
const PALETA = {
  campo: ['#8bd65e', '#7fcb55', '#95dc68'],
  planta: ['#4ea64a', '#5cb553', '#469c43'],
  terra: ['#e3c58a', '#d9b87a', '#ecd096'],
  raio: ['#f4f8fc', '#e8f0f8', '#dde8f3'],
  fogo: ['#4a3530', '#3e2c28', '#56403a'],
  agua: ['#e3cc8e', '#dbc386', '#e6d196'], // ilhas do Arquipélago: areia
};
const ENCOSTA = {
  campo: ['#9a9a88', '#8a8f7a'],
  planta: ['#6f7a5e', '#7d836e'],
  terra: ['#c27a4e', '#b06a42', '#cf8a5a'],
  raio: ['#8fa0b8', '#7d8ea8', '#9aabc2'],
  fogo: ['#2e2220', '#3a2a26'],
  agua: ['#c9b27a', '#b8a06a', '#8a8f7a'],
};
const BORDA = {
  campo: ['#8fa27a', '#9aae84'], planta: ['#3f6a3a', '#4a7a44'], terra: ['#c9a06a', '#b8905a'],
  raio: ['#c8d6e6', '#b4c4d8'], fogo: ['#7a5a44', '#6a4a3a'], agua: ['#d9c487', '#cbb67a'],
};
const COR = {
  copa: { campo: ['#5fbf4a', '#6fcf5a', '#5fbf4a', '#6fcf5a', '#ffb3d1'], planta: ['#3f8f3a', '#4ea64a', '#2f7a3a'] },
  pedra: { campo: ['#a8a8b4', '#b9b5aa'], planta: ['#9aa39a', '#8a948a'], terra: ['#d4a46a', '#c98f5a', '#b8804e'], raio: ['#cfe6f2', '#b8d4e6', '#dfeef8'], fogo: ['#4a3530', '#3a2a26'], agua: ['#b9b5aa', '#a8a89a', '#d4c4a0'] },
  flor: ['#ff7eb6', '#ffd23f', '#ffffff', '#b58cff'],
};
const c3 = new THREE.Color();
const passoSuave = passo;
const sorteio = (rng, lista) => lista[Math.floor(rng() * lista.length)];
const IDS_PESOS = Array.from({ length: N_PESOS }, (_, i) => idDoPeso(i)); // o bioma de cada posição da lista de pesos
// Fase 3 (o chão): contas reaproveitadas, para não criar objetos a cada ponto
const W_SOLO = new Float32Array(N_PESOS), SUP_ACC = [0, 0, 0, 0], COR_ACC = new THREE.Color(), CS = new THREE.Color(), CS2 = new THREE.Color();
// Areia e terra molhadas: escurecem perto da linha da água (a margem fica mais natural)
const molhado = (c, y) => { const k = 1 - passo(NIVEL_AGUA + 0.85, NIVEL_AGUA + 0.05, y) * 0.28; return c.multiplyScalar(k); };

export class Chunks {
  constructor(mundo, qualidade) {
    this.m = mundo;
    this.grupo = new THREE.Group();
    this.grupo.name = 'chunks';
    mundo.cena.add(this.grupo);
    this.mapa = new Map();     // chunks carregados
    this.fila = [];            // chunks esperando para serem criados
    this.centro = null;
    this.liquidos = [];        // malhas de água e lava (para balançar)
    this.stats = { gerados: 0, apagados: 0, msMax: 0, msTotal: 0 };
    // Plano 6 (diagnóstico da exploração): só MEDE, não muda nada. Tempo de cada fase da criação de um chunk, por tipo
    // (floresta, rio, floresta+rio, outro; "longe" = detalhe baixo), quantos foram criados de novo e o custo de apagar.
    this.diag = { porTipo: {}, vistos: new Set(), regerados: 0, trocasLod: 0, msRegerados: 0, msApagar: 0, nApagar: 0, msAtualizar: 0, msAnimar: 0 };
    this.vegetacao = true;     // a grama 3D (o GM e os testes podem desligar para comparar)
    this.definirQualidade(qualidade);
  }

  definirQualidade(q) {
    this.nomeQ = QUALIDADES[q] ? q : 'medio';
    this.q = QUALIDADES[this.nomeQ];
    if (this.q.vegetacao) UNI_VEG.uFade.value.set(...this.q.vegetacao.fade);
    UNI_MOV.uAnim.value = this.q.movimento?.agua ? 1 : 0; // Fase 4: no Fraco a água fica parada
    UNI_MOV.uVento.value = this.q.movimento?.vento ?? 0;
    if (this.mapa.size) this.recarregar();
  }
  // Apaga tudo e cria de novo (ao trocar a qualidade)
  recarregar() {
    for (const ch of [...this.mapa.values()]) this.descarregar(ch);
    this.centro = null;
    this.fila = [];
  }

  // Diagnóstico: onde o jogador está, pelos chunks de detalhe total em volta (3 x 3): floresta, rio, floresta+rio ou outro.
  // "Rio" = os rios e lagos de água doce (não conta o mar do Arquipélago, a lava, o ácido nem o gelo).
  cenarioEm(x, z) {
    const pcx = Math.floor(x / T), pcz = Math.floor(z / T);
    let flo = false, rio = false;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const ch = this.mapa.get(this.chave(pcx + dx, pcz + dz));
      if (!ch || ch.lod !== 0) continue;
      if (ch.flo) flo = true;
      if (ch.rio) rio = true;
    }
    return flo ? (rio ? 'floresta+rio' : 'floresta') : rio ? 'rio' : 'outro';
  }

  chave(cx, cz) { return (cx + 512) * 1024 + (cz + 512); }
  // O chunk faz parte do mundo? (o mapa redondo, a borda e as dungeons)
  existe(cx, cz) {
    const x = (cx + 0.5) * T, z = (cz + 0.5) * T;
    if (G) return Math.abs(x) < G.L / 2 && Math.abs(z) < G.L / 2; // o mapa grande é um quadrado (o mar vai até a borda)
    return Math.hypot(x, z) < RAIO_MUNDO + 34 || foraDungeons(x, z) < 34;
  }
  carregado(x, z) {
    const ch = this.mapa.get(this.chave(Math.floor(x / T), Math.floor(z / T)));
    return !!ch && ch.lod >= 0;
  }
  get raioCarregado() { return this.q.raioChunks * T; }

  // ---------- quadro a quadro ----------
  atualizar(x, z) {
    const tA = performance.now();
    this.atualizarSemMedir(x, z);
    this.diag.msAtualizar = performance.now() - tA; // o custo do quadro com a criação dos chunks (medidor)
  }
  atualizarSemMedir(x, z) {
    const pcx = Math.floor(x / T), pcz = Math.floor(z / T);
    if (!this.centro || this.centro.cx !== pcx || this.centro.cz !== pcz) this.replanejar(pcx, pcz);
    // teleporte: o chão em volta do jogador precisa existir já
    if (!this.carregado(x, z)) this.gerarAgora(pcx, pcz, 1);
    this.processarFila();
  }

  // Decide quais chunks devem existir (e com que detalhe) em volta do jogador
  replanejar(pcx, pcz) {
    this.centro = { cx: pcx, cz: pcz };
    const r = this.q.raioChunks, quer = new Map();
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > r + 0.5) continue;
      const cx = pcx + dx, cz = pcz + dz;
      if (!this.existe(cx, cz)) continue;
      quer.set(this.chave(cx, cz), { cx, cz, d, lod: Math.max(Math.abs(dx), Math.abs(dz)) <= this.q.detalhe ? 0 : 1 });
    }
    // os que ficaram longe (com 1 chunk de folga, para não ficar criando e apagando na beirada)
    for (const ch of [...this.mapa.values()]) {
      if (!quer.has(this.chave(ch.cx, ch.cz)) && Math.hypot(ch.cx - pcx, ch.cz - pcz) > r + 1.5) this.descarregar(ch);
    }
    this.fila = [...quer.values()]
      .filter((w) => this.mapa.get(this.chave(w.cx, w.cz))?.lod !== w.lod)
      .sort((a, b) => a.d - b.d);
  }

  processarFila() {
    const t0 = performance.now();
    let n = 0;
    while (this.fila.length && (n === 0 || performance.now() - t0 < C.orcamentoMs)) {
      const w = this.fila.shift();
      this.gerar(w.cx, w.cz, w.lod);
      n++;
    }
  }

  gerarAgora(pcx, pcz, raio) {
    for (let dx = -raio; dx <= raio; dx++) for (let dz = -raio; dz <= raio; dz++) {
      const cx = pcx + dx, cz = pcz + dz;
      if (!this.existe(cx, cz) || this.mapa.get(this.chave(cx, cz))?.lod === 0) continue;
      this.gerar(cx, cz, 0);
      this.fila = this.fila.filter((w) => w.cx !== cx || w.cz !== cz);
    }
  }

  // Cria na hora todos os chunks em volta (ao abrir o jogo, ao continuar, no teleporte do GM)
  carregarTudoPerto(x, z) {
    this.centro = null;
    this.replanejar(Math.floor(x / T), Math.floor(z / T));
    while (this.fila.length) { const w = this.fila.shift(); this.gerar(w.cx, w.cz, w.lod); }
  }

  // Só para testes: carrega o mundo inteiro (simplificado), para ver de cima
  carregarMundoTodo() {
    const n = Math.ceil((RAIO_MUNDO + 160) / T);
    for (let cx = -n; cx <= n; cx++) for (let cz = -n; cz <= n; cz++) {
      if (this.existe(cx, cz) && !this.mapa.has(this.chave(cx, cz))) this.gerar(cx, cz, 1);
    }
    this.centro = { cx: 9999, cz: 9999 }; // não apaga nada até o jogador andar
  }

  // ---------- criar e apagar um chunk ----------
  gerar(cx, cz, lod) {
    const t0 = performance.now();
    const k = this.chave(cx, cz);
    let ch = this.mapa.get(k), nova = false;
    if (!ch) {
      nova = true;
      ch = { cx, cz, lod: -1, malhas: [], dados: this.decorar(cx, cz) };
      this.mapa.set(k, ch);
      for (const o of ch.dados.obst) this.m.grade.add(o);
    }
    const t1 = performance.now();
    this.limpar(ch);
    ch.lod = lod;
    ch.nTufos = 0;
    this.criarChao(ch);
    const t2 = performance.now(), nChao = ch.malhas.length;
    this.criarLiquidos(ch);
    const t3 = performance.now(), nLiq = ch.malhas.length;
    this.criarObjetos(ch);
    const t4 = performance.now(), nObj = ch.malhas.length;
    if (ch.lod === 0 && this.vegetacao) { // Fase 2 gráfica: grama, flores e arbustos (só no detalhe total)
      const v = criarVegetacao(ch, this.q.vegetacao, this.oclusoresDo(ch), this.m);
      if (v) { this.adicionar(ch, v); ch.nTufos = v.userData.tufos; }
    }
    const t5 = performance.now(), ms = t5 - t0;
    this.stats.gerados++;
    this.stats.msTotal += ms;
    this.stats.msMax = Math.max(this.stats.msMax, ms);
    this.medirGeracao(ch, k, ms, nova, [t1 - t0, t2 - t1, t3 - t2, t4 - t3, t5 - t4], [nChao, nLiq, nObj]);
  }

  // Diagnóstico: guarda o custo deste chunk (por tipo) para o relatório do medidor. Não muda o chunk.
  medirGeracao(ch, k, ms, nova, fases, cortes) {
    const D = this.diag, tris = (de, ate) => { let n = 0; for (let i = de; i < ate; i++) { const g = ch.malhas[i].geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } return n; };
    const x = (ch.cx + 0.5) * T, z = (ch.cz + 0.5) * T;
    ch.flo = biomaEm(x, z) === 'planta';
    ch.tipo = (ch.flo ? (ch.rio ? 'floresta+rio' : 'floresta') : ch.rio ? 'rio' : 'outro') + (ch.lod ? ' (longe)' : '');
    ch.tris = tris(0, ch.malhas.length);
    const regerado = nova && D.vistos.has(k); // criado de novo depois de ter sido apagado (refaz também a lista de objetos)
    D.vistos.add(k);
    if (regerado) { D.regerados++; D.msRegerados += ms; }
    if (!nova) D.trocasLod++; // o mesmo chunk refeito com outro nível de detalhe (perto/longe)
    const e = D.porTipo[ch.tipo] || (D.porTipo[ch.tipo] = { n: 0, ms: 0, max: 0, f: [0, 0, 0, 0, 0], trisChao: 0, trisAgua: 0, trisObj: 0, objs: 0, tufos: 0, regerados: 0, lento: null });
    e.n++; e.ms += ms; if (regerado) e.regerados++;
    for (let i = 0; i < 5; i++) e.f[i] += fases[i];
    e.trisChao += tris(0, cortes[0]); e.trisAgua += tris(cortes[0], cortes[1]); e.trisObj += tris(cortes[1], cortes[2]);
    e.objs += ch.lod ? 0 : ch.dados.recs.length; e.tufos += ch.nTufos || 0;
    if (ms > e.max) { e.max = ms; e.lento = { cx: ch.cx, cz: ch.cz, ms, f: fases.slice(), objs: ch.dados.recs.length, tris: ch.tris, regerado }; }
  }

  limpar(ch) {
    for (const m of ch.malhas) {
      this.grupo.remove(m);
      m.geometry.dispose(); // (cada chunk tem a sua malha: os objetos foram juntados)
    }
    if (ch.liquidos) this.liquidos = this.liquidos.filter((m) => !ch.liquidos.includes(m));
    ch.malhas = [];
    ch.liquidos = [];
  }

  descarregar(ch) {
    const tD = performance.now();
    this.limpar(ch);
    for (const o of ch.dados.obst) this.m.grade.remover(o);
    this.mapa.delete(this.chave(ch.cx, ch.cz));
    this.stats.apagados++;
    this.diag.msApagar += performance.now() - tD; this.diag.nApagar++;
  }

  adicionar(ch, malha) {
    malha.matrixAutoUpdate = false;
    malha.updateMatrix();
    this.grupo.add(malha);
    ch.malhas.push(malha);
  }

  // ---------- chão ----------
  // Fase 3 gráfica (solo.js): a cor e a luz são calculadas em cada PONTO da grade (não mais um sorteio por triângulo):
  // os triângulos vizinhos dividem os pontos, então o chão muda de cor aos poucos (sem xadrez) e sem emenda entre chunks.
  // Os triângulos continuam os mesmos (o relevo e a colisão não mudam); a luz mistura a face (low poly) com o relevo (FACETA).
  criarChao(ch) {
    const passo = ch.lod ? DIV / C.divisoesLonge : 1, n = DIV / passo, N1 = n + 1;
    const i0 = ch.cx * DIV, j0 = ch.cz * DIV, E = ESPACO;
    const nivelSolo = ch.lod ? 0 : this.q.solo || 0; // a textura de detalhe só perto (longe ela já sumiu)
    const nTri = n * n * 2 + 4 * n * 4;
    const pos = new Float32Array(nTri * 9), cor = new Float32Array(nTri * 9), nor = new Float32Array(nTri * 9);
    const sp = nivelSolo ? new Float32Array(nTri * 12) : null;
    const oclusores = this.oclusoresDo(ch);
    const h = (i, j) => alturaVertice(i, j);
    // 1) cada ponto da grade: cor (com a variação e a sombra de contato da Fase 1), normal suave e os grãos
    const GC = new Float32Array(N1 * N1 * 3), GN = new Float32Array(N1 * N1 * 3), GS = new Float32Array(N1 * N1 * 4);
    const cv = new THREE.Color();
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) {
      const i = i0 + a * passo, j = j0 + b * passo, x = i * E, z = j * E, y = h(i, j);
      let nx = -(h(i + 1, j) - h(i - 1, j)) / (2 * E), nz = -(h(i, j + 1) - h(i, j - 1)) / (2 * E);
      const l = Math.hypot(nx, 1, nz); nx /= l; nz /= l;
      const g = a * N1 + b;
      GN[g * 3] = nx; GN[g * 3 + 1] = 1 / l; GN[g * 3 + 2] = nz;
      cv.copy(this.corDoSolo(x, z, y, 1 / l));
      variarChao(cv, x, y, z);
      const sh = oclusores.length ? sombraDeContato(oclusores, x, z) : 1;
      GC[g * 3] = cv.r * sh; GC[g * 3 + 1] = cv.g * sh; GC[g * 3 + 2] = cv.b * sh;
      for (let k = 0; k < 4; k++) GS[g * 4 + k] = SUP[k];
    }
    // 2) os triângulos (a normal de cada ponta mistura a face com a normal suave do ponto)
    let o = 0;
    const fn = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    const tri = (ga, gb, gc) => {
      for (let k = 0; k < 3; k++) {
        const g = k === 0 ? ga : k === 1 ? gb : gc, a = Math.floor(g / N1), b = g % N1;
        pos[o + k * 3] = (i0 + a * passo) * E; pos[o + k * 3 + 1] = h(i0 + a * passo, j0 + b * passo); pos[o + k * 3 + 2] = (j0 + b * passo) * E;
      }
      u.set(pos[o + 3] - pos[o], pos[o + 4] - pos[o + 1], pos[o + 5] - pos[o + 2]);
      w.set(pos[o + 6] - pos[o], pos[o + 7] - pos[o + 1], pos[o + 8] - pos[o + 2]);
      fn.crossVectors(u, w).normalize();
      for (let k = 0; k < 3; k++) {
        const g = k === 0 ? ga : k === 1 ? gb : gc, q = o + k * 3;
        cor[q] = GC[g * 3]; cor[q + 1] = GC[g * 3 + 1]; cor[q + 2] = GC[g * 3 + 2];
        u.set(GN[g * 3], GN[g * 3 + 1], GN[g * 3 + 2]).multiplyScalar(1 - FACETA).addScaledVector(fn, FACETA).normalize();
        nor[q] = u.x; nor[q + 1] = u.y; nor[q + 2] = u.z;
        if (sp) for (let c = 0; c < 4; c++) sp[(o / 3 + k) * 4 + c] = GS[g * 4 + c];
      }
      o += 9;
    };
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const g00 = a * N1 + b, g10 = (a + 1) * N1 + b, g01 = a * N1 + b + 1, g11 = (a + 1) * N1 + b + 1;
      tri(g00, g01, g10);
      tri(g10, g01, g11);
    }
    // saias: paredes curtas para baixo em volta do chunk (tapam frestas entre chunks com detalhes diferentes). Uma cor só.
    const corSaia = this.corDoSolo((i0 + DIV / 2) * E, (j0 + DIV / 2) * E, h(i0 + DIV / 2, j0 + DIV / 2), 0.3).clone().multiplyScalar(0.8);
    const tri2 = (ax, ay, az, bx, by, bz, qx, qy, qz) => {
      pos[o] = ax; pos[o + 1] = ay; pos[o + 2] = az; pos[o + 3] = bx; pos[o + 4] = by; pos[o + 5] = bz; pos[o + 6] = qx; pos[o + 7] = qy; pos[o + 8] = qz;
      u.set(bx - ax, by - ay, bz - az); w.set(qx - ax, qy - ay, qz - az); fn.crossVectors(u, w).normalize();
      for (let k = 0; k < 3; k++) { cor[o + k * 3] = corSaia.r; cor[o + k * 3 + 1] = corSaia.g; cor[o + k * 3 + 2] = corSaia.b; nor[o + k * 3] = fn.x; nor[o + k * 3 + 1] = fn.y; nor[o + k * 3 + 2] = fn.z; }
      o += 9;
    };
    const saia = (xa, za, ha, xb, zb, hb) => {
      const y = Math.min(ha, hb) - 3;
      tri2(xa, ha, za, xb, hb, zb, xa, y, za); tri2(xb, hb, zb, xb, y, zb, xa, y, za);
      tri2(xa, ha, za, xa, y, za, xb, hb, zb); tri2(xb, hb, zb, xa, y, za, xb, y, zb);
    };
    for (let a = 0; a < n; a++) {
      const ia = i0 + a * passo, ib = ia + passo, ja = j0 + a * passo, jb = ja + passo;
      saia(ia * E, j0 * E, h(ia, j0), ib * E, j0 * E, h(ib, j0));
      saia(ia * E, (j0 + DIV) * E, h(ia, j0 + DIV), ib * E, (j0 + DIV) * E, h(ib, j0 + DIV));
      saia(i0 * E, ja * E, h(i0, ja), i0 * E, jb * E, h(i0, jb));
      saia((i0 + DIV) * E, ja * E, h(i0 + DIV, ja), (i0 + DIV) * E, jb * E, h(i0 + DIV, jb));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (sp) g.setAttribute('sup', new THREE.BufferAttribute(sp, 4));
    g.computeBoundingSphere();
    this.adicionar(ch, new THREE.Mesh(g, materialChao(nivelSolo)));
  }

  // As árvores, pedras e cactos do chunk que fazem sombra de contato no chão (e na vegetação)
  oclusoresDo(ch) {
    const oclusores = [];
    for (const r of ch.dados.recs) {
      if ((r.p && ch.lod > 0) || (r.m !== 'base' && r.m !== 'base_d')) continue;
      const e = Math.max(r.sx, r.sz);
      if (r.t === 'tronco') oclusores.push({ x: r.x, z: r.z, r: 1.5 * e, f: 0.16 });
      else if (r.t === 'copa') oclusores.push({ x: r.x, z: r.z, r: 1.15 * e, f: 0.12 });
      else if (r.t === 'cone') oclusores.push({ x: r.x, z: r.z, r: e, f: 0.12 });
      else if (r.t === 'pedra') oclusores.push({ x: r.x, z: r.z, r: 1.2 * e, f: 0.2 });
      else if (r.t === 'cacto') oclusores.push({ x: r.x, z: r.z, r: 1.1 * e, f: 0.12 });
    }
    return oclusores;
  }

  // A cor do chão num PONTO da grade (Fase 3: solo.js). Devolve um THREE.Color (temporário: copie logo) e deixa em SUP
  // quanto este ponto quer de cada grão da textura de detalhe. Nada de sorteio: só posição + semente.
  corDoSolo(x, z, y, inc) {
    pontoAtual(x, z);
    if (G) return this.corDoSoloGrande(x, z);
    const esp = this.corEspecial(x, z, y);
    if (esp) return esp;
    // os biomas do ponto. Na fronteira as cores se MISTURAM (antes cada triângulo sorteava um bioma: ficava pontilhado),
    // e um ruído deixa a borda irregular, como na natureza
    const P = pesosEm(x, z);
    let soma = 0, im = 0;
    for (let i = 0; i < N_PESOS; i++) {
      let w = P[i];
      if (w > 0.001 && w < 0.999) w = passo(0.12, 0.88, w + 0.3 * ruido(x / 13, z / 13, 0x51a + i * 17) + 0.1 * ruido(x / 3.7, z / 3.7, 0x77 + i));
      W_SOLO[i] = w; soma += w;
      if (P[i] > P[im]) im = i;
    }
    if (soma < 1e-4) { W_SOLO.fill(0); W_SOLO[im] = soma = 1; }
    COR_ACC.setRGB(0, 0, 0); SUP_ACC.fill(0);
    let usado = 0;
    for (let i = 0; i < N_PESOS; i++) {
      const w = W_SOLO[i] / soma;
      if (w < 0.02) continue;
      const c = this.corDoBioma(IDS_PESOS[i], x, z, y, inc);
      COR_ACC.r += c.r * w; COR_ACC.g += c.g * w; COR_ACC.b += c.b * w;
      for (let k = 0; k < 4; k++) SUP_ACC[k] += SUP[k] * w;
      usado += w;
    }
    COR_ACC.multiplyScalar(1 / usado);
    sup(SUP_ACC[0] / usado, SUP_ACC[1] / usado, SUP_ACC[2] / usado, SUP_ACC[3] / usado);
    return COR_ACC;
  }

  // Mundo grande: a cor pintada no Blender (cores.bin) e os grãos pela mistura dos biomas
  corDoSoloGrande(x, z) {
    G.cor(x, z, COR_ACC);
    const P = pesosEm(x, z); SUP_ACC.fill(0);
    for (let i = 0; i < N_PESOS; i++) { if (P[i] < 0.01) continue; const s = SUP_GRANDE[IDS_PESOS[i]]; for (let k = 0; k < 4; k++) SUP_ACC[k] += s[k] * P[i]; }
    const sf = G.superficie(x, z);
    if (sf === 9) sup(0.2, 0.2, 0, 0.9); // estrada de pedra
    else if (sf !== 0) sup(0.2, 0, 0, 0); // fundo de água, lava, gelo: quase liso
    else sup(SUP_ACC[0], SUP_ACC[1], SUP_ACC[2], SUP_ACC[3]);
    return COR_ACC;
  }

  // Lugares com chão próprio (não misturam com o bioma): Reino, dungeons antigas, Estrada Real, o lago escondido
  corEspecial(x, z, y) {
    if (REINO.perto(x, z)) { sup(0, 0.8, 0, 0); return tom(['#76b452', '#7fbf5a', '#86c45e']); }
    const tr = TRACADOS.find((t) => t !== REINO && t.local(x, z).s > t.sMin + 8 && t.fora(x, z) < 8);
    if (tr?.id === 'brasas') {
      sup(0, 0.3, 0, 0.8);
      const fd = tr.fora(x, z);
      return fd > 2 ? tom(['#3a2a26', '#2e2220']) : (mancha(1.5) > 0.86 ? cor('#c8461a') : tom(['#5a3a30', '#6b4535', '#4d3229']));
    }
    if (tr) {
      sup(0, 1, 0, 0);
      const fd = tr.fora(x, z), lp = tr.local(x, z);
      if (fd > 2) return tom(['#1f4a2a', '#26522e', '#1a4024']);
      if (Math.abs(lp.s - S_LAGO) < 4.2 && Math.abs(lp.lat) > 2.6) return cor('#2a6a6a');
      return mancha(2) > 0.82 ? cor('#6a5236') : tom(['#3f7a3a', '#4a8a40', '#36703a', '#2f6a34']);
    }
    { const e = naEstradaReal(x, z); if (e.dentro && e.lat < ESTRADA.largura + 0.4) { sup(0, 0.2, 0, 0.9); return tom(['#9c9484', '#a8a090', '#8e877a'], 0.4); } } // pedras do calçamento
    const dl = Math.hypot(x - LAGOA.x, z - LAGOA.z);
    if (dl < LAGOA.r + 1) { sup(0, 0, 0, 0); return cor('#3a8a8a'); }
    if (dl < LAGOA.r + 5) { sup(0, 1, 0, 0); return tom(['#5a8a3a', '#6a9a4a']); }
    return null;
  }

  // A cor de UM bioma neste ponto (a mistura é feita em corDoSolo)
  corDoBioma(id, x, z, y, inc) {
    if (Math.hypot(x, z) > RAIO_MUNDO - 4) { sup(0, 0.5, 0, 0.5); return tom(BORDA[id]); }
    if (id === 'raio') return geloEm(x, z) ? (sup(0, 0, 0.25, 0), tom(GELO_LAGO)) : this.corDoGelo(x, z, y, inc); // lago congelado: o gelo ciano do guia
    if (id === 'planta') return this.corDaFloresta(x, z, y, inc);
    if (id === 'terra') return this.corDoDeserto(x, z, y, inc);
    if (id === 'fogo') return this.corDoVulcao(x, z, y, inc);
    if (id === 'agua') return this.corDoArquipelago(x, z, y, inc);
    // campo (a beirada do Reino)
    sup(0, 1, 0, 0);
    if (y < NIVEL_AGUA - 0.15) return cor(y < FUNDO ? '#1f4f70' : '#4f9fb8');
    if (y < NIVEL_AGUA + 0.45) { sup(0.8, 0.2, 0, 0); return tom(['#e2cd90', '#ecd9a0']); }
    if (inc < 0.72) { sup(0, 0.4, 0, 0.8); return tom(ENCOSTA.campo); }
    return molhado(tom(PALETA.campo), y);
  }

  // O chão do Gelo (a paleta do guia do Lâmina): neve clara no plano, azul-ardósia nas
  // ladeiras, rocha escura nos paredões, rios congelados, a trilha batida e o acampamento.
  // Fase 3: as faixas se misturam pela inclinação e a beira dos lagos congelados ganha geada.
  corDoGelo(x, z, y, inc) {
    if (y < NIVEL_AGUA + 0.1) { sup(0, 0, 0.3, 0); return tom(GELO_RIO); }                 // rio congelado
    const lt = naTrilhaGelo(x, z);
    if (lt < 1.7) { sup(0, 0.4, 0.6, 0); return tom(['#aab8c8', '#b3c0cf', '#a2b1c2']); }   // neve batida
    if (lt < 2.7) { sup(0, 0.8, 0.3, 0); return mancha(1.2) < 0.6 ? tom(['#7d746a', '#8a8076', '#6e665e']) : cor('#aab8c8'); } // lama nas bordas
    if (Math.hypot(x - GELO.acamp.x, z - GELO.acamp.z) < 10) { sup(0, 0.3, 0.8, 0); return tom(['#cfdae5', '#c3cfdb', '#dbe4ee']); }
    // da rocha (paredão) para a neve (plano), aos poucos
    const rocha = 1 - passo(0.4, 0.58, inc), ard = (1 - passo(0.6, 0.8, inc)) - rocha;
    const c = CS.copy(tom([PAL_GELO.neve, PAL_GELO.neve2, '#f2f7fc', '#e8f0f8'], 1.4));
    if (ard > 0) c.lerp(tom([PAL_GELO.sombra, '#9bb3cb', '#c9d8e6']), ard);
    if (rocha > 0) c.lerp(tom([PAL_GELO.rocha, PAL_GELO.rocha2, '#404c5a']), rocha);
    sup(0, 0, 1 - rocha, rocha);
    // geada azul-clara em volta dos lagos congelados (a transição neve > gelo)
    if (rocha < 0.5 && y < NIVEL_AGUA + 2 && (geloEm(x + 2.6, z) || geloEm(x - 2.6, z) || geloEm(x, z + 2.6) || geloEm(x, z - 2.6))) c.lerp(cor('#bfe0f0'), 0.55);
    return c;
  }

  // O chão da Floresta (a paleta do guia): musgo profundo, folhas caídas, ardósia nas
  // ladeiras, lama nas margens e o fundo escuro de tanino dos rios. Fase 3: manchas de terra batida.
  corDaFloresta(x, z, y, inc) {
    if (y < FUNDO) { sup(0, 0, 0, 0); return tom(['#121f25', '#0f1b21', '#16242b']); }            // funda: não dá para andar
    if (y < NIVEL_AGUA - 0.15) { sup(0.3, 0.3, 0, 0); return tom(['#2b4652', '#24404a', '#30505a']); }
    if (y < NIVEL_AGUA + 0.4) { sup(0.3, 0.8, 0, 0); return tom(['#3a3a2a', '#2f3a2c', '#45402c']); }
    const rocha = 1 - passo(0.52, 0.66, inc), enc = (1 - passo(0.74, 0.86, inc)) - rocha;
    const c = CS.copy(tom(['#2c5a40', '#335f45', '#26503a', '#2f5a3c', '#3a6a44']));
    const terra = passo(0.7, 0.86, mancha(9, 3)) * (1 - rocha);          // clareiras de terra e folhas caídas
    if (terra > 0) c.lerp(tom(['#4a3e2a', '#55472e', '#4a4a2a']), terra * 0.75);
    if (enc > 0) c.lerp(tom(['#2a4a3a', '#33503c', '#3a4a32']), enc);
    if (rocha > 0) c.lerp(tom(['#7a8489', '#6a7479', '#5f696e']), rocha);
    sup(0, 1 - rocha, 0, rocha);
    return molhado(c, y);
  }

  // O chão do Deserto (a paleta do guia "Areias de Djeser-Ra"): areia dourada ao sol, terracota nas
  // sombras das dunas, arenito em camadas nos cânions, lajes no caminho, calcário no planalto e o oásis
  corDoDeserto(x, z, y, inc) {
    const O = DS.OASIS;
    if (O) {
      const d = Math.hypot(x - O.x, z - O.z);
      if (d < O.r + 0.5) { sup(0.4, 0, 0, 0); return y < FUNDO ? tom(['#1d6a64', '#1a625c']) : tom(['#3ab5a8', '#34a89c', '#44c0b2']); }
      if (d < O.r + 4) { sup(0, 1, 0, 0); return mancha(1) > 0.85 ? cor('#e8e4d4') : tom(['#4a5a3a', '#5a6a3e', '#56663c']); }
    }
    if (y < NIVEL_AGUA + 0.3) { sup(0.6, 0.4, 0, 0); return tom(['#9e5a38', '#8a4e32']); }
    const C = CAMINHO_DESERTO, ao = x * C.dir.x + z * C.dir.z, l = x * C.lat.x + z * C.lat.z;
    if (ao > C.ao0 + 8 && ao < C.ao1 - 8 && Math.abs(l - C.lado) < 3.2 && mancha(0.9) < 0.85) { sup(0.3, 0, 0, 0.8); return tom(['#cfc3a8', '#bfb39a', '#d9cdb2', '#c4b898'], 0.4); } // lajes da estrada
    if (Math.hypot(ao - C.planalto.ao, (l - C.planalto.lado) * 0.7) < C.planalto.r - 12) { sup(0.4, 0, 0, 0.6); return tom(['#d9c7a3', '#cdbb94', '#e0cfaa']); } // planalto calcário
    // areia ao sol > sombra das dunas > arenito em camadas (nos cânions), aos poucos
    const rocha = 1 - passo(0.62, 0.76, inc), sombra = (1 - passo(0.8, 0.92, inc)) - rocha;
    const c = CS.copy(tom(['#e8c170', '#e2b964', '#edc97c', '#dfb35e'], 1.6));
    if (sombra > 0) c.lerp(tom(['#c9934e', '#b8834a']), sombra);
    if (rocha > 0) c.lerp(CS2.copy(cor('#9e5a38')).lerp(cor('#b8714a'), 0.5 + 0.5 * Math.sin(y * 4.1)), rocha); // camadas do arenito
    sup(1 - rocha, 0, 0, rocha);
    return c;
  }

  // O chão do Vulcânico (a paleta do guia "Caldeira de Ignis-Vael"): basalto escuro, borda da lava
  // incandescente, o enxofre em volta do ácido, as lajes da trilha e os campos de cinzas.
  // Fase 3: o chão perto da lava esquenta (tons de brasa); a trilha continua escura e fácil de ler.
  corDoVulcao(x, z, y, inc) {
    if (y < NIVEL_AGUA + 0.05) { sup(0, 0, 0, 0.5); return cor(naBaciaAcida(x, z) ? '#4a7a1a' : '#3a1a12'); }
    if (y < NIVEL_AGUA + 0.6) { sup(0, 0, 0, 0.8); return naBaciaAcida(x, z) ? cor('#c8b02a') : tom(['#ff5e1a', '#c8461a', '#2a1a16'], 0.5); }
    const C = CALDEIRA, ao = x * C.dir.x + z * C.dir.z, l = x * C.lat.x + z * C.lat.z, A = C.acido;
    const da = Math.hypot((ao - A.ao) / A.rx, (l - A.lado) / A.rz);
    if (da < 1.25) { sup(0.3, 0.3, 0, 0.5); return da < 1.05 && mancha(1.3) > 0.75 ? cor('#d8c02a') : tom(['#2a2e22', '#33362a', '#c8b02a', '#2a2e22'], 0.6); } // enxofre
    if (ao > C.trilha[0] + 4 && ao < C.trilha[1] - 2 && Math.abs(l) < 3.4) { sup(0, 0.2, 0, 0.7); return tom(['#2a2628', '#36302f', '#221e20'], 0.5); } // a trilha
    const rocha = 1 - passo(0.52, 0.66, inc);
    const c = CS.copy(tom(['#2e2a2c', '#3a3436', '#24201f', '#463e3c', '#2e2a2c']));
    if (rocha > 0) c.lerp(tom(['#1c191d', '#26222a', '#2e2a2c']), rocha);
    // campos de cinzas (antes um retângulo de borda reta): a borda agora é irregular e se mistura com o basalto
    const nb = 5 * ruido(x / 9, z / 9, 0x7c1);
    const cinza = passo(-13, -21, l + nb) * passo(131, 140, ao + nb) * passo(219, 210, ao - nb) * (1 - rocha);
    if (cinza > 0) c.lerp(tom(['#5c5659', '#6a6467', '#4e484b', '#7a7477']), cinza);
    sup(0.5 * cinza, 0.3 + 0.2 * cinza, 0, (0.6 + 0.4 * rocha) * (1 - cinza));
    const q = this.calorDaLava(x, z, y);
    if (q > 0) c.lerp(CS2.copy(cor('#4a2018')).lerp(cor('#8a3416'), q * q), q * 0.6);
    return c;
  }
  // 0 longe da lava ... 1 bem na beira (olha a altura do chão em volta: lava = abaixo do nível da água)
  calorDaLava(x, z, y = -99) {
    if (y > NIVEL_AGUA + 2.5) return 0; // bem acima da lava: não precisa olhar em volta
    let q = 0;
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785 + 0.3, r = k & 1 ? 4.2 : 2.2;
      const xx = x + Math.cos(a) * r, zz = z + Math.sin(a) * r;
      if (alturaEm(xx, zz) < NIVEL_AGUA + 0.05 && !naBaciaAcida(xx, zz)) q = Math.max(q, r < 3 ? 1 : 0.35);
    }
    return q;
  }

  // O chão do Arquipélago (o guia "Marés de Safira"): canais azul-safira, rasa turquesa e esmeralda,
  // praia de areia marfim, falésia de calcário dourado e mata tropical no alto das ilhas.
  // Fase 3: as faixas (funda > rasa > molhada > praia > mata) passam umas para as outras aos poucos.
  corDoArquipelago(x, z, y, inc) {
    if (y < FUNDO) { sup(0, 0, 0, 0); return tom(['#0d2f63', '#0a2a5a', '#10366e']); }       // funda (não dá para andar)
    if (y < -0.85) { sup(0.5, 0, 0, 0); return CS.copy(tom(['#2fa8b8', '#34b0c0', '#2a9cb0'])).lerp(tom(['#5fd8c8', '#6ae0cc', '#58d0c4']), passo(-1.2, -0.85, y)); }
    if (y < NIVEL_AGUA - 0.1) { sup(0.8, 0, 0, 0); return tom(['#5fd8c8', '#6ae0cc', '#58d0c4', '#7ae8d4']); }
    const rocha = 1 - passo(0.52, 0.66, inc);
    const mata = passo(1.15, 1.45, y + 0.25 * ruido(x / 6, z / 6, 0x3a1)) * (1 - rocha);
    const c = CS.copy(tom(['#f2e6c8', '#ece0c0', '#e8dab8', '#f6ecd2']));
    if (mata > 0) c.lerp(tom(['#3a8a3a', '#4a9a3e', '#2f7a34', '#58a844']), mata);
    if (rocha > 0) c.lerp(tom(['#d9c28a', '#cdb47a', '#e2cc96']), rocha);
    sup(1 - mata - rocha, mata, 0, rocha);
    return molhado(c, y);
  }

  // ---------- água e lava ----------
  criarLiquidos(ch) {
    const passo = ch.lod ? DIV / C.divisoesLonge : 1, n = DIV / passo;
    const i0 = ch.cx * DIV, j0 = ch.cz * DIV, E = ESPACO;
    const agua = [], lava = [], aguaF = [], aguaO = [], acido = [], aguaA = [];
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const i = i0 + a * passo, j = j0 + b * passo, ip = i + passo, jp = j + passo;
      const hmin = Math.min(alturaVertice(i, j), alturaVertice(ip, j), alturaVertice(i, jp), alturaVertice(ip, jp));
      if (hmin > NIVEL_AGUA - 0.02) continue;
      const mx = (i + passo / 2) * E, mz = (j + passo / 2) * E;
      if (G) { // mundo grande: o tipo de líquido vem do superficie.bin (o mar em volta do Vulcânico é água, não lava)
        const sf = G.superficie(mx, mz);
        if (sf === 3) continue;                                               // lago congelado: o chão já é gelo
        (sf === 8 ? lava : sf === 4 ? acido : sf === 6 ? aguaF : sf === 5 ? aguaO : sf === 2 || sf === 7 ? (biomaEm(mx, mz) === 'planta' ? aguaF : agua) : aguaA).push(i * E, j * E, ip * E, jp * E);
        continue;
      }
      if (foraDungeons(mx, mz) < 4) continue;                              // as dungeons têm a água delas
      if (Math.hypot(mx - LAGOA.x, mz - LAGOA.z) < LAGOA.r + 8) continue;      // o lago escondido tem a dele
      const bm = biomaEm(mx, mz);
      if (bm === 'raio') continue;                                            // no Gelo os rios são congelados (o chão já é gelo)
      (bm === 'fogo' ? (naBaciaAcida(mx, mz) ? acido : lava) : bm === 'planta' ? aguaF : bm === 'terra' ? aguaO : bm === 'agua' ? aguaA : agua).push(i * E, j * E, ip * E, jp * E);
    }
    ch.rio = agua.length > 0 || aguaF.length > 0 || aguaO.length > 0; // (diagnóstico: tem rio ou lago de água doce)
    const cw = new THREE.Color();
    const malha = (lista, mat, y, pal) => {
      if (!lista.length) return;
      const pos = new Float32Array((lista.length / 4) * 18);
      const cor = pal ? new Float32Array(pos.length) : null;
      const esp = pal ? new Float32Array(pos.length / 3) : null; // Fase 4: quanto cada ponta é margem (a espuma que se mexe)
      for (let q = 0, o = 0; q < lista.length; q += 4, o += 18) {
        const [x0, z0, x1, z1] = lista.slice(q, q + 4);
        pos.set([x0, 0, z0, x0, 0, z1, x1, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1], o);
        if (cor) for (let k = 0; k < 6; k++) { // cor pela profundidade do chão debaixo de cada ponta
          const d = y - alturaEm(pos[o + k * 3], pos[o + k * 3 + 2]);
          esp[o / 3 + k] = 1 - passoSuave(0.0, 0.5, d);
          if (d < 0.45) cw.lerpColors(pal[0], pal[1], passoSuave(0.02, 0.45, d)); else cw.lerpColors(pal[1], pal[2], passoSuave(0.45, 2.4, d));
          cor[o + k * 3] = cw.r; cor[o + k * 3 + 1] = cw.g; cor[o + k * 3 + 2] = cw.b;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (cor) g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
      if (esp) g.setAttribute('espuma', new THREE.BufferAttribute(esp, 1));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.position.y = y;
      m.userData.y0 = y;
      this.adicionar(ch, m);
      m.matrixAutoUpdate = true;
      ch.liquidos.push(m);
      this.liquidos.push(m);
    };
    malha(agua, MAT_AGUA, NIVEL_AGUA, PAL_AGUA.agua);
    malha(aguaF, MAT_AGUA_FLORESTA, NIVEL_AGUA, PAL_AGUA.floresta);
    malha(aguaO, MAT_AGUA_OASIS, NIVEL_AGUA, PAL_AGUA.oasis);
    malha(acido, MAT_ACIDO, NIVEL_AGUA + 0.04);
    malha(aguaA, MAT_AGUA_ARQ, NIVEL_AGUA, PAL_AGUA.arq);
    malha(lava, MAT_LAVA, NIVEL_AGUA + 0.04);
  }

  // A água sobe e desce um pouquinho; a lava pulsa
  animar(t) {
    const tA = performance.now();
    this.animarSemMedir(t);
    this.diag.msAnimar = performance.now() - tA; // a água, o vento e as luzes dos materiais (medidor)
  }
  animarSemMedir(t) {
    for (const m of this.liquidos) m.position.y = m.userData.y0 + Math.sin(t * 1.3) * 0.05;
    UNI_VEG.uTempo.value = t; // o vento da vegetação (um número só para todos os chunks)
    UNI_MOV.uTempo.value = t; // Fase 4: o vento das árvores e a água (movimento.js)
    UNI_MOV.uBrilho.value = (1 - (this.m.fatorNoite || 0)) * (this.m.masmorras?.ativa ? 0 : 1);
    if (this.m.pos) { // a força do vento acompanha o bioma onde o jogador está (devagar)
      const P = pesosEm(this.m.pos.x, this.m.pos.z); let v = 0;
      for (let i = 0; i < P.length; i++) v += P[i] * (VENTO_BIOMA[IDS_PESOS[i]] ?? 1);
      this.ventoAlvo = v * (this.q.movimento?.vento ?? 0);
      UNI_MOV.uVento.value += (this.ventoAlvo - UNI_MOV.uVento.value) * 0.02;
    }
    if (this.m.pos) UNI_VEG.uJog.value.set(this.m.pos.x, 0, this.m.pos.z);
    MAT_LAVA.emissiveIntensity = 0.75 + Math.sin(t * 2.2) * 0.15;
    MAT_J.lavaViva.emissiveIntensity = 0.8 + Math.sin(t * 2.6) * 0.2;
    if (this.m.camera) atualizarDesbota(this.m.camera, this.m.pos); // os coqueiros que tampam a câmera ficam transparentes
    MAT_ACIDO.emissiveIntensity = 0.75 + Math.sin(t * 1.8) * 0.15; // o ácido borbulha
    MAT_J.ciano.emissiveIntensity = 0.5 + 0.6 * (this.m.fatorNoite || 0); // os cogumelos da Floresta brilham mais à noite
  }

  // ---------- objetos ----------
  // Junta todas as peças do chunk numa malha só por material (etapa 0). Peça com r.o: gira na ordem YXZ.
  criarObjetos(ch) {
    if (G) { // mundo grande: as peças do Blender (grande-objetos.js), uma malha por material
      for (const m of objetosDoChunk(ch.cx, ch.cz, ch.lod, (x, z) => alturaEm(x, z) - 0.05)) this.adicionar(ch, m);
      ch.nObjetos = quantosNoChunk(ch.cx, ch.cz);
      return;
    }
    const grupos = new Map();
    for (const r of ch.dados.recs) {
      if (r.p && ch.lod > 0) continue; // longe: sem objetos pequenos
      if (!grupos.has(r.m)) grupos.set(r.m, []);
      grupos.get(r.m).push(r);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const [m, lista] of grupos) {
      let total = 0;
      for (const r of lista) total += DT.formaDe(r, GEO).attributes.position.count; // Fase 3: pedras e copas com 6 formatos (detalhes.js)
      const pos = new Float32Array(total * 3), cor = new Float32Array(total * 3), cen = m === 'base_d' ? new Float32Array(total * 3) : null, furo = new Float32Array(total);
      const bal = m === 'base' || m === 'base_d' ? new Float32Array(total) : null; // Fase 4: quanto cada ponto balança no vento
      let o = 0;
      for (const r of lista) {
        const o0 = o; let y0 = Infinity, y1 = -Infinity;
        e.set(r.rx, r.ry, r.rz, r.o ? 'YXZ' : 'XYZ');
        m4.compose(v.set(r.x, r.y, r.z), q.setFromEuler(e), s.set(r.sx, r.sy, r.sz));
        c3.set(r.cor || '#ffffff');
        const a = DT.formaDe(r, GEO).attributes.position;
        for (let k = 0; k < a.count; k++, o++) {
          p.fromBufferAttribute(a, k).applyMatrix4(m4);
          pos[o * 3] = p.x; pos[o * 3 + 1] = p.y; pos[o * 3 + 2] = p.z;
          cor[o * 3] = c3.r; cor[o * 3 + 1] = c3.g; cor[o * 3 + 2] = c3.b;
          if (cen) { cen[o * 3] = r.cx; cen[o * 3 + 2] = r.cz; } // o pé da árvore (para desbotar)
          if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
        }
        // árvores grandes e peças altas: podem ficar transparentes (a copa conta do chão até o topo)
        const chao = alturaEm(r.x, r.z);
        // Fase 1 gráfica (tons.js): cada árvore/pedra tem um tom um pouco diferente (por região), e o pé do objeto e a parte de baixo
        // de cada peça ficam mais escuros (oclusão assada: só cor nos vértices). Peças que brilham (cristais, lava, âmbar...) ficam como são.
        if (m === 'base' || m === 'base_d') {
          const ton = tomDoObjeto(r.x, r.z, r.t === 'pedra' ? 0.6 : 1), alt = Math.max(0.001, y1 - y0);
          for (let k = o0; k < o; k++) {
            const yv = pos[k * 3 + 1], f = ton.m * aoVertical((yv - y0) / alt) * aoDoChao(yv - chao);
            cor[k * 3] = Math.min(1, cor[k * 3] * f * (1 + ton.q)); cor[k * 3 + 1] = Math.min(1, cor[k * 3 + 1] * f * (1 + ton.q * 0.25)); cor[k * 3 + 2] = Math.min(1, cor[k * 3 + 2] * f * (1 - ton.q));
          }
        }
        furo.fill(y1 - Math.min(y0, chao) >= 4 && y1 - y0 >= 1.2 ? 1 : 0, o0, o); // (4 m: só árvores grandes e peças altas)
        // Fase 4 (movimento.js): só o que tem cor de folha balança, e mais quanto mais alto do chão
        // (contínuo pela altura: as peças da mesma árvore balançam juntas). Só o sorteio já feito: não muda o mapa.
        if (bal && eFolhagem(c3)) for (let k = o0; k < o; k++) bal[k] = pesoBalanco(pos[k * 3 + 1] - chao);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
      if (cen) g.setAttribute('centro', new THREE.BufferAttribute(cen, 3));
      g.setAttribute('furo', new THREE.BufferAttribute(furo, 1));
      if (bal) g.setAttribute('balanco', new THREE.BufferAttribute(bal, 1));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      this.adicionar(ch, new THREE.Mesh(g, MAT_J[m]));
    }
    ch.nObjetos = ch.dados.recs.length;
  }

  // Um ponto do chunk pode ganhar um objeto?
  livre(x, z) {
    if (this.reservado(x, z)) return false;
    const h = alturaEm(x, z);
    if (h < NIVEL_AGUA + 0.35 || geloEm(x, z)) return false;
    // penhasco: sem objeto (senão a árvore fica enfiada na ladeira)
    const a1 = alturaEm(x + 1, z), a2 = alturaEm(x - 1, z), a3 = alturaEm(x, z + 1), a4 = alturaEm(x, z - 1);
    if (Math.max(h, a1, a2, a3, a4) - Math.min(h, a1, a2, a3, a4) > 1.5) return false;
    // peças fixas (fonte, dungeons, Floresta)
    return !this.m.grade.cada(x, z, 1.2, (o) => o.fixo && Math.hypot(x - o.x, z - o.z) < o.r + 1.2);
  }
  // Lugares que nunca ganham objeto (Reino, dungeons, estrada, reservas, lugares únicos dos biomas). Não olha a altura.
  reservado(x, z) {
    const dc = Math.hypot(x, z);
    if (dc < 13 || dc > RAIO_MUNDO - 3) return true;
    for (const t of TRACADOS) if (t.reservado(x, z)) return true;
    { const e = naEstradaReal(x, z); if (e.dentro && e.lat < ESTRADA.largura + 2.5) return true; } // a Estrada Real fica livre
    for (const r of RESERVAS) if (Math.hypot(x - r.x, z - r.z) < r.r) return true;
    if (DS.reservadoDeserto(x, z) || VU.reservadoVulcao(x, z)) return true; // o caminho e os lugares do Deserto se decoram sozinhos
    for (const r of this.m.reservas) if (Math.hypot(x - r.x, z - r.z) < r.r) return true;
    return false;
  }

  // Monta a lista de objetos do chunk (e os obstáculos). Sempre igual para o mesmo chunk.
  decorar(cx, cz) {
    if (G) return { recs: [], obst: obstaculosDoChunk(cx, cz) }; // mundo grande: os objetos vêm do Blender
    const rng = aleatorio(semente3(SEMENTE ^ 0x51ed27, cx, cz));
    const recs = [], obst = [];
    const add = (t, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, cor = null, p = false) => recs.push({ t, m, x, y, z, sx, sy, sz, rx, ry, rz, cor, p });
    const ob = (x, z, r) => obst.push({ x, z, r });
    const k = { add, ob, rng, recs, obst };
    for (const p of POIS) if (Math.floor(p.x / T) === cx && Math.floor(p.z / T) === cz) this.pontoDeInteresse(p, k);
    const NG = 8, cel = T / NG, dq = this.q.densidade;
    for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) {
      const x = (cx * NG + a + 0.15 + rng() * 0.7) * cel, z = (cz * NG + b + 0.15 + rng() * 0.7) * cel;
      const r1 = rng(), r2 = rng(), r3 = rng(), esc = rng();
      if (!this.livre(x, z)) {
        // os corais do Arquipélago ficam no fundo da água rasa (onde não nasce mais nada)
        if (r2 < 0.12 * dq && Math.hypot(x, z) > 125) { const h = alturaEm(x, z); if (h < NIVEL_AGUA - 0.15 && h > -1.15 && biomaEm(x, z) === 'agua') this.pecaFloresta((ad, rr, xx, yy, zz, e) => AR.coral(ad, rr, xx, h, zz, e), x, z, 0.6 + esc * 0.5, k, 0, 0, true); }
        continue;
      }
      const P = pesosEm(x, z);
      let r = r1, id = 'campo';
      for (let i = 0; i < N_PESOS; i++) { r -= P[i]; if (r <= 0) { id = idDoPeso(i); break; } }
      if (r2 < C.densidade[id] * dq) this.objeto(id, x, z, r3, esc, k);
      else if (id === 'planta' && r2 > 0.85) this.pecaFloresta(FL.samambaia, x, z, 0.6 + esc * 0.4, k, 0, 0.3, true);
      else if (id === 'campo' && r2 > 0.78) add('flor', 'base', x, alturaEm(x, z) + 0.12, z, 1, 1, 1, 0, 0, 0, sorteio(rng, COR.flor), true);
      else if (id === 'terra' && r2 > 0.93) this.pecaFloresta(DS.tufoSeco, x, z, 0.6 + esc * 0.4, k, 0, 0.3, true);
      else if (id === 'agua' && r2 > 0.9) this.pecaFloresta(AR.conchinha, x, z, 0.8 + esc * 0.4, k, 0, 0.2, true);
      else if (id === 'raio' && r2 > 0.9) { if (esc < 0.6) this.capimSeco(x, z, k); else this.montinhoNeve(x, z, k); }
    }
    this.detalhesFase3(cx, cz, k); // Fase 3 gráfica: peças novas (com outro sorteio: o de cima continua igual)
    return { recs, obst };
  }

  // ---------- Fase 3 gráfica: as peças novas de cada bioma (detalhes.js) ----------
  // Uma grade de 6 x 6 pontos por chunk, com um sorteio PRÓPRIO (outra semente): as árvores, pedras e obstáculos
  // de antes não mudam de lugar. Cada ponto sempre faz os mesmos 3 sorteios (o resultado não depende do que nasce).
  // Peças grandes (bloqueiam) só no meio do bioma e longe dos obstáculos que já existem; as pequenas somem de longe (LOD).
  detalhesFase3(cx, cz, k) {
    const rng = aleatorio(semente3(SEMENTE ^ 0x3f3a1d, cx, cz));
    const G = 6, cel = T / G, dq = this.q.densidade, pequenas = this.nomeQ !== 'fraco'; // o Fraco não ganha as peças pequenas novas
    const longe = (x, z, d) => { for (const o of k.obst) if (Math.hypot(x - o.x, z - o.z) < o.r + d) return false; return true; };
    for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
      const x = (cx * G + a + 0.1 + rng() * 0.8) * cel, z = (cz * G + b + 0.1 + rng() * 0.8) * cel;
      const r1 = rng() / dq, e = 0.8 + rng() * 0.5;
      if (r1 > 0.6) continue;
      const P = pesosEm(x, z);
      let im = 0; for (let i = 1; i < N_PESOS; i++) if (P[i] > P[im]) im = i;
      const id = idDoPeso(im), meio = P[im] > 0.75;
      // Arquipélago: rochas na beira do mar (onde a água é rasa ou a areia molhada)
      if (id === 'agua') {
        const h = alturaEm(x, z);
        if (h > NIVEL_AGUA - 0.45 && h < NIVEL_AGUA + 0.3) {
          if (r1 < 0.2 && meio && !this.reservado(x, z) && longe(x, z, 2)) this.peca3(DT.rochaCosteira, x, z, e, k, e > 1.05 ? 0.9 : 0, 0.6, false, 41);
          continue;
        }
      }
      if (!this.livre(x, z)) continue;
      if (id === 'planta') {
        if (r1 < 0.05 && meio && longe(x, z, 2.6)) this.peca3(DT.pinheiroMata, x, z, e, k, 0.45, 0.4, false, 42);
        else if (r1 < 0.09 && meio && longe(x, z, 3)) { this.peca3(DT.arvoreCachos, x, z, e, k, 0.55, 0.4, false, 43); this.peca3(DT.raizes, x, z, e, k, 0, 0.3, true, 44); }
        else if (r1 < 0.12 && longe(x, z, 1)) this.peca3(DT.tocoCogumelos, x, z, e, k, 0.4, 0.4, false, 45);
        else if (r1 < 0.26 && pequenas) this.peca3(DT.moita, x, z, e * 0.8, k, 0, 0.4, true, 46);
        else if (r1 < 0.36 && pequenas) this.peca3((ad, r, ...q) => DT.seixos(ad, r, ...q, ['#7a8489', '#6a7479', '#8a9094']), x, z, e, k, 0, 0.3, true, 47);
      } else if (id === 'terra') {
        const ladeira = Math.abs(alturaEm(x + 1.5, z) - alturaEm(x - 1.5, z)) + Math.abs(alturaEm(x, z + 1.5) - alturaEm(x, z - 1.5)) > 0.9;
        if (ladeira && r1 < 0.35) this.peca3(DS.pedraArenito, x, z, 0.4 + e * 0.35, k, 0, 0.5, true, 48); // pedras na passagem da areia para a rocha
        else if (r1 < 0.06 && meio && longe(x, z, 1.5)) this.peca3(DT.euforbia, x, z, e, k, 0.35, 0.3, false, 49);
        else if (r1 < 0.1 && meio && longe(x, z, 1.5)) this.peca3(DT.tamareiraAna, x, z, e, k, 0.35, 0.3, false, 50);
        else if (r1 < 0.115 && pequenas) this.peca3(DT.cranio, x, z, 1, k, 0, 0.3, true, 51);
        else if (r1 < 0.38 && pequenas) this.peca3((ad, r, ...q) => DT.seixos(ad, r, ...q, ['#efe8da', '#d8cfbd', '#c9b89a']), x, z, e, k, 0, 0.3, true, 52);
      } else if (id === 'fogo') {
        const plano = Math.abs(alturaEm(x + 1, z) - alturaEm(x - 1, z)) + Math.abs(alturaEm(x, z + 1) - alturaEm(x, z - 1)) < 0.35;
        if (plano && r1 < (this.calorDaLava(x, z) > 0 ? 0.35 : 0.12)) DT.rachadura(this.addForno(k, x, z, true), DT.sorteioDe(x, z, 53), x, z, e, alturaEm);
        else if (r1 < 0.3 && pequenas) this.peca3((ad, r, ...q) => DT.seixos(ad, r, ...q, ['#1c191d', '#2a2426', '#3a3436', '#161214']), x, z, e, k, 0, 0.3, true, 54);
        else if (r1 < 0.33 && meio && longe(x, z, 1.5)) this.pedra(x, z, 0.8 + e * 0.6, '#2a2426', { ...k, rng: DT.sorteioDe(x, z, 55) });
      } else if (id === 'raio') {
        const beira = geloEm(x + 2.2, z) || geloEm(x - 2.2, z) || geloEm(x, z + 2.2) || geloEm(x, z - 2.2);
        if (beira && r1 < 0.6 && pequenas) this.peca3(DT.lascasGelo, x, z, e, k, 0, 0.3, true, 56);
        else if (r1 < 0.06 && pequenas) this.peca3(DT.arbustoGelado, x, z, e, k, 0, 0.3, true, 57);
        else if (r1 < 0.12 && meio && longe(x, z, 1.5)) this.peca3(DT.pinheiroJovem, x, z, e, k, 0.35, 0.3, false, 58);
        else if (r1 < 0.26 && pequenas) this.peca3((ad, r, ...q) => DT.seixos(ad, r, ...q, ['#4a5868', '#5a6878', '#6e7c8c']), x, z, e * 1.3, k, 0, 0.3, true, 59);
      } else if (id === 'agua') {
        if (alturaEm(x, z) > 1.3) { if (r1 < 0.14 && pequenas) this.peca3((ad, r, ...q) => DT.moita(ad, r, ...q, ['#2f7a34', '#3a8a3a', '#4a9a3e']), x, z, e * 0.8, k, 0, 0.4, true, 60); }
        else if (r1 < 0.26 && pequenas) this.peca3((ad, r, ...q) => DT.seixos(ad, r, ...q, ['#f4ece0', '#e8d8c0', '#d8c0a0', '#f0c8c0']), x, z, e, k, 0, 0.3, true, 61);
      }
    }
  }

  // Chão onde o objeto encosta (o ponto mais baixo em volta: nada fica flutuando na ladeira)
  pe(x, z, r) {
    return Math.min(alturaEm(x, z), alturaEm(x + r, z), alturaEm(x - r, z), alturaEm(x, z + r), alturaEm(x, z - r)) - 0.06;
  }

  objeto(id, x, z, r3, esc, k) {
    const { rng } = k;
    switch (id) {
      case 'campo':
        if (r3 < 0.5) this.arvore(x, z, 0.8 + esc * 0.7, sorteio(rng, COR.copa.campo), k);
        else if (r3 < 0.75) this.pedra(x, z, 0.5 + esc * 0.9, sorteio(rng, COR.pedra.campo), k);
        else this.arbusto(x, z, 0.8 + esc * 0.5, '#6fcf5a', k);
        return;
      case 'planta': { // Floresta: "Mata de Véu-Âmbar" (o guia do Lâmina; as peças ficam em biomas/floresta.js)
        const perto = lagoEm(x, z, 10);
        if (r3 < 0.3) this.pecaFloresta(FL.carvalhoVeu, x, z, 0.4 + esc * 0.15, k, 1.1, 0.5, false, true);
        else if (r3 < 0.5) this.pecaFloresta(perto ? FL.salgueiro : FL.freixoOco, x, z, perto ? 0.8 + esc * 0.4 : 0.6 + esc * 0.25, k, perto ? 0.7 : 0.45, 0.4, false, true);
        else if (r3 < 0.62) this.pecaFloresta(FL.salgueiro, x, z, 0.8 + esc * 0.3, k, 0.7, 0.4, false, true);
        else if (r3 < 0.8) { this.pecaFloresta(FL.samambaia, x, z, 0.8 + esc * 0.5, k, 0, 0.3, true); if (esc < 0.5) this.pecaFloresta(FL.samambaia, x + 1.2, z + 0.6, 0.7, k, 0, 0.3, true); }
        else if (r3 < 0.88) this.pecaFloresta(FL.pedraMusgo, x, z, 0.7 + esc * 0.6, k, 1, 0.6);
        else if (r3 < 0.94) this.pecaFloresta(FL.cogumelos, x, z, 0.8 + esc * 0.5, k, 0, 0.3, true);
        else if (r3 < 0.97) this.pecaFloresta(FL.fungoTambor, x, z, 0.8 + esc * 0.4, k, 0, 0.3, true);
        else { this.pecaFloresta(FL.troncoCaido, x, z, 0.8, k, 0, 0.3); k.ob(x, z, 1.2); }
        // Fase 3: raízes no pé de metade das árvores (fora da corrente de "else if" acima, para não mudar o sorteio)
        if (r3 < 0.62 && DT.hash2(x, z, 22) < 0.5) this.peca3(DT.raizes, x, z, 1, k, 0, 0.3, true, 21);
        return;
      }
      case 'terra': // Deserto: "Areias de Djeser-Ra" (o guia do Lâmina; sem cactos, que não existem no Egito)
        if (r3 < 0.18) this.pecaFloresta(DS.acacia, x, z, 0.8 + esc * 0.5, k, 0.35, 0.3, false, true);
        else if (r3 < 0.55) this.pecaFloresta(DS.tufoSeco, x, z, 0.8 + esc * 0.6, k, 0, 0.3, true);
        else if (r3 < 0.78) this.pecaFloresta(DS.pedraArenito, x, z, esc < 0.2 ? 1.6 + esc * 4 : 0.5 + esc * 1.2, k, 0.7, 0.5);
        else if (r3 < 0.92) this.pecaFloresta(DS.fragmento, x, z, 1, k, 0.6, 0.5);
        else this.pecaFloresta(DS.anforaBarro, x, z, 0.7, k, 0.35, 0.3);
        return;
      case 'raio': // Gelo (o guia do Lâmina)
        if (r3 < 0.55) this.pinheiroGelo(x, z, 0.75 + esc * 0.7, k);
        else if (r3 < 0.64) this.arvoreCongelada(x, z, 0.8 + esc * 0.6, k);
        else if (r3 < 0.86) this.rochaNevada(x, z, 0.6 + esc * 1.1, k);
        else if (r3 < 0.94) this.cristal(x, z, 0.6 + esc * 0.8, k);
        else this.add_monteNeve(x, z, esc, k);
        return;
      case 'fogo': // Vulcânico: "Caldeira de Ignis-Vael" (o guia do Lâmina; as peças ficam em biomas/vulcao.js)
        if (r3 < 0.24) this.pecaFloresta(VU.basaltoColunas, x, z, 0.6 + esc * 0.7, k, 1.2, 0.5);
        else if (r3 < 0.4) this.pecaFloresta(VU.obsidiana, x, z, 0.6 + esc * 0.6, k, 0.7, 0.4);
        else if (r3 < 0.56) this.pecaFloresta((add, rr, ...a) => VU.arvoreBrasa(add, rr, ...a, esc < 0.5), x, z, 0.7 + esc * 0.5, k, 0.5, 0.3, false, true);
        else if (r3 < 0.68) this.pecaFloresta(VU.ignita, x, z, 0.7 + esc * 0.5, k, 0.6, 0.4);
        else if (r3 < 0.78) this.pecaFloresta(VU.cristaisEnxofre, x, z, 0.6 + esc * 0.5, k, 0.5, 0.3);
        else if (r3 < 0.88) this.pecaFloresta(VU.petrificado, x, z, 0.7, k, 0.5, 0.4);
        else this.pecaFloresta(VU.juncoEnxofre, x, z, 0.9, k, 0, 0.3, true);
        return;
      case 'agua': { // ilhas do Arquipélago: "Marés de Safira" (o guia do Lâmina; as peças ficam em biomas/arquipelago.js)
        if (alturaEm(x, z) < 1.3) { // a praia
          if (r3 < 0.5) this.pecaFloresta(AR.coqueiro, x, z, 0.8 + esc * 0.4, k, 0.4, 0.3, false, true);
          else if (r3 < 0.65) this.pecaFloresta(AR.amendoeira, x, z, 0.9, k, 0.6, 0.4, false, true);
          else if (r3 < 0.85) this.pecaFloresta(AR.flores, x, z, 0.8 + esc * 0.3, k, 0, 0.4, true);
          else this.pecaFloresta(AR.pedraCalcaria, x, z, 0.8 + esc, k, 0.6, 0.4);
        } else { // o alto da ilha: a mata tropical
          if (r3 < 0.3) this.pecaFloresta(AR.bananeira, x, z, 1, k, 0.4, 0.3, false, true);
          else if (r3 < 0.5) this.pecaFloresta(AR.samambaiaTropical, x, z, 1.1, k, 0, 0.3, true);
          else if (r3 < 0.65) this.pecaFloresta(AR.bambu, x, z, 1, k, 0.5, 0.3);
          else if (r3 < 0.85) this.pecaFloresta(AR.coqueiro, x, z, 1, k, 0.4, 0.3, false, true);
          else this.pecaFloresta(AR.flores, x, z, 1, k, 0, 0.4, true);
        }
        return;
      }
    }
  }

  // Uma peça do Forno (biomas/) dentro do chunk: ob = raio do obstáculo (× tamanho), pe = raio para achar o chão,
  // pequena = some de longe (LOD)
  // variar (Fase 3): a árvore fica um pouco mais alta/baixa e larga/fina, pela posição (detalhes.js; não usa o sorteio)
  pecaFloresta(fn, x, z, e, k, ob, pe, pequena = false, variar = false) {
    const y = this.pe(x, z, pe * e);
    let add = this.addForno(k, x, z, pequena);
    if (variar) { const f = DT.formaDaArvore(x, z); add = DT.addDeformado(add, x, y, z, f.fx, f.fy); }
    fn(add, k.rng, x, y, z, e);
    if (ob) k.ob(x, z, ob * e);
  }
  // o "add" das peças dos biomas (forma, tipo, ...) -> a lista do chunk
  addForno(k, x, z, pequena = false) {
    return (g, tipo, ...a) => { k.add('u_' + g, TIPO_MAT[tipo], ...a.slice(0, 9), TIPO_COR[tipo] || a[9] || null, pequena || !!a[10]); const rc = k.recs[k.recs.length - 1]; rc.o = 1; if (tipo === 'p') { rc.cx = a[11] ?? x; rc.cz = a[12] ?? z; } };
  }
  // Uma peça nova da Fase 3 (detalhes.js) com o sorteio PRÓPRIO dela (s = qual sorteio), sem tocar no sorteio do chunk
  peca3(fn, x, z, e, k, ob, pe, pequena = false, s = 0) {
    this.pecaFloresta((ad, _rng, ...a) => fn(ad, DT.sorteioDe(x, z, s), ...a), x, z, e, k, ob, pe, pequena);
  }

  arvore(x, z, e, cor, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3 * e), ry = rng() * 6.28;
    add('tronco', 'base', x, y + 0.65 * e, z, e, e, e, 0, ry, 0, '#8a5a3a');
    add('copa', 'base', x, y + 1.9 * e, z, e, e * 1.15, e, 0, ry, 0, cor);
    ob(x, z, 0.55 * e);
  }
  pinheiro(x, z, e, cor, topo, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3 * e), ry = rng() * 6.28;
    add('tronco', 'base', x, y + 0.45 * e, z, e, 0.7 * e, e, 0, ry, 0, '#6a4a32');
    add('cone', 'base', x, y + 1.6 * e, z, 1.3 * e, 2 * e, 1.3 * e, 0, ry, 0, cor);
    add('cone', 'base', x, y + 2.6 * e, z, 0.95 * e, 1.6 * e, 0.95 * e, 0, ry + 0.5, 0, cor);
    add('cone', 'base', x, y + 3.45 * e, z, 0.55 * e, 1.1 * e, 0.55 * e, 0, ry, 0, topo);
    ob(x, z, 0.6 * e);
  }
  pedra(x, z, e, cor, { add, ob, rng }, pequena = false, lava = false) {
    const y = this.pe(x, z, 0.5 * e);
    add('pedra', lava ? 'lava' : 'base', x, y + 0.2 * e, z, e, e * 0.75, e, rng(), rng() * 6, rng(), cor, pequena);
    if (!pequena) ob(x, z, 0.7 * e);
  }
  arbusto(x, z, e, cor, { add, rng }) {
    const y = this.pe(x, z, 0.4 * e);
    add('copa', 'base', x, y + 0.3 * e, z, 0.55 * e, 0.45 * e, 0.55 * e, 0, rng() * 6, 0, cor, true);
  }
  cacto(x, z, e, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3 * e), h = 2.2 * e, cor = rng() < 0.5 ? '#5a9a4a' : '#4f8f40';
    add('cacto', 'base', x, y + h / 2, z, e, h, e, 0, rng() * 6, 0, cor);
    const bracos = rng() < 0.3 ? 1 : 2, a0 = rng() * 6.28;
    for (let b = 0; b < bracos; b++) {
      const a = a0 + b * Math.PI, dx = Math.cos(a), dz = -Math.sin(a), alt = y + h * (0.4 + rng() * 0.2);
      add('cacto', 'base', x + dx * 0.35 * e, alt, z + dz * 0.35 * e, 0.55 * e, 0.8 * e, 0.55 * e, 0, a, Math.PI / 2, cor);
      add('cacto', 'base', x + dx * 0.72 * e, alt + 0.45 * e, z + dz * 0.72 * e, 0.55 * e, 1 * e, 0.55 * e, 0, 0, 0, cor);
    }
    ob(x, z, 0.45 * e);
  }
  palmeira(x, z, e, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3 * e), inc = (rng() - 0.5) * 0.3;
    add('tronco', 'base', x, y + 1.7 * e, z, 0.8 * e, 2.6 * e, 0.8 * e, inc, 0, inc, '#a88454');
    add('copa', 'base', x + inc * 3.4 * e, y + 3.4 * e, z - inc * 3.4 * e, 1.3 * e, 0.45 * e, 1.3 * e, 0, rng() * 6, 0, '#4aa64a');
    ob(x, z, 0.45 * e);
  }
  arvoreMorta(x, z, e, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3 * e), ry = rng() * 6.28;
    add('tronco', 'base', x, y + 1.1 * e, z, 0.9 * e, 1.8 * e, 0.9 * e, 0, ry, 0, '#3a2a24');
    add('tronco', 'base', x + Math.cos(ry) * 0.35 * e, y + 1.9 * e, z - Math.sin(ry) * 0.35 * e, 0.5 * e, 0.9 * e, 0.5 * e, 0, ry, 0.8, '#3a2a24');
    ob(x, z, 0.4 * e);
  }
  // Cacho de cristais de gelo ciano (no Gelo: o guia trocou os cristais amarelos)
  cristal(x, z, e, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3 * e);
    for (let i = 0; i < 5; i++) {
      const a = rng() * 6.28, d = i ? 0.35 * e : 0, h = (i ? 1.1 + rng() * 0.7 : 2) * e, t = i ? 0.45 : 0.05;
      add('cristal', 'gelo', x + Math.cos(a) * d, y + h * 0.45, z + Math.sin(a) * d, 0.5 * e, h, 0.5 * e, Math.cos(a) * t, rng() * 3, Math.sin(a) * t);
    }
    add('pedra', 'base', x, y + 0.04, z, 1 * e, 0.15, 0.9 * e, 0, 0, 0, PAL_GELO.neve);
    ob(x, z, 0.5 * e);
  }

  // ---------- peças do Gelo (o guia do Lâmina) ----------
  // Pinheiro carregado de neve (70% com muita neve, 30% com pouca)
  pinheiroGelo(x, z, e, k) {
    const y = this.pe(x, z, 0.3 * e), ry = k.rng() * 6.28, pesado = k.rng() < 0.7;
    const f = DT.formaDaArvore(x, z); // Fase 3: cada pinheiro com um formato (mais fino, mais largo, mais alto)
    pinheiroNevado(DT.addDeformado((g, _t, ...a) => k.add(g === 'pinho' ? 'cone' : g, 'base', ...a), x, y, z, f.fx * (0.92 + 0.16 * DT.hash2(x, z, 13)), f.fy * 1.05), x, y, z, e * 0.95, ry, pesado);
    k.ob(x, z, 0.6 * e);
  }
  // Árvore morta congelada: galhos secos com neve por cima
  arvoreCongelada(x, z, e, { add, ob, rng }) {
    const y = this.pe(x, z, 0.3), ry = rng() * 6.28;
    add('tronco', 'base', x, y + 1.3 * e, z, 1 * e, 2.1 * e, 1 * e, 0, ry, 0.05, '#6b5d52');
    for (let i = 0; i < 3; i++) {
      const a = ry + i * 2.1, cx = Math.cos(a), sz = -Math.sin(a);
      add('tronco', 'base', x + cx * 0.45 * e, y + (2 + i * 0.35) * e, z + sz * 0.45 * e, 0.45 * e, 1 * e, 0.45 * e, 0, a, 0.9, '#7a6c60');
      add('tronco', 'base', x + cx * 0.55 * e, y + (2.25 + i * 0.35) * e, z + sz * 0.55 * e, 0.42 * e, 0.6 * e, 0.3 * e, 0, a, 0.9, PAL_GELO.neve);
    }
    ob(x, z, 0.35 * e);
  }
  // Rocha escura com neve por cima: 20%, 50% ou 80% de neve
  rochaNevada(x, z, e, k) {
    const { add, ob, rng } = k;
    const y = this.pe(x, z, 0.5 * e), nv = rng();
    add('pedra', 'base', x, y + 0.25 * e, z, 1.2 * e, 0.85 * e, 1.1 * e, rng(), rng() * 6, rng() * 0.3, rng() < 0.5 ? PAL_GELO.rocha : PAL_GELO.rocha2);
    const s = nv < 0.3 ? 0.55 : nv < 0.7 ? 0.85 : 1.05;
    add('pedra', 'base', x, y + (0.55 + 0.1 * s) * e, z, 1.15 * s * e, 0.28 * e, 1.05 * s * e, 0, rng() * 6, 0, PAL_GELO.neve);
    if (nv > 0.7) add('pedra', 'base', x + 0.5 * e, y + 0.05, z, 1.3 * e, 0.35 * e, 1 * e, 0, rng() * 6, 0, PAL_GELO.neve2);
    if (e > 1.25) DT.pingentes(this.addForno(k, x, z, true), DT.sorteioDe(x, z, 31), x, y + (0.5 + 0.1 * s) * e, z, 0.85 * s * e); // Fase 3: pingentes de gelo
    ob(x, z, 0.75 * e);
  }
  // Monte de neve grande (deriva de neve: dá para passar por cima)
  add_monteNeve(x, z, esc, { add, rng }) {
    add('pedra', 'base', x, this.pe(x, z, 1) + 0.1, z, 2.4 + esc * 1.5, 0.6, 1.8 + esc, 0, rng() * 6, 0, PAL_GELO.neve2);
  }
  // Pequenos (somem de longe): capim seco dourado e montinho de neve
  capimSeco(x, z, { add, rng }) {
    const y = this.pe(x, z, 0.2);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + rng() * 0.4;
      add('cone', 'base', x + Math.cos(a) * 0.12, y + 0.3, z + Math.sin(a) * 0.12, 0.06, 0.65 + rng() * 0.3, 0.06, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35, rng() < 0.5 ? '#c9a24a' : '#b8913f', true);
    }
    add('pedra', 'base', x, y + 0.02, z, 0.45, 0.08, 0.4, 0, rng() * 6, 0, PAL_GELO.neve, true);
  }
  montinhoNeve(x, z, { add, rng }) {
    add('pedra', 'base', x, this.pe(x, z, 0.6) + 0.05, z, 1.6 + rng(), 0.32, 1.2 + rng() * 0.6, 0, rng() * 6, 0, PAL_GELO.neve2, true);
  }

  // ---------- pontos de interesse ----------
  pontoDeInteresse(p, k) {
    const { add, ob, rng } = k;
    if (p.tipo === 'vulcao') {
      // cratera com lava no fundo e pedras de lava na beirada
      const y = alturaEm(p.x, p.z);
      add('disco', 'lavaViva', p.x, y + 0.12, p.z, 4.4, 1, 4.4);
      ob(p.x, p.z, 4.4);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + rng() * 0.3, d = 7.6 + rng() * 1.2;
        this.pedra(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.6 + rng() * 0.6, null, k, false, true);
      }
    } else if (p.tipo === 'arco') {
      // arco de pedra no meio do deserto (um cristal forte escondido embaixo)
      const dx = Math.cos(p.ang), dz = Math.sin(p.ang), ys = [];
      for (const lado of [-1, 1]) {
        const x = p.x + dx * 3.4 * lado, z = p.z + dz * 3.4 * lado, y = this.pe(x, z, 0.9);
        ys.push(y);
        add('caixa', 'base', x, y + 3, z, 1.7, 6.2, 1.7, 0, -p.ang + 0.2 * lado, 0, '#c98a5a');
        add('pedra', 'base', x, y + 0.3, z, 1.6, 1, 1.6, rng(), rng() * 6, 0, '#b8804e');
        ob(x, z, 1.15);
      }
      add('caixa', 'base', p.x, Math.max(...ys) + 6.3, p.z, 8.8, 1.4, 2, 0, -p.ang, 0.04, '#b87a4e');
      add('caixa', 'base', p.x, Math.max(...ys) + 7.1, p.z, 6, 0.6, 1.6, 0, -p.ang, -0.03, '#d4a46a');
      for (let i = 0; i < 5; i++) {
        const a = rng() * 6.28, d = 5 + rng() * 3;
        this.pedra(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.5 + rng() * 0.7, sorteio(rng, COR.pedra.terra), k);
      }
    } else if (p.tipo === 'cristalGelo') {
      // cristal de gelo gigante cercado de cristais menores
      const y = this.pe(p.x, p.z, 1.5);
      add('cristal', 'gelo', p.x, y + 3.2, p.z, 2.4, 7, 2.4, 0.08, p.ang, -0.06);
      ob(p.x, p.z, 1.9);
      for (let i = 0; i < 5; i++) {
        const a = p.ang + 0.6 + (i / 5) * Math.PI * 1.6, d = 2.4 + rng() * 0.8;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        add('cristal', 'gelo', x, this.pe(x, z, 0.4) + 1.1, z, 0.9, 2.8, 0.9, Math.sin(a) * 0.4, rng() * 6, -Math.cos(a) * 0.4);
        ob(x, z, 0.6);
      }
    }
  }

  // ---------- números (para o GM e os testes) ----------
  info() {
    let malhas = 0, instancias = 0, tri = 0, tufos = 0;
    for (const ch of this.mapa.values()) {
      instancias += ch.nObjetos || 0;
      tufos += ch.nTufos || 0;
      for (const m of ch.malhas) { malhas++; const g = m.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3; }
    }
    return { chunks: this.mapa.size, fila: this.fila.length, malhas, instancias, tufos, triangulos: Math.round(tri), obstaculos: this.m.grade.total,
      msMedio: this.stats.gerados ? +(this.stats.msTotal / this.stats.gerados).toFixed(2) : 0, msMax: +this.stats.msMax.toFixed(2),
      gerados: this.stats.gerados, apagados: this.stats.apagados, qualidade: this.nomeQ };
  }
}
