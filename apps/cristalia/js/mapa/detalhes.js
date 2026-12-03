// =============================================================
// DETALHES DOS BIOMAS (Fase 3 gráfica): variedade de pedras e árvores + peças pequenas novas
//
// REGRA DE OURO: nada aqui usa o sorteio (rng) do chunk. Aquele sorteio decide ONDE fica cada árvore,
// pedra e obstáculo do mapa; se ele mudasse, o mapa de todo mundo mudaria. Aqui cada escolha vem de um
// "hash" da posição (hash2) ou de um sorteio PRÓPRIO do chunk (outra semente). Então:
//   - as árvores, pedras e obstáculos de antes continuam exatamente nos mesmos lugares;
//   - as variações e as peças novas também saem sempre iguais (mesma semente = mesmo mapa).
//
//  1) VARIANTES DE FORMA: pedras, copas e montinhos têm 6 formatos (a mesma forma base com os pontos
//     empurrados por um ruído). São criadas UMA vez e servem para todos os chunks (mesmo número de triângulos).
//  2) ÁRVORES DEFORMADAS: cada árvore fica um pouco mais alta/baixa e mais fina/larga (pela posição).
//  3) PEÇAS NOVAS (todas juntadas nas malhas que o chunk já tem: quase nenhum desenho a mais):
//     Floresta: pinheiro-da-mata (galhos em camadas), árvore de copa em cachos, toco com cogumelos, raízes, moitas.
//     Deserto: eufórbia-candelabro, tamareira-anã, crânio, pedrinhas claras (combinam com o Egito: sem cactos).
//     Vulcânico: rachaduras com lava, pedrinhas de obsidiana, blocos de basalto.
//     Gelo: arbustos de galhos com geada, lascas de gelo na beira dos lagos, pingentes nas rochas, pinheiro jovem.
//     Arquipélago: rochas na beira do mar, conchas e pedrinhas, moitas tropicais.
//  Colisão: só as peças grandes (árvores novas, rochas grandes) bloqueiam; o resto é enfeite.
// =============================================================
import * as THREE from 'three';
import { CONFIG_MAPA } from './config.js';
import { semIndice } from '../biomas/comum.js';

const S = (CONFIG_MAPA.semente | 0) ^ 0x6b43a9b5;

// formas novas (entram na lista de formas dos chunks com o prefixo u_)
export const FORMAS = {
  plano: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), // 2 triângulos deitados (as rachaduras)
};

// número de 0 a 1 que depende só da posição (e de "s"): sempre o mesmo
export function hash2(x, z, s = 0) {
  let h = (Math.imul(Math.round(x * 16) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 16) | 0, 0x165667b1) ^ Math.imul((S + s) | 0, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// um sorteio próprio (para as peças novas), começando de uma posição
export function sorteioDe(x, z, s = 0) {
  let a = Math.floor(hash2(x, z, s) * 2147483647) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 1) variantes de forma ----------
const N_VAR = 6;
// quanto cada forma pode ser empurrada (pedras mais, copas menos)
const DEFORMAVEIS = { pedra: 0.24, u_dode: 0.24, u_ico: 0.2, copa: 0.16, u_esf: 0.12 };
const VARIANTES = {};
function criarVariantes(nome, base) {
  const amp = DEFORMAVEIS[nome], lista = [];
  const g0 = semIndice(base);
  const p0 = g0.attributes.position;
  g0.computeBoundingBox();
  const raio = Math.max(-g0.boundingBox.min.y, g0.boundingBox.max.y) || 1;
  for (let v = 0; v < N_VAR; v++) {
    const g = g0.clone(), p = g.attributes.position;
    const f1 = 1.3 + v * 0.37, f2 = 2.6 + v * 0.53, ph = v * 1.7;
    // achatado embaixo (pedra sentada no chão), um lado mais esticado e "calombos" pela direção
    const sx = 1 + amp * 0.8 * Math.sin(v * 2.1), sz = 1 + amp * 0.8 * Math.cos(v * 1.3);
    for (let k = 0; k < p0.count; k++) {
      let x = p0.getX(k), y = p0.getY(k), z = p0.getZ(k);
      const l = Math.hypot(x, y, z) || 1, dx = x / l, dy = y / l, dz = z / l;
      const n = Math.sin(dx * f1 + ph) * Math.cos(dz * f1 - ph) + 0.5 * Math.sin(dy * f2 + dx * f2 + ph * 2);
      const k2 = 1 + amp * n;
      x *= k2 * sx; y *= k2; z *= k2 * sz;
      if (nome !== 'copa' && nome !== 'u_esf' && y < -raio * 0.45) y = -raio * 0.45 + (y + raio * 0.45) * 0.25; // a base fica mais reta
      p.setXYZ(k, x, y, z);
    }
    lista.push(g);
  }
  return lista;
}
// a forma de uma peça juntada: a original ou uma variante (pela posição dela)
export function formaDe(r, GEO) {
  if (r.m !== 'base' && r.m !== 'base_d') return semIndice(GEO[r.t]);
  if (!DEFORMAVEIS[r.t]) return semIndice(GEO[r.t]);
  if (!VARIANTES[r.t]) VARIANTES[r.t] = criarVariantes(r.t, GEO[r.t]);
  const v = Math.floor(hash2(r.x, r.z, 7) * (N_VAR + 1));
  return v === N_VAR ? semIndice(GEO[r.t]) : VARIANTES[r.t][v]; // 1 em 7 fica com a forma original
}

// ---------- 2) árvore deformada ----------
// devolve um "add" que estica a peça a partir do pé (x, y, z): fx = largura, fy = altura
export function addDeformado(add, x, y, z, fx, fy) {
  return (g, tipo, px, py, pz, sx, sy, sz, ...resto) => add(g, tipo, x + (px - x) * fx, y + (py - y) * fy, z + (pz - z) * fx, sx * fx, sy * fy, sz * fx, ...resto);
}
export function formaDaArvore(x, z) { return { fx: 0.86 + 0.28 * hash2(x, z, 11), fy: 0.84 + 0.36 * hash2(x, z, 12) }; }

// ---------- 3) as peças novas (formato do "Forno" dos biomas: add(forma, tipo, x, y, z, sx, sy, sz, rx, ry, rz, cor, pequena)) ----------
// tipos: 'n' = comum (cor nos vértices) · 'f' = lava acesa · 'i' = gelo (brilho ciano)
const sorteioL = (r, l) => l[Math.floor(r() * l.length)];
const PI = Math.PI;

// Pinheiro-da-mata: tronco alto e galhos em camadas caídas (como a 1ª referência da Floresta)
export function pinheiroMata(add, r, x, y, z, e) {
  const ry = r() * 6.28, H = (5.2 + r() * 1.6) * e;
  add('cilF', 'n', x, y + H * 0.45, z, 0.62 * e, H * 0.9, 0.62 * e, 0, ry, 0, sorteioL(r, ['#6a3e26', '#734429', '#5e3822']));
  const verdes = ['#24503a', '#2c5a40', '#335f45', '#2a5638']; // a paleta escura da Mata de Véu-Âmbar
  const n = 4;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), R = (2.2 - 1.5 * t) * e, yy = y + H * (0.36 + 0.58 * t);
    const c = verdes[(i + Math.floor(r() * 2)) % verdes.length];
    add('pinho', 'n', x, yy, z, R, 0.95 * e, R, 0, ry + i * 0.7, 0, c);                       // a camada
    if (i < 3) add('pinho', 'n', x, yy - 0.3 * e, z, R * 1.06, 0.4 * e, R * 1.06, 0, ry + i * 0.7 + 0.5, 0, '#1c3e2c'); // a ponta caída (mais escura)
  }
  add('pinho', 'n', x, y + H * 1.02, z, 0.45 * e, 1.1 * e, 0.45 * e, 0, ry, 0, '#3a6a44');
}
// Árvore de copa em cachos: tronco torto e a copa feita de vários tufos (2ª referência da Floresta)
export function arvoreCachos(add, r, x, y, z, e) {
  const ry = r() * 6.28, inc = 0.18 + r() * 0.12, cx = x + Math.cos(ry) * 0.5 * e, cz = z - Math.sin(ry) * 0.5 * e;
  const tronco = sorteioL(r, ['#6a4a32', '#5e4230', '#74503a']);
  add('cilF', 'n', x, y + 1.1 * e, z, 0.75 * e, 2.3 * e, 0.75 * e, 0, ry, inc, tronco);
  add('cilF', 'n', cx, y + 2.7 * e, cz, 0.5 * e, 1.6 * e, 0.5 * e, 0, ry + 1.2, -inc * 1.4, tronco);
  const verdes = ['#3a6a44', '#447a4a', '#2f5a3c', '#4f8a50', '#6a7a3a']; // com uma pontinha âmbar de vez em quando
  const n = 6 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = ry + i * 2.4, d = (i ? 1.1 + r() * 0.5 : 0) * e, s = (i ? 1.1 + r() * 0.5 : 1.6) * e;
    add('ico', 'n', cx + Math.cos(a) * d, y + (3.6 + (i ? r() * 0.9 - 0.3 : 0.6)) * e, cz + Math.sin(a) * d, s * 1.7, s * 1.25, s * 1.7, r(), r() * 6, 0, sorteioL(r, verdes));
  }
}
// Toco com cogumelos marrons (sem brilho)
export function tocoCogumelos(add, r, x, y, z, e) {
  const ry = r() * 6;
  add('cil6', 'n', x, y + 0.32 * e, z, 0.95 * e, 0.7 * e, 0.95 * e, 0, ry, 0, '#6a4a32');
  add('cil6', 'n', x, y + 0.68 * e, z, 0.86 * e, 0.04, 0.86 * e, 0, ry, 0, '#b8925e'); // os anéis do corte
  const n = 1 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = 0.5 * e, h = (0.18 + r() * 0.22) * e, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
    add('cone4', 'n', cx, y + h / 2, cz, 0.08 * e, h, 0.08 * e, PI, 0, 0, '#e8dcc0', true);
    add('cone', 'n', cx, y + h + 0.04 * e, cz, 0.5 * e, 0.16 * e, 0.5 * e, 0, a, 0, sorteioL(r, ['#c87a3a', '#a85a2a', '#6a4a5a']), true);
  }
}
// Raízes saindo do pé da árvore (deitadas, descendo para o chão)
export function raizes(add, r, x, y, z, e, cor = '#5a4030') {
  const n = 3, a0 = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.28 + r() * 0.5, len = (0.9 + r() * 0.5) * e, t = PI / 2 + 0.32;
    const dx = Math.cos(a), dz = -Math.sin(a);
    add('cone4', 'n', x + dx * (0.25 * e + len * 0.45), y + 0.14 * e, z + dz * (0.25 * e + len * 0.45), 0.34 * e, len, 0.2 * e, 0, a, -t, cor, true);
  }
}
// Moita: 2 ou 3 bolas de folhas
export function moita(add, r, x, y, z, e, verdes = ['#3f7a3a', '#4a8a40', '#356e34']) {
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = i ? 0.45 * e : 0, s = (0.7 + r() * 0.4) * e;
    add('ico', 'n', x + Math.cos(a) * d, y + s * 0.3, z + Math.sin(a) * d, s * 1.2, s * 0.8, s * 1.2, r(), r() * 6, 0, sorteioL(r, verdes), true);
  }
}
// Pedrinhas espalhadas (achatadas, meio enterradas)
export function seixos(add, r, x, y, z, e, cores) {
  const n = 1 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * 0.7 * e, s = (0.12 + r() * 0.18) * e;
    add('ico', 'n', x + Math.cos(a) * d, y + s * 0.15, z + Math.sin(a) * d, s * 1.3, s * 0.7, s, r(), r() * 6, 0, sorteioL(r, cores), true);
  }
}
// Eufórbia-candelabro (planta africana que parece cacto: combina com o deserto do Egito)
export function euforbia(add, r, x, y, z, e) {
  const c = sorteioL(r, ['#5f7a4a', '#6a8452', '#56704a']), H = (1.5 + r() * 0.7) * e;
  add('hex', 'n', x, y + H / 2, z, 0.34 * e, H, 0.34 * e, 0, r(), 0, c);
  const n = 2 + Math.floor(r() * 3), a0 = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.28, dx = Math.cos(a), dz = -Math.sin(a), yy = y + H * (0.4 + r() * 0.25), h2 = (0.6 + r() * 0.6) * e;
    add('hex', 'n', x + dx * 0.3 * e, yy, z + dz * 0.3 * e, 0.22 * e, 0.6 * e, 0.22 * e, 0, a, -PI / 2.6, c);
    add('hex', 'n', x + dx * 0.55 * e, yy + h2 / 2 + 0.1 * e, z + dz * 0.55 * e, 0.24 * e, h2, 0.24 * e, 0, a, 0, c);
    add('cone', 'n', x + dx * 0.55 * e, yy + h2 + 0.16 * e, z + dz * 0.55 * e, 0.22 * e, 0.16 * e, 0.22 * e, 0, 0, 0, '#c8a040', true); // florzinhas amarelas na ponta
  }
}
// Tamareira-anã: tronco curto e grosso com folhas compridas abrindo
export function tamareiraAna(add, r, x, y, z, e) {
  const h = (0.7 + r() * 0.5) * e;
  add('cil6', 'n', x, y + h / 2, z, 0.5 * e, h, 0.5 * e, 0, r(), 0, '#7a5a3a');
  add('ico', 'n', x, y + h, z, 0.55 * e, 0.4 * e, 0.55 * e, 0, r() * 6, 0, '#6a4e32');
  const n = 7 + Math.floor(r() * 3), a0 = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.28 + r() * 0.3, len = (1.2 + r() * 0.5) * e, t = PI / 2 - 0.55 - r() * 0.45;
    const dx = Math.cos(a), dz = -Math.sin(a), sob = Math.cos(t) * len * 0.5;
    add('cone4', 'n', x + dx * Math.sin(t) * len * 0.5, y + h + sob, z + dz * Math.sin(t) * len * 0.5, 0.32 * e, len, 0.05 * e, 0, a, -t, sorteioL(r, ['#6a8a3a', '#7a9a44', '#5f7f36']));
  }
}
// Crânio de boi esquecido na areia (raro)
export function cranio(add, r, x, y, z, e) {
  const ry = r() * 6.28, dx = Math.cos(ry), dz = -Math.sin(ry);
  add('ico', 'n', x, y + 0.12 * e, z, 0.42 * e, 0.3 * e, 0.34 * e, 0, ry, 0, '#ece6d6', true);
  add('ico', 'n', x + dx * 0.24 * e, y + 0.08 * e, z + dz * 0.24 * e, 0.26 * e, 0.18 * e, 0.22 * e, 0, ry, 0, '#e2dccb', true);
  for (const lado of [-1, 1]) {
    const lx = -dz * lado, lz = dx * lado;
    add('cone', 'n', x + lx * 0.32 * e, y + 0.22 * e, z + lz * 0.32 * e, 0.1 * e, 0.5 * e, 0.1 * e, 0, ry + (lado > 0 ? 0 : PI), -1.1, '#d8ccb4', true);
  }
}
// Rachadura com lava: segmentos finos em zigue-zague (a borda escura e o brilho por cima)
export function rachadura(add, r, x, z, e, alturaEm) {
  let a = r() * 6.28, px = x, pz = z;
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const len = (0.9 + r() * 0.8) * e, cx = px + Math.cos(a) * len / 2, cz = pz - Math.sin(a) * len / 2, y = alturaEm(cx, cz);
    const larg = (0.22 - i * 0.03) * e;
    add('plano', 'n', cx, y + 0.03, cz, len + 0.14, 1, larg * 2.4, 0, a, 0, '#141012', true);
    add('plano', 'f', cx, y + 0.05, cz, len, 1, larg, 0, a, 0, null, true);
    px += Math.cos(a) * len; pz -= Math.sin(a) * len; a += (r() - 0.5) * 1.3;
  }
}
// Rochas da beira do mar (meio dentro da água)
export function rochaCosteira(add, r, x, y, z, e) {
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = i ? (0.6 + r() * 0.5) * e : 0, s = (i ? 0.5 + r() * 0.4 : 1) * e;
    add('dode', 'n', x + Math.cos(a) * d, y + 0.15 * s, z + Math.sin(a) * d, s * 1.6, s * 1.15, s * 1.4, r(), r() * 6, 0.1, sorteioL(r, ['#a8a294', '#8f8a7c', '#b4ad9c', '#9a9282']));
  }
}
// Arbusto de galhos secos com geada (Gelo)
export function arbustoGelado(add, r, x, y, z, e) {
  const n = 4 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, t = 0.35 + r() * 0.5, h = (0.6 + r() * 0.4) * e, dx = Math.cos(a), dz = -Math.sin(a);
    add('cone4', 'n', x + dx * Math.sin(t) * h * 0.5, y + Math.cos(t) * h * 0.5, z + dz * Math.sin(t) * h * 0.5, 0.07 * e, h, 0.07 * e, 0, a, -t, '#6b5d52', true);
    add('octa', 'n', x + dx * Math.sin(t) * h, y + Math.cos(t) * h, z + dz * Math.sin(t) * h, 0.2 * e, 0.14 * e, 0.2 * e, 0, a, 0, '#eef6fb', true);
  }
  add('octa', 'n', x, y + 0.04, z, 1.1 * e, 0.16, 1 * e, 0, r() * 6, 0, '#e6eef6', true);
}
// Lascas de gelo na beira dos lagos congelados
export function lascasGelo(add, r, x, y, z, e) {
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * 0.6 * e, s = (0.35 + r() * 0.35) * e;
    add('octa', 'i', x + Math.cos(a) * d, y + s * 0.3, z + Math.sin(a) * d, s * 0.7, s * 1.4, s * 0.25, (r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8, null, true);
  }
}
// Pingentes de gelo embaixo da borda de neve de uma rocha
export function pingentes(add, r, x, y, z, raio) {
  const n = 2 + Math.floor(r() * 2), a0 = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * (1.2 + r() * 0.4), h = 0.25 + r() * 0.3;
    add('cone4', 'i', x + Math.cos(a) * raio, y - h / 2, z + Math.sin(a) * raio, 0.1, h, 0.1, PI, 0, 0, null, true);
  }
}
// Pinheiro jovem do Gelo (pequeno, com pouca neve)
export function pinheiroJovem(add, r, x, y, z, e) {
  const ry = r() * 6.28;
  add('tronco', 'n', x, y + 0.3 * e, z, 0.7 * e, 0.6 * e, 0.7 * e, 0, ry, 0, '#4a3a30');
  add('pinho', 'n', x, y + 1 * e, z, 0.8 * e, 1.3 * e, 0.8 * e, 0, ry, 0, '#2f5a4a');
  add('pinho', 'n', x, y + 1.7 * e, z, 0.55 * e, 1 * e, 0.55 * e, 0, ry + 0.5, 0, '#3a6a56');
  add('pinho', 'n', x, y + 1.95 * e, z, 0.38 * e, 0.5 * e, 0.38 * e, 0, ry, 0, '#eef4fa');
}
