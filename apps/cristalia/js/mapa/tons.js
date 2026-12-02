// =============================================================
// TONS: variação de cor e "oclusão de ambiente assada" (Fase 1 gráfica)
//
// Tudo aqui é MATEMÁTICA PURA que depende só da posição (x, z) e da semente do mapa: o mesmo mapa
// sempre sai com as mesmas cores. Nada roda por quadro: as cores são calculadas uma vez, quando o
// chunk é criado, e ficam nos vértices (o Lambert já interpola a cor entre os vértices).
//  - variarChao: manchas, regiões mais quentes/frias, grão fino e um gradiente com a altura.
//  - sombraDeContato: o chão fica um pouco mais escuro debaixo das árvores e em volta das pedras.
//  - escurecerBase / aoVertical: o pé das árvores, das pedras e das construções fica mais escuro.
// =============================================================
import * as THREE from 'three';
import { ruido, fbm } from './gerador.js';
import { CONFIG_MAPA } from './config.js';

const S = (CONFIG_MAPA.semente | 0) ^ 0x5bd1e995; // a semente do mapa decide o desenho das manchas

const mix = (a, b, t) => a + (b - a) * t;
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const passo = (a, b, x) => { const k = lim((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// Varia a cor de UM vértice do chão (c = THREE.Color em cor linear, muda no lugar).
// Biomas muito claros (neve) e muito escuros variam menos, para não "sujar" nem estourar.
export function variarChao(c, x, y, z) {
  const patches = fbm(x / 17, z / 17, S + 3, 2);   // manchas de ~15 m (-1 a 1)
  const regiao = ruido(x / 58, z / 58, S + 9);     // regiões grandes mais quentes ou mais frias
  const grao = ruido(x / 3.1, z / 3.1, S + 17);    // variação fina, de vértice para vértice
  const lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  const amp = lum > 0.55 ? 0.5 : lum < 0.02 ? 0.6 : 1;
  const alto = lim((y - 2) * 0.012, -0.1, 0.12);   // topos de morro um pouco mais claros, vales mais escuros
  const k = 1 + amp * (0.3 * patches + 0.1 * grao + alto);
  const t = amp * 0.11 * regiao;                  // quente (+) ou frio (-)
  c.r = lim(c.r * k * (1 + t), 0, 1);
  c.g = lim(c.g * k * (1 + t * 0.25), 0, 1);
  c.b = lim(c.b * k * (1 - t), 0, 1);
}

// Cores-base de cada bioma (em cor linear), para suavizar a fronteira entre dois biomas
const BASE = {};
for (const [id, hex] of Object.entries({ raio: '#e8f0f8', planta: '#4ea64a', terra: '#e3c58a', fogo: '#4a3530', agua: '#e3cc8e', campo: '#8bd65e' })) BASE[id] = new THREE.Color(hex);
const _t = new THREE.Color();
// Perto da fronteira entre biomas, puxa um pouco a cor para a média dos biomas vizinhos.
// pesos = lista de pesos do chão (a mesma de pesosEm), ids = id de cada índice. Devolve a força (0 se está dentro de um bioma) e
// deixa a cor da média em "tinta".
export function tintaDaFronteira(pesos, ids, tinta) {
  let maior = 0;
  for (let i = 0; i < ids.length; i++) if (pesos[i] > maior) maior = pesos[i];
  if (maior > 0.93) return 0;
  tinta.setRGB(0, 0, 0);
  let soma = 0;
  for (let i = 0; i < ids.length; i++) {
    const w = pesos[i]; if (w < 0.01 || !BASE[ids[i]]) continue;
    tinta.r += BASE[ids[i]].r * w; tinta.g += BASE[ids[i]].g * w; tinta.b += BASE[ids[i]].b * w; soma += w;
  }
  if (soma < 0.01) return 0;
  tinta.multiplyScalar(1 / soma);
  return lim((0.93 - maior) / 0.45, 0, 1) * 0.4;
}

// Oclusão no chão: cada objeto da lista { x, z, r, f } escurece o chão em volta dele (r = raio, f = força).
// Devolve um multiplicador de cor (1 = sem sombra).
export function sombraDeContato(oclusores, x, z) {
  let d = 0;
  for (let i = 0; i < oclusores.length; i++) {
    const o = oclusores[i];
    const dx = x - o.x, dz = z - o.z, q = dx * dx + dz * dz;
    if (q >= o.r * o.r) continue;
    d += o.f * passo(1, 0, Math.sqrt(q) / o.r);
  }
  return 1 - Math.min(d, 0.3);
}

// Pé do objeto mais escuro: h = altura do vértice acima do chão (m). 0,62 no chão até 1 a ~1,3 m.
export const aoDoChao = (h) => mix(0.62, 1, passo(0, 1.3, h));
// Gradiente na própria peça (t = 0 embaixo, 1 em cima): a parte de baixo recebe menos luz
export const aoVertical = (t) => mix(0.8, 1.06, t);

// Variação por árvore/pedra: grupos próximos têm tons parecidos e vizinhos de longe, diferentes.
// Devolve { m: multiplicador de brilho, q: inclinação quente/fria }.
const _v = { m: 1, q: 0 };
export function tomDoObjeto(x, z, amp = 1) {
  _v.m = 1 + amp * 0.2 * ruido(x / 9, z / 9, S + 31);
  _v.q = amp * 0.07 * ruido(x / 40, z / 40, S + 37);
  return _v;
}
