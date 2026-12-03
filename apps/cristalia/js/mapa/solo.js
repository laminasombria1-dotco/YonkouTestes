// =============================================================
// SOLO (Fase 3 gráfica): o chão de cada bioma mais rico, sem perder o jeito low poly
//
//  1) CORES CONTÍNUAS: antes cada triângulo sorteava a sua cor sozinho (o chão parecia um xadrez).
//     Agora a cor é calculada em cada PONTO da grade do chão, por manchas suaves de ruído: os triângulos
//     vizinhos têm tons parecidos e a cor muda aos poucos (como nas artes de referência).
//     Tudo depende só da posição e da semente do mapa: o mesmo mapa sai sempre igual, sem emenda entre chunks.
//  2) NORMAIS SUAVES: a luz do chão usa uma mistura da face do triângulo (o "facetado" do low poly)
//     com a direção do relevo em volta (FACETA). O relevo e a colisão não mudam: só a luz.
//  3) TEXTURA DE DETALHE PROCEDURAL: uma imagem pequena (256 x 256), criada por código quando o jogo
//     abre (nada é baixado), com 4 "grãos" (um por canal):
//        R = areia ondulada · G = grama e terra · B = neve fofa · A = rocha rachada.
//     Cada ponto do chão diz quanto quer de cada grão (o atributo "sup"). O grão só muda o brilho
//     da cor (±15%) e some com a distância. Fraco: sem textura · Médio: 1 camada · Forte: 2 camadas.
//     Custo: o mesmo material e o mesmo 1 desenho por chunk; 1 ou 2 leituras de textura por pixel do chão.
// =============================================================
import * as THREE from 'three';
import { ruido } from './gerador.js';
import { CONFIG_MAPA } from './config.js';

const S = (CONFIG_MAPA.semente | 0) ^ 0x3c6ef372;
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
export const passo = (a, b, x) => { const k = lim((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// quanto da luz vem da face do triângulo (1 = o facetado de antes, 0 = liso). 0,4: ainda se vê o low poly.
export const FACETA = 0.4;

// ---------- o ponto atual (as funções de cor do chunks.js leem daqui) ----------
const PT = { x: 0, z: 0, k: 0 };
export function pontoAtual(x, z) { PT.x = x; PT.z = z; PT.k = 0; }

// cores guardadas (o mesmo "#hex" vira sempre o mesmo THREE.Color, sem criar de novo)
const CACHE = new Map();
export function cor(hex) {
  let c = CACHE.get(hex);
  if (!c) { c = new THREE.Color(hex); CACHE.set(hex, c); }
  return c;
}
const LISTAS = new WeakMap();
const corLista = (lista) => { let l = LISTAS.get(lista); if (!l) { l = lista.map(cor); LISTAS.set(lista, l); } return l; };

// Um tom da lista, por MANCHAS suaves (de ~2 a ~7 m): vizinhos parecidos, sem xadrez.
// (substitui o "sorteio(rng, lista)" de antes; a lista é a mesma paleta do guia de cada bioma)
const _tom = new THREE.Color();
export function tom(lista, escala = 1) {
  const l = corLista(lista);
  if (l.length === 1) return _tom.copy(l[0]);
  const n = 0.62 * ruido(PT.x / (6.5 * escala), PT.z / (6.5 * escala), S + l.length) + 0.38 * ruido(PT.x / (2.3 * escala), PT.z / (2.3 * escala), S + 7);
  const t = lim(0.5 + 0.62 * n, 0, 0.9999) * (l.length - 1), i = Math.floor(t);
  return _tom.copy(l[i]).lerp(l[i + 1], passo(0, 1, t - i));
}
// Um número de 0 a 1 que muda devagar pelo mundo (para pintinhas e manchas raras sem xadrez)
export function mancha(escala = 4, s = 0) { return 0.5 + 0.5 * ruido(PT.x / escala, PT.z / escala, S + 101 + s); }

// ---------- quanto de cada grão este ponto quer (areia, grama/terra, neve, rocha) ----------
export const SUP = [0, 0, 0, 0];
export function sup(a, g, n, r) { SUP[0] = a; SUP[1] = g; SUP[2] = n; SUP[3] = r; }

// ---------- a textura de detalhe (procedural, repete sem emenda) ----------
const TAM = 256;
// ruído que repete a cada "per" células (para a textura não ter emenda)
function hashP(ix, iz, per, s) {
  ix = ((ix % per) + per) % per; iz = ((iz % per) + per) % per;
  let h = (Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1) ^ Math.imul(s, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function ruidoP(u, v, per, s) { // u, v de 0 a 1 (a textura toda); per = células por lado
  const x = u * per, z = v * per, ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const a = hashP(ix, iz, per, s), b = hashP(ix + 1, iz, per, s), c = hashP(ix, iz + 1, per, s), d = hashP(ix + 1, iz + 1, per, s);
  return ((a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz) * 2 - 1;
}
function celulas(u, v, per, s) { // distância até a borda entre células (Worley F2 - F1): as rachaduras da rocha
  const x = u * per, z = v * per, ix = Math.floor(x), iz = Math.floor(z);
  let f1 = 9, f2 = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const cx = ix + a + hashP(ix + a, iz + b, per, s), cz = iz + b + hashP(ix + a, iz + b, per, s + 1);
    const d = Math.hypot(cx - x, cz - z);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return f2 - f1;
}
let TEX = null;
export function texturaDetalhe() {
  if (TEX) return TEX;
  const px = new Uint8Array(TAM * TAM * 4);
  const b = (v) => lim(Math.round(128 + v * 127), 0, 255);
  for (let j = 0; j < TAM; j++) for (let i = 0; i < TAM; i++) {
    const u = i / TAM, v = j / TAM, o = (j * TAM + i) * 4;
    // R: areia — ondinhas do vento (16 por textura, entortadas) + grãos
    const torto = ruidoP(u, v, 4, 11) * 0.9 + ruidoP(u, v, 8, 12) * 0.3;
    const onda = Math.sin((v * 16 + u * 3 + torto) * Math.PI * 2);
    px[o] = b(0.55 * onda * Math.abs(onda) + 0.25 * ruidoP(u, v, 64, 13) + 0.2 * ruidoP(u, v, 16, 14));
    // G: grama e terra — manchinhas e grão
    px[o + 1] = b(0.45 * ruidoP(u, v, 32, 21) + 0.35 * ruidoP(u, v, 8, 22) + 0.3 * ruidoP(u, v, 128, 23));
    // B: neve — ondas largas e suaves do vento, quase sem grão
    px[o + 2] = b(0.6 * ruidoP(u, v, 4, 31) + 0.3 * ruidoP(u, v, 12, 32) + 0.1 * ruidoP(u, v, 64, 33));
    // A: rocha — rachaduras escuras entre placas e um pouco de grão
    const cel = celulas(u, v, 6, 41), cel2 = celulas(u, v, 14, 43);
    px[o + 3] = b(-0.95 * (1 - passo(0, 0.1, cel)) - 0.4 * (1 - passo(0, 0.06, cel2)) + 0.25 + 0.3 * ruidoP(u, v, 48, 42));
  }
  TEX = new THREE.DataTexture(px, TAM, TAM, THREE.RGBAFormat);
  TEX.wrapS = TEX.wrapT = THREE.RepeatWrapping;
  TEX.magFilter = THREE.LinearFilter;
  TEX.minFilter = THREE.LinearMipmapLinearFilter;
  TEX.generateMipmaps = true;
  TEX.colorSpace = THREE.NoColorSpace; // são números, não cores
  TEX.needsUpdate = true;
  return TEX;
}

// ---------- os materiais do chão ----------
// nivel 0: sem textura de detalhe (Fraco) · 1: uma camada (Médio) · 2: duas camadas (Forte)
const MATS = {};
export const UNI_SOLO = { uDetFade: { value: new THREE.Vector2(26, 60) } };
export function materialChao(nivel) {
  if (MATS[nivel]) return MATS[nivel];
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (nivel > 0) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDet = { value: texturaDetalhe() };
      sh.uniforms.uDetFade = UNI_SOLO.uDetFade;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 sup; varying vec4 vSup; varying vec2 vXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSup = sup; vXZ = transformed.xz; // a malha do chunk fica na origem: já é o mundo');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uDet; uniform vec2 uDetFade; varying vec4 vSup; varying vec2 vXZ;')
        .replace('#include <color_fragment>', `#include <color_fragment>
{ // o grão do chão (areia, grama, neve, rocha): só muda o brilho e some com a distância
  float fade = 1.0 - smoothstep(uDetFade.x, uDetFade.y, length(vViewPosition));
  float d = dot(texture2D(uDet, vXZ * 0.125) - 0.5, vSup);${nivel > 1 ? `
  d += 0.55 * dot(texture2D(uDet, vXZ * 0.031 + 0.37) - 0.5, vSup); // a 2ª camada (maior): manchas de longe` : ''}
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb *= 1.0 + d * (0.32 + 0.4 * (1.0 - smoothstep(0.0, 0.2, lum))) * fade; // no chão escuro (basalto) o grão aparece mais
}`);
    };
    m.customProgramCacheKey = () => 'solo' + nivel;
  }
  MATS[nivel] = m;
  return m;
}
