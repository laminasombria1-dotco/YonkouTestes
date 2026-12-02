// =============================================================
// VEGETAÇÃO 3D (Fase 2 gráfica): grama, capim alto, flores, arbustos e plantas pequenas
//
// Como funciona (tudo calculado UMA vez, quando o chunk é criado; nada pesado por quadro):
//  - Cada chunk de detalhe total ganha UMA malha de vegetação (1 desenho por chunk) com o material compartilhado.
//    É a mesma ideia do "Etapa 0" dos objetos: as peças são juntadas, a cor vai nos vértices.
//    A malha é apagada junto com o chunk (limpar() em chunks.js dispõe a geometria).
//  - DISTRIBUIÇÃO DETERMINÍSTICA: o mundo é dividido numa grade de células de 0,8 m (índices do MUNDO, não do chunk).
//    Cada célula tem seu próprio sorteio, vindo só da semente do mapa e do índice da célula, sempre na mesma ordem.
//    Então a vegetação de um lugar sai idêntica em qualquer ordem de carregamento e sem emenda na borda dos chunks.
//    Nunca se usa Math.random. O corte por qualidade usa a "prioridade" do tufo: o perfil Fraco é um subconjunto do Forte.
//  - Os modelos são lâminas de 1 triângulo (base escura = oclusão assada, ponta clara). As bases pisam na altura REAL do chão
//    (alturaEm em cada ponto): nada flutua nem fica enterrado.
//  - VENTO no vertex shader (onBeforeCompile do MeshLambertMaterial): só a ponta se move. A mesma conta também faz as pontas
//    mais longe do jogador afundarem no chão (as plantas "crescem" ao chegar perto): some sem estalo antes do fim do chunk.
//    3 níveis, escolhidos pelo perfil de qualidade: 0 = sem vento (Fraco), 1 = ondas simples (Médio), 2 = ondas + rajadas (Forte).
//  - Cores: as mesmas funções da Fase 1 (tons.js: variarChao e sombraDeContato): a grama acompanha as manchas, as regiões
//    quentes/frias e a sombra das árvores do chão.
// Só mexe em visual. Não muda o relevo, os biomas, os objetos nem a colisão.
// =============================================================
import * as THREE from 'three';
import { alturaEm } from './altura.js';
import {
  SEMENTE, RAIO_MUNDO, NIVEL_AGUA, RESERVAS, semente3, aleatorio, ruido, fbm, pesosEm, idDoPeso, N_PESOS,
  LAGOS, naEstradaReal, ESTRADA, FUNDO_BLOQUEIO,
} from './gerador.js';
import { TRACADOS } from '../dungeon.js';
import { GELO, FLORESTA, ARQ, naTrilhaGelo } from '../biomas/lugares.js';
import { reservadoDeserto, OASIS } from '../biomas/deserto.js';
import { reservadoVulcao } from '../biomas/vulcao.js';
import { variarChao, sombraDeContato } from './tons.js';

const CEL = 0.8;                       // lado da célula do sorteio (m)
const S1 = SEMENTE ^ 0x7e6e7a1, S2 = SEMENTE ^ 0x2c9f4b3;
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const passo = (a, b, x) => { const k = lim((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const cores = (...hex) => hex.map((h) => new THREE.Color(h));

// ---------- as espécies de cada bioma ----------
// m = modelo · w = peso do sorteio · h = altura (m) · base/tip = cores (sorteadas) · cab = cor da cabeça (flores)
// cob = cobertura do bioma (0 a 1) · aberto = quanto o bioma tem de clareira sem nada (0 = nenhuma)
const ESP = {
  planta: { // Floresta "Mata de Véu-Âmbar": musgo, flores azuis e brancas, capim alto, samambaias, pontas âmbar
    cob: 1, aberto: 0.12,
    lista: [
      { m: 'tufo', w: 40, h: [0.28, 0.5], base: cores('#1d4a2e', '#21502f'), tip: cores('#5fb25a', '#74c466', '#4f9f66') },
      { m: 'tufo', w: 8, h: [0.3, 0.5], base: cores('#2a4a2a'), tip: cores('#c9a23a', '#d9b04a') }, // pontas âmbar
      { m: 'capim', w: 16, h: [0.55, 0.85], base: cores('#244f34'), tip: cores('#a6d474', '#b8de80') },
      { m: 'flor', w: 11, h: [0.2, 0.34], base: cores('#2a5a34'), tip: cores('#2a5a34'), cab: cores('#9db8ff', '#ffffff', '#ffd75a', '#ff9bc0') },
      { m: 'arbusto', w: 7, h: [0.4, 0.7], base: cores('#16392a'), tip: cores('#3a7a46', '#4a8a4e') },
      { m: 'folha', w: 18, h: [0.35, 0.6], base: cores('#1f5a38'), tip: cores('#4faa66', '#6fc470') },
    ],
  },
  raio: { // Gelo: tufos congelados, arbustos com neve nas pontas, flores de gelo pequenas
    cob: 0.5, aberto: 0.3,
    lista: [
      { m: 'tufo', w: 52, h: [0.22, 0.42], base: cores('#4f6e60', '#5d7a66'), tip: cores('#cfe6e0', '#e6f2f2', '#b8d4d0') },
      { m: 'capim', w: 12, h: [0.45, 0.7], base: cores('#8a7a4a'), tip: cores('#e6dcc0', '#d8c890') },
      { m: 'arbusto', w: 14, h: [0.3, 0.55], base: cores('#1d3a36'), tip: cores('#5f8f84', '#7fa89c', '#dcebf0') }, // verde-azulado, às vezes com neve em cima
      { m: 'flor', w: 5, h: [0.14, 0.24], base: cores('#5d7a66'), tip: cores('#5d7a66'), cab: cores('#8fd0ff', '#d8f0ff') },
      { m: 'seco', w: 17, h: [0.3, 0.5], base: cores('#6a5a4a'), tip: cores('#dfe6ee', '#c9d4dc') },
    ],
  },
  terra: { // Deserto "Areias de Djeser-Ra": escasso, seco e irregular
    cob: 0.4, aberto: 0.4,
    lista: [
      { m: 'tufo', w: 44, h: [0.22, 0.42], base: cores('#7a5a2a', '#8c6a30'), tip: cores('#d9bd6a', '#c8a24a', '#e6d08a') },
      { m: 'seco', w: 30, h: [0.3, 0.6], base: cores('#5f4220'), tip: cores('#a8844a', '#b99a54') },
      { m: 'folha', w: 8, h: [0.25, 0.42], base: cores('#4f6a44'), tip: cores('#9bb27a', '#86a068') }, // agave
      { m: 'arbusto', w: 14, h: [0.3, 0.5], base: cores('#5a3e22'), tip: cores('#a98c4c', '#8f7038') },
      { m: 'flor', w: 4, h: [0.14, 0.22], base: cores('#6a5a2a'), tip: cores('#6a5a2a'), cab: cores('#ffd54a', '#ff9a4a') },
    ],
  },
  fogo: { // Vulcânico "Caldeira de Ignis-Vael": quase nada; plantas resistentes só em manchas seguras
    cob: 0.7, aberto: 0.5,
    lista: [
      { m: 'tufo', w: 50, h: [0.2, 0.38], base: cores('#1f1a1a', '#26201f'), tip: cores('#5a4a44', '#4a3c38') },
      { m: 'tufo', w: 14, h: [0.2, 0.36], base: cores('#2a1a14'), tip: cores('#c8501a', '#d8641e') }, // brasa na ponta
      { m: 'seco', w: 22, h: [0.28, 0.5], base: cores('#2a1620'), tip: cores('#7a2a3a', '#8a3a44') },  // cardos
      { m: 'arbusto', w: 10, h: [0.28, 0.48], base: cores('#16141a'), tip: cores('#5a3a30', '#8a3a22') },
      { m: 'flor', w: 4, h: [0.14, 0.22], base: cores('#2a1a14'), tip: cores('#2a1a14'), cab: cores('#ff7a2a', '#ffc04a') },
    ],
  },
  agua: { // Arquipélago "Marés de Safira": mata tropical no alto, capim de duna na praia
    cob: 0.85, aberto: 0.15,
    lista: [
      { m: 'tufo', w: 36, h: [0.28, 0.5], base: cores('#1f6a30', '#216e34'), tip: cores('#6fd05a', '#9be06a', '#3fb04a') },
      { m: 'capim', w: 16, h: [0.55, 0.85], base: cores('#2a7a3a'), tip: cores('#b8e070', '#9bd06a') },
      { m: 'folha', w: 20, h: [0.4, 0.7], base: cores('#1f7a38'), tip: cores('#58c868', '#78d878') },
      { m: 'flor', w: 14, h: [0.22, 0.38], base: cores('#2a7a3a'), tip: cores('#2a7a3a'), cab: cores('#ff5f8a', '#ffb347', '#ffffff', '#ff4f4f') },
      { m: 'arbusto', w: 8, h: [0.4, 0.7], base: cores('#1a5a2e'), tip: cores('#4faa56', '#60c060') },
    ],
  },
};
// Na praia do Arquipélago (areia): só capim de duna, bem esparso
const PRAIA = {
  cob: 0.3, aberto: 0.4,
  lista: [
    { m: 'tufo', w: 70, h: [0.22, 0.4], base: cores('#7a8a44'), tip: cores('#d8d890', '#c8c878') },
    { m: 'capim', w: 16, h: [0.45, 0.7], base: cores('#8a9a4a'), tip: cores('#e6e2a0') },
    { m: 'flor', w: 14, h: [0.16, 0.26], base: cores('#6a8a44'), tip: cores('#6a8a44'), cab: cores('#ffffff', '#ffd75a') },
  ],
};
for (const e of [...Object.values(ESP), PRAIA]) { e.soma = 0; for (const s of e.lista) e.soma += s.w; }

// ---------- zonas onde a vegetação nunca nasce (peças únicas dos biomas) ----------
// Só matemática fixa (nada que muda com o jogo): a vegetação de um lugar não pode depender do que já foi carregado.
const ZONAS = [];
{
  const z = (p, r) => { if (p && Number.isFinite(p.x)) ZONAS.push({ x: p.x, z: p.z, r }); };
  z(GELO.acamp, GELO.acamp.r + 5); z(GELO.arco, 8); z(GELO.fonte, 8);
  if (GELO.lago) z(GELO.lago, GELO.lago.r + 1);
  if (FLORESTA.catedral) z(FLORESTA.catedral, FLORESTA.catedral.r + 4);
  if (FLORESTA.ponte) z(FLORESTA.ponte, FLORESTA.ponte.w + 9);
  if (FLORESTA.pantano) z(FLORESTA.pantano, FLORESTA.pantano.r + 1.5);
  if (ARQ.enseada.costa) z(ARQ.enseada.costa, 26);
  z(ARQ.vulcao, 28); z(ARQ.arco, 14); z(ARQ.farol, 16); z(ARQ.nau, 12); z(ARQ.atol, 16);
  for (const r of RESERVAS) z(r, (r.r || 3) + 0.5);
}
const dentroDaCaixa = (p, x, z, m) => { // piso de madeira (píer/deque): retângulo girado
  const dx = x - p.x, dz = z - p.z, c = Math.cos(p.a), s = Math.sin(p.a);
  return Math.abs(dx * c - dz * s) < p.hx + m && Math.abs(dx * s + dz * c) < p.hz + m;
};

// ---------- o material compartilhado, com vento ----------
// uniforms compartilhados por todos os chunks: o tempo, o jogador e a distância em que as plantas somem
export const UNI_VEG = { uTempo: { value: 0 }, uJog: { value: new THREE.Vector3(0, 1e5, 0) }, uFade: { value: new THREE.Vector2(18, 30) } };
const MATERIAIS = {};
export function materialVegetacao(vento) {
  if (MATERIAIS[vento]) return MATERIAIS[vento];
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, UNI_VEG);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 veg;   // x = quanto balança (0 base ... 1 ponta) · y = prioridade do tufo (0 a 1) · z = peso de afundar com a distância
uniform float uTempo; uniform vec3 uJog; uniform vec2 uFade;`)
      // luz: normal quase para cima (a grama recebe a luz do chão) + um pouco da direção da lâmina (dá volume)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) * 0.95 + normal * 0.55);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ // a malha do chunk fica na origem: "transformed" já está em coordenadas do mundo
  float d = distance(transformed.xz, uJog.xz);
  float lim = uFade.x + (uFade.y - uFade.x) * veg.y;       // cada tufo some numa distância um pouco diferente (some aos poucos)
  float vis = 1.0 - smoothstep(lim - 6.0, lim, d);
  transformed.y -= (1.0 - vis) * 1.6 * veg.z;               // as pontas afundam no chão
  ${vento > 0 ? `float f = veg.x * vis;
  float ph = transformed.x * 0.37 + transformed.z * 0.29;
  float mi = 0.5 + 0.5 * sin(transformed.x * 0.11 - transformed.z * 0.13);   // velocidades diferentes de um lugar para o outro
  float s = sin(uTempo * 1.25 + ph) * mi + sin(uTempo * 1.9 + ph * 1.7 + 1.3) * (1.0 - mi);
  ${vento > 1 ? `float raj = smoothstep(0.3, 1.0, sin(uTempo * 0.45 + transformed.x * 0.045 + transformed.z * 0.03)); // sopro que passa
  s = s * (0.75 + 0.45 * raj) + raj * 0.45 + 0.25 * sin(uTempo * 3.3 + ph * 2.4);` : ''}
  transformed.x += s * 0.085 * f; transformed.z += s * 0.04 * f; transformed.y -= abs(s) * 0.02 * f;` : ''}
}`);
    // as duas faces recebem a mesma luz (a lâmina é fina e vista dos dois lados)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  m.customProgramCacheKey = () => 'vegetacao' + vento;
  MATERIAIS[vento] = m;
  return m;
}

// ---------- o acumulador de vértices ----------
class Buf {
  constructor(n) {
    this.cap = n; this.n = 0;
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.nr = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    this.rank = 0; this.orig = [];                 // orig = onde nasceu cada tufo (x, z): para os testes
  }
  crescer() {
    this.cap *= 2;
    for (const k of ['p', 'c', 'nr', 'v']) { const a = new Float32Array(this.cap * 3); a.set(this[k]); this[k] = a; }
  }
  // um vértice: posição, cor, direção da lâmina (normal), quanto balança e o peso de afundar
  vert(x, y, z, col, mult, nx, ny, nz, flex, sink) {
    if (this.n >= this.cap) this.crescer();
    const i = this.n++ * 3;
    this.p[i] = x; this.p[i + 1] = y; this.p[i + 2] = z;
    this.c[i] = col.r * mult; this.c[i + 1] = col.g * mult; this.c[i + 2] = col.b * mult;
    this.nr[i] = nx; this.nr[i + 1] = ny; this.nr[i + 2] = nz;
    this.v[i] = flex; this.v[i + 1] = this.rank; this.v[i + 2] = sink;
  }
}

// ---------- os modelos ----------
const AO_BASE = 0.55;                  // a base da planta é mais escura (oclusão assada)
const _a = new THREE.Color(), _b = new THREE.Color(), _m = new THREE.Color(), _p = new THREE.Color(), _q = new THREE.Color(); // _a/_b: cor da planta; _m/_p/_q: temporárias dos modelos
const chao = (x, z) => alturaEm(x, z) - 0.03; // a base entra um pouquinho no chão

// uma lâmina (1 triângulo): base larga no chão, ponta curvada para fora
function lamina(B, rng, x, z, ang, rad, h, larg, curva, cb, ct, sombra) {
  const ca = Math.cos(ang), sa = Math.sin(ang), bx = x + ca * rad, bz = z + sa * rad;
  const tx = -sa * larg * 0.5, tz = ca * larg * 0.5;
  const ox = ca * curva * h, oz = sa * curva * h;                 // a ponta cai para fora
  const sw = (rng() - 0.5) * 0.2 * h;                              // e um pouco de lado
  const ax = bx + tx, az = bz + tz, cx = bx - tx, cz = bz - tz;
  B.vert(ax, chao(ax, az), az, cb, AO_BASE * sombra, ca, 0, sa, 0, 0);
  B.vert(cx, chao(cx, cz), cz, cb, AO_BASE * sombra, ca, 0, sa, 0, 0);
  B.vert(bx + ox - sa * sw, chao(bx, bz) + h, bz + oz + ca * sw, ct, sombra, ca, 0.2, sa, 1, 1);
}

function tufo(B, rng, x, z, h, nLam, cb, ct, sombra, largMult = 1, curva = 0.32) {
  const a0 = rng() * 6.283;
  for (let i = 0; i < nLam; i++) {
    const hh = h * (0.7 + rng() * 0.5);
    _m.copy(ct).multiplyScalar(0.88 + rng() * 0.24);
    lamina(B, rng, x, z, a0 + (i / nLam) * 6.283 + (rng() - 0.5) * 0.7, 0.03 + rng() * 0.07, hh, (0.1 + 0.17 * hh) * largMult, curva * (0.6 + rng() * 0.8), cb, _m, sombra);
  }
}

// capim alto: lâminas mais finas, mais altas, com a ponta bem dobrada
const capim = (B, rng, x, z, h, nLam, cb, ct, sombra) => tufo(B, rng, x, z, h, nLam, cb, ct, sombra, 0.55, 0.5);

// planta seca/espinhos: palitos finos que se abrem
function seco(B, rng, x, z, h, nLam, cb, ct, sombra) {
  const a0 = rng() * 6.283;
  for (let i = 0; i < nLam; i++) {
    const hh = h * (0.6 + rng() * 0.6);
    lamina(B, rng, x, z, a0 + (i / nLam) * 6.283 + (rng() - 0.5) * 0.6, 0.02 + rng() * 0.04, hh, 0.05 + 0.04 * hh, 0.55 + rng() * 0.5, cb, ct, sombra);
  }
}

// flor: caule fino + cabeça de pétalas (pirâmide baixa com o miolo amarelo)
function flor(B, rng, x, z, h, nPet, cb, cabeca, sombra) {
  const y0 = chao(x, z), inc = 0.04 + rng() * 0.07, a = rng() * 6.283;
  const hx = x + Math.cos(a) * inc * h * 3, hz = z + Math.sin(a) * inc * h * 3, yh = y0 + h;
  // caule
  B.vert(x - 0.012, y0, z, cb, AO_BASE * sombra, 0, 1, 0, 0, 0);
  B.vert(x + 0.012, y0, z, cb, AO_BASE * sombra, 0, 1, 0, 0, 0);
  B.vert(hx, yh - 0.02, hz, cb, 0.9 * sombra, 0, 1, 0, 1, 1);
  const rr = 0.065 + h * 0.12, a1 = rng() * 6.283;
  _p.copy(cabeca).multiplyScalar(0.9 + rng() * 0.2);
  _q.setRGB(0.9, 0.62, 0.05); // miolo amarelo (cor linear)
  for (let i = 0; i < nPet; i++) {
    const t0 = a1 + (i / nPet) * 6.283, t1 = a1 + ((i + 1) / nPet) * 6.283;
    B.vert(hx + Math.cos(t0) * rr, yh - 0.02, hz + Math.sin(t0) * rr, _p, sombra, Math.cos(t0), 0.5, Math.sin(t0), 1, 1);
    B.vert(hx + Math.cos(t1) * rr, yh - 0.02, hz + Math.sin(t1) * rr, _p, sombra, Math.cos(t1), 0.5, Math.sin(t1), 1, 1);
    B.vert(hx, yh + 0.035, hz, _q, sombra, 0, 1, 0, 1, 1);
  }
}

// arbusto: cúpula baixa de folhagem (poucos anéis, vértices tortos para não parecer uma bola perfeita)
function arbusto(B, rng, x, z, h, nAneis, nLado, cb, ct, sombra) {
  const r = h * (0.6 + rng() * 0.35), a0 = rng() * 6.283;
  const base = [], meio = [];
  for (let i = 0; i < nLado; i++) {
    const a = a0 + (i / nLado) * 6.283 + (rng() - 0.5) * 0.5, rb = r * (0.7 + rng() * 0.6);
    const px = x + Math.cos(a) * rb, pz = z + Math.sin(a) * rb;
    base.push({ x: px, y: chao(px, pz), z: pz, a });
    const rm = r * (0.45 + rng() * 0.35), mx = x + Math.cos(a + 0.2) * rm, mz = z + Math.sin(a + 0.2) * rm;
    meio.push({ x: mx, y: chao(x, z) + h * (0.4 + rng() * 0.5), z: mz, a });
  }
  const ty = chao(x, z) + h * (0.95 + rng() * 0.15);
  const vb = (p, col, mult, flex, sink) => B.vert(p.x, p.y, p.z, col, mult * sombra, p.nx ?? Math.cos(p.a), 0.5, p.nz ?? Math.sin(p.a), flex, sink);
  const cm = _p.copy(cb).lerp(ct, 0.5); // cor do meio
  const topo = { x: x + (rng() - 0.5) * 0.06, y: ty, z: z + (rng() - 0.5) * 0.06, a: 0, nx: 0, nz: 0 };
  if (nAneis < 2) { // simples: pirâmide
    for (let i = 0; i < nLado; i++) { const j = (i + 1) % nLado; vb(base[i], cb, AO_BASE, 0, 0); vb(base[j], cb, AO_BASE, 0, 0); vb(topo, ct, 1, 0.5, 1); }
    return;
  }
  for (let i = 0; i < nLado; i++) {
    const j = (i + 1) % nLado, k = 0.88 + rng() * 0.2;
    vb(base[i], cb, AO_BASE, 0, 0); vb(base[j], cb, AO_BASE, 0, 0); vb(meio[i], cm, k, 0.25, 0.5);
    vb(base[j], cb, AO_BASE, 0, 0); vb(meio[j], cm, k, 0.25, 0.5); vb(meio[i], cm, k, 0.25, 0.5);
    vb(meio[i], cm, k, 0.25, 0.5); vb(meio[j], cm, k, 0.25, 0.5); vb(topo, ct, 1, 0.5, 1);
  }
}

// planta de folhas largas (samambaia, folha tropical, agave): folhas em losango que se abrem e caem na ponta
function folha(B, rng, x, z, h, nF, nTri, cb, ct, sombra) {
  const a0 = rng() * 6.283;
  for (let i = 0; i < nF; i++) {
    const a = a0 + (i / nF) * 6.283 + (rng() - 0.5) * 0.5, ca = Math.cos(a), sa = Math.sin(a);
    const comp = h * (0.9 + rng() * 0.5), larg = comp * 0.38, alt = h * (0.55 + rng() * 0.3);
    const bx = x + ca * 0.03, bz = z + sa * 0.03, y0 = chao(bx, bz);
    const mx = bx + ca * comp * 0.5, mz = bz + sa * comp * 0.5, my = y0 + alt;
    const tx = bx + ca * comp, tz = bz + sa * comp, ty = y0 + alt * 0.55;      // a ponta cai
    const lx = mx - sa * larg * 0.5, lz = mz + ca * larg * 0.5, rx = mx + sa * larg * 0.5, rz = mz - ca * larg * 0.5;
    _m.copy(ct).multiplyScalar(0.88 + rng() * 0.24);
    const nrm = [ca * 0.5, 1, sa * 0.5];
    const V = (px, py, pz, col, mult, fl, sk) => B.vert(px, py, pz, col, mult * sombra, nrm[0], nrm[1], nrm[2], fl, sk);
    V(bx, y0, bz, cb, AO_BASE, 0, 0); V(lx, my, lz, _m, 0.9, 0.5, 0.5); V(rx, my, rz, _m, 0.9, 0.5, 0.5);
    if (nTri > 1) { V(lx, my, lz, _m, 0.9, 0.5, 0.5); V(tx, ty, tz, _m, 1.05, 1, 1); V(rx, my, rz, _m, 0.9, 0.5, 0.5); }
  }
}

// ---------- a pergunta "dá para nascer planta aqui?" ----------
const IDS = Array.from({ length: N_PESOS }, (_, i) => idDoPeso(i));
const I_CAMPO = N_PESOS - 1;

// ---------- o chunk ----------
const NG = 9, PG = 4;                  // grade de 9 x 9 pontos (de 4 em 4 m) onde se calculam os pesos de bioma uma vez só
const S3 = SEMENTE ^ 0x5a17c3;
const gP = new Float32Array(NG * NG * N_PESOS), gCob = new Float32Array(NG * NG), gAb = new Float32Array(NG * NG);

// ch = o chunk · cfg = q.vegetacao do perfil · oclusores = a lista de sombras das árvores (a mesma do chão) · mundo = o Mundo (para os pisos)
export function criarVegetacao(ch, cfg, oclusores, mundo) {
  if (!cfg || cfg.dens <= 0) return null;
  const T = 32, x0 = ch.cx * T, z0 = ch.cz * T, x1 = x0 + T, z1 = z0 + T;
  // 1) a grade grossa: peso de cada bioma, cobertura e clareira (os pesos de bioma são o cálculo mais caro: 81 vezes por chunk, não por planta)
  //    Os pontos da grade são do MUNDO (múltiplos de 4 m): dois chunks vizinhos calculam o mesmo valor na borda, sem emenda.
  let soAgua = true, reino = true;
  for (let iz = 0; iz < NG; iz++) for (let ix = 0; ix < NG; ix++) {
    const x = x0 + ix * PG, z = z0 + iz * PG, k = iz * NG + ix, P = pesosEm(x, z);
    let cob = 0, ab = 0;
    for (let i = 0; i < N_PESOS; i++) {
      gP[k * N_PESOS + i] = P[i];
      if (i < I_CAMPO) { const e = ESP[IDS[i]]; if (e) { cob += P[i] * e.cob; ab += P[i] * e.aberto; } }
    }
    gCob[k] = cob; gAb[k] = ab;
    if (P[I_CAMPO] < 0.9) reino = false;
    if (alturaEm(x, z) > NIVEL_AGUA + 0.4) soAgua = false;
  }
  if (reino || soAgua) return null;                               // dentro do Reino ou só água: nada a fazer
  // 2) as reservas que tocam este chunk (listas curtas, calculadas uma vez)
  const zonas = ZONAS.filter((o) => o.x + o.r > x0 && o.x - o.r < x1 && o.z + o.r > z0 && o.z - o.r < z1);
  const lagos = LAGOS.filter((L) => L.x + L.r + 1 > x0 && L.x - L.r - 1 < x1 && L.z + L.r + 1 > z0 && L.z - L.r - 1 < z1);
  const obst = [];
  for (const o of ch.dados.obst) obst.push(o.x, o.z, o.r + 0.3);
  for (const r of ch.dados.recs) { // pedras e cactos do próprio chunk (a grama não atravessa)
    if (r.t === 'pedra' || r.t === 'cacto') obst.push(r.x, r.z, Math.max(r.sx, r.sz) * (r.t === 'pedra' ? 0.85 : 0.4) + 0.15);
  }
  const pisos = (mundo?.pisos || []).filter((p) => Math.hypot(p.x - (x0 + 16), p.z - (z0 + 16)) < Math.max(p.hx, p.hz) + 30);
  const tracados = TRACADOS.filter((t) => { for (let iz = 0; iz < NG; iz += 2) for (let ix = 0; ix < NG; ix += 2) if (t.fora(x0 + ix * PG, z0 + iz * PG) < 30) return true; return false; });
  const tem = (t) => cfg.tipos.includes(t);
  const B = new Buf(2048);
  let tufos = 0;
  const cMax = cfg.dens;                                      // fração máxima de células com planta neste perfil
  const i0 = Math.floor(x0 / CEL), i1 = Math.ceil(x1 / CEL), j0 = Math.floor(z0 / CEL), j1 = Math.ceil(z1 / CEL);
  for (let ix = i0; ix < i1; ix++) for (let iz = j0; iz < j1; iz++) {
    // --- sorteio barato da célula: a prioridade e a posição (só dependem da semente e do índice da célula) ---
    const r8 = semente3(S1, ix, iz) / 2147483647;             // a "prioridade" da célula (decide quem entra em cada perfil)
    if (r8 >= cMax) continue;
    const x = (ix + 0.08 + 0.84 * semente3(S3, ix, iz) / 2147483647) * CEL, z = (iz + 0.08 + 0.84 * semente3(S3 + 1, ix, iz) / 2147483647) * CEL;
    if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
    // --- a densidade no ponto: a grade grossa (interpolada) + clareiras e manchas ---
    const gx = (x - x0) / PG, gz = (z - z0) / PG, ci = Math.min(NG - 2, Math.floor(gx)), cj = Math.min(NG - 2, Math.floor(gz)), fx = gx - ci, fz = gz - cj;
    const k00 = cj * NG + ci, k10 = k00 + 1, k01 = k00 + NG, k11 = k01 + 1;
    const w00 = (1 - fx) * (1 - fz), w10 = fx * (1 - fz), w01 = (1 - fx) * fz, w11 = fx * fz;
    const cob = gCob[k00] * w00 + gCob[k10] * w10 + gCob[k01] * w01 + gCob[k11] * w11;
    const aberto = gAb[k00] * w00 + gAb[k10] * w10 + gAb[k01] * w01 + gAb[k11] * w11;
    const clareira = passo(-0.5 + aberto, -0.05 + aberto, fbm(x / 26, z / 26, S1 + 5, 2));
    const mancha = 0.55 + 0.45 * ruido(x / 8, z / 8, S1 + 9);
    let dens = cob * clareira * mancha;
    if (r8 / cMax >= dens) continue;
    // --- o chão: altura, água, ladeira ---
    const h = alturaEm(x, z);
    if (h < NIVEL_AGUA + 0.4) continue;                       // água, rio e a lama da margem
    const a1 = alturaEm(x + 0.7, z), a2 = alturaEm(x - 0.7, z), a3 = alturaEm(x, z + 0.7), a4 = alturaEm(x, z - 0.7);
    const sx = (a1 - a2) / 1.4, sz = (a3 - a4) / 1.4, inc = 1 / Math.sqrt(1 + sx * sx + sz * sz);
    if (inc < 0.7) continue;                                   // ladeira: rocha, não grama
    dens *= passo(0.7, 0.88, inc);
    if (r8 / cMax >= dens) continue;
    if (x * x + z * z > (RAIO_MUNDO - 6) * (RAIO_MUNDO - 6) || x * x + z * z < 108 * 108) continue; // borda do mundo e o Reino
    // --- que bioma? (pesos interpolados da grade grossa) ---
    const rB = semente3(S2 + 7, ix, iz) / 2147483647;
    let id = 'planta', r = rB, achou = false;
    for (let i = 0; i < N_PESOS; i++) {
      r -= gP[k00 * N_PESOS + i] * w00 + gP[k10 * N_PESOS + i] * w10 + gP[k01 * N_PESOS + i] * w01 + gP[k11 * N_PESOS + i] * w11;
      if (r <= 0) { id = IDS[i]; achou = true; break; }
    }
    if (!achou || id === 'campo') continue;
    let esp = ESP[id];
    if (id === 'agua' && h < 1.3) { esp = PRAIA; dens = dens / Math.max(0.05, cob) * PRAIA.cob; if (r8 / cMax >= dens) continue; } // a areia da praia
    if (id === 'raio') { dens *= 1 - passo(7, 12, h); if (r8 / cMax >= dens) continue; } // nos picos não nasce nada
    if (id === 'fogo') { dens *= passo(-0.05, 0.3, fbm(x / 20, z / 20, S1 + 13, 2)); if (r8 / cMax >= dens) continue; } // só pequenas ilhas de vegetação
    // --- reservas: construções, caminhos, rios, lagos, lava ---
    let bloq = false;
    for (let k = 0; k < zonas.length && !bloq; k++) { const o = zonas[k]; if (Math.hypot(x - o.x, z - o.z) < o.r) bloq = true; }
    for (let k = 0; k < lagos.length && !bloq; k++) { const L = lagos[k]; if (Math.hypot(x - L.x, z - L.z) < L.r + 0.6) bloq = true; }
    for (let k = 0; k < obst.length && !bloq; k += 3) if (Math.hypot(x - obst[k], z - obst[k + 1]) < obst[k + 2]) bloq = true;
    for (let k = 0; k < pisos.length && !bloq; k++) if (dentroDaCaixa(pisos[k], x, z, 0.8)) bloq = true;
    if (bloq) continue;
    { const e = naEstradaReal(x, z); if (e.dentro && e.lat < ESTRADA.largura + 1.2) continue; }
    for (let k = 0; k < tracados.length; k++) if (tracados[k].reservado(x, z) || tracados[k].perto(x, z)) { bloq = true; break; }
    if (bloq) continue;
    if (id === 'raio' && naTrilhaGelo(x, z) < 3.2) continue;
    if (id === 'terra' && (reservadoDeserto(x, z) || (OASIS && Math.hypot(x - OASIS.x, z - OASIS.z) < OASIS.r + 2.5))) continue;
    if (id === 'fogo') {                                       // a lava, o ácido e a trilha: longe
      if (reservadoVulcao(x, z)) continue;
      const lava = NIVEL_AGUA + 0.6;
      if (alturaEm(x + 2.5, z) < lava || alturaEm(x - 2.5, z) < lava || alturaEm(x, z + 2.5) < lava || alturaEm(x, z - 2.5) < lava || h < FUNDO_BLOQUEIO + 3) continue;
    }

    // --- que planta? (o resto do sorteio: sempre a mesma sequência de números para esta célula) ---
    const rng = aleatorio(semente3(S2, ix, iz));
    const r3 = rng(), r5 = rng(), r6 = rng(), r7 = rng(), rRank = rng(), rN = rng();
    const fMancha = 0.2 + 1.6 * passo(-0.1, 0.5, ruido(x / 11, z / 11, S1 + 21)); // as flores nascem em canteiros
    let pick = null, somaAj = 0;
    for (const s of esp.lista) somaAj += s.w * (s.m === 'flor' ? fMancha : 1);
    let alvo = r3 * somaAj;
    for (const s of esp.lista) { alvo -= s.w * (s.m === 'flor' ? fMancha : 1); if (alvo <= 0) { pick = s; break; } }
    if (!pick) pick = esp.lista[0];
    let m = pick.m;
    if (!tem(m)) m = 'tufo'; // o perfil Fraco só tem os modelos simples
    const spec = m === pick.m ? pick : esp.lista.find((s) => s.m === m) || esp.lista[0];

    // --- cor (as funções da Fase 1: manchas, quente/frio, sombra das árvores) ---
    _a.copy(spec.base[Math.floor(r6 * spec.base.length)]); _b.copy(spec.tip[Math.floor(r7 * spec.tip.length)]);
    variarChao(_a, x, h, z); variarChao(_b, x, h, z);
    const sombra = oclusores.length ? 0.65 + 0.35 * sombraDeContato(oclusores, x, z) : 1;
    const hh = (spec.h[0] + (spec.h[1] - spec.h[0]) * r5) * (0.9 + 0.35 * mancha) * 1.2;
    B.rank = rRank; B.orig.push(x, z);
    const n = (a, b) => a + Math.floor(rN * (b - a + 1)); // número de lâminas, sorteado
    if (m === 'tufo') tufo(B, rng, x, z, hh, n(cfg.laminas[0], cfg.laminas[1]), _a, _b, sombra);
    else if (m === 'capim') capim(B, rng, x, z, hh, n(cfg.laminas[0] + 1, cfg.laminas[1] + 1), _a, _b, sombra);
    else if (m === 'seco') seco(B, rng, x, z, hh, n(4, 6), _a, _b, sombra);
    else if (m === 'flor') { _b.copy(spec.cab[Math.floor(r7 * spec.cab.length)]); flor(B, rng, x, z, hh, cfg.petalas, _a, _b, sombra); }
    else if (m === 'arbusto') arbusto(B, rng, x, z, hh, cfg.aneis, cfg.ladoArbusto, _a, _b, sombra);
    else if (m === 'folha') folha(B, rng, x, z, hh, cfg.folhas[0] + Math.floor(rN * (cfg.folhas[1] - cfg.folhas[0] + 1)), cfg.folhas[2], _a, _b, sombra);
    tufos++;
    if (tufos >= cfg.max) break;
  }
  if (!B.n) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(B.p.slice(0, B.n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(B.c.slice(0, B.n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(B.nr.slice(0, B.n * 3), 3));
  g.setAttribute('veg', new THREE.BufferAttribute(B.v.slice(0, B.n * 3), 3));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 1.2;                                // folga do vento e das plantas mais altas
  const mesh = new THREE.Mesh(g, materialVegetacao(cfg.vento));
  mesh.userData.tufos = tufos;
  mesh.userData.origens = new Float32Array(B.orig);
  mesh.name = 'vegetacao';
  return mesh;
}

// Só para os testes: as plantas de um chunk como lista (posição, espécie), sem criar nada 3D
export function listarVegetacao(ch, cfg, oclusores, mundo) {
  const m = criarVegetacao(ch, cfg, oclusores, mundo);
  if (!m) return [];
  const p = m.geometry.attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 3) out.push(p[i], p[i + 1], p[i + 2]);
  m.geometry.dispose();
  return out;
}
