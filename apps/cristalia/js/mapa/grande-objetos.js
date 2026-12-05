// =============================================================
// MUNDO GRANDE: as árvores, pedras e plantas do Blender (objetos.bin + pecas.glb)
// Só carrega com ?mundo=grande. Cada chunk pede os objetos dele (objetosDoChunk) e recebe
// UMA malha por material (no máximo 6), igual à "etapa 0" do chunks.js: pouco desenho no celular.
//  - perto (lod 0): a peça cheia; longe (lod 1): a versão leve "_L" e sem as peças pequenas (grama, flores...)
//  - obstáculos: o tronco das árvores e as pedras (não dá para atravessar)
// =============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { G, BASE_GRANDE } from './grande.js';
import { CONFIG_MAPA as C } from './config.js';

const T = C.tamChunk;

// Uma peça (um nó do pecas.glb), já pronta para copiar: partes por material
//   { partes: [{ mat, pos, nor, cor, idx }], alto, raio, pequena }
const PECAS = {};
const MATERIAIS = {}; // nome -> material leve (Lambert) com as cores dos vértices
let TIPO_DE = null;   // índice do objeto -> { tipo }
let POR_CHUNK = null; // chave do chunk -> lista de índices dos objetos

function materialLeve(m) {
  if (MATERIAIS[m.name]) return MATERIAIS[m.name];
  const brilho = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01;
  const novo = new THREE.MeshLambertMaterial({ vertexColors: true, color: m.color.clone() });
  if (brilho) { novo.emissive.copy(m.emissive); novo.emissiveIntensity = Math.min(m.emissiveIntensity ?? 1, 1.5); }
  if (m.name.includes('Cristal')) { novo.transparent = false; }
  novo.name = m.name;
  return (MATERIAIS[m.name] = novo);
}

function prepararPeca(no) {
  const partes = [];
  let alto = 0, base = 0;
  no.updateMatrixWorld(true);
  no.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color;
    const m = o.matrixWorld.clone().premultiply(new THREE.Matrix4().copy(no.matrixWorld).invert()); // (a peça no próprio lugar)
    const v = new THREE.Vector3(), pos = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3), cor = new Float32Array(P.count * 3);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(m);
      pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
      if (v.y > alto) alto = v.y;
      if (v.y < 0.6) base = Math.max(base, Math.hypot(v.x, v.z)); // o "pé" da peça (para o obstáculo)
      if (N) { v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor[k * 3] = v.x; nor[k * 3 + 1] = v.y; nor[k * 3 + 2] = v.z; }
      if (K) { cor[k * 3] = K.getX(k); cor[k * 3 + 1] = K.getY(k); cor[k * 3 + 2] = K.getZ(k); } else cor.fill(1, k * 3, k * 3 + 3);
    }
    const idx = g.index ? Uint32Array.from(g.index.array) : null;
    partes.push({ mat: materialLeve(o.material), pos, nor, cor, idx });
  });
  // pequena = some de longe e não bloqueia (grama, flores, cogumelos, samambaia)
  const pequena = alto < 0.75;
  return { partes, alto, base, pequena };
}

async function carregar() {
  const gltf = await new GLTFLoader().loadAsync(BASE_GRANDE + 'modelos/pecas.glb');
  for (const no of gltf.scene.children) PECAS[no.name] = prepararPeca(no);
  // separa os objetos por chunk (uma vez só)
  const O = G.obj, total = O.length / 8;
  TIPO_DE = new Array(total);
  for (const t of G.mapa.objetos.tipos) for (let k = 0; k < t.quantidade; k++) TIPO_DE[t.inicio + k] = t.tipo;
  POR_CHUNK = new Map();
  for (let i = 0; i < total; i++) {
    const ch = chave(Math.floor(O[i * 8] / T), Math.floor(O[i * 8 + 2] / T));
    let l = POR_CHUNK.get(ch); if (!l) POR_CHUNK.set(ch, (l = []));
    l.push(i);
  }
}
const chave = (cx, cz) => (cx + 512) * 1024 + (cz + 512);

if (G) await carregar();

// Os nomes da peça do objeto i, perto e longe
function pecaDe(i, lod) {
  const tipo = TIPO_DE[i], v = String(G.obj[i * 8 + 7] | 0).padStart(2, '0');
  if (lod) { const L = PECAS[`${tipo}_L_${v}`]; if (L) return L; }
  return PECAS[`${tipo}_${v}`];
}

// Os obstáculos do chunk (troncos e pedras), no formato da grade: { x, z, r }
export function obstaculosDoChunk(cx, cz) {
  const lista = POR_CHUNK?.get(chave(cx, cz)), obst = [];
  if (!lista) return obst;
  const O = G.obj;
  for (const i of lista) {
    const p = pecaDe(i, 0);
    if (!p || p.pequena) continue;
    const e = Math.max(O[i * 8 + 4], O[i * 8 + 6]);
    // árvore (alta): só o tronco; pedra e peça baixa: quase toda a base
    const r = p.alto > 2.5 ? 0.45 * e : Math.min(2.5, p.base * 0.75 * e);
    if (r > 0.25) obst.push({ x: O[i * 8], z: O[i * 8 + 2], r });
  }
  return obst;
}

// As malhas do chunk (uma por material). "chao(x, z)" é a altura do chão desenhado (alturaEm).
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), EIXO_Y = new THREE.Vector3(0, 1, 0);
export function objetosDoChunk(cx, cz, lod, chao) {
  const lista = POR_CHUNK?.get(chave(cx, cz));
  if (!lista) return [];
  const O = G.obj, grupos = new Map();
  for (const i of lista) {
    const pc = pecaDe(i, lod);
    if (!pc || (lod && pc.pequena)) continue;
    for (const pt of pc.partes) {
      let g = grupos.get(pt.mat); if (!g) grupos.set(pt.mat, (g = { itens: [], nv: 0, ni: 0 }));
      g.itens.push(i, pt); g.nv += pt.pos.length / 3; g.ni += pt.idx ? pt.idx.length : pt.pos.length / 3;
    }
  }
  const malhas = [];
  for (const [mat, g] of grupos) {
    const pos = new Float32Array(g.nv * 3), nor = new Float32Array(g.nv * 3), cor = new Float32Array(g.nv * 3);
    const idx = g.nv > 65535 ? new Uint32Array(g.ni) : new Uint16Array(g.ni);
    let ov = 0, oi = 0;
    for (let a = 0; a < g.itens.length; a += 2) {
      const i = g.itens[a], pt = g.itens[a + 1], x = O[i * 8], z = O[i * 8 + 2];
      m4.compose(p.set(x, chao(x, z), z), q.setFromAxisAngle(EIXO_Y, O[i * 8 + 3]), s.set(O[i * 8 + 4], O[i * 8 + 5], O[i * 8 + 6]));
      nm.getNormalMatrix(m4);
      const n = pt.pos.length / 3;
      for (let k = 0; k < n; k++) {
        v.fromArray(pt.pos, k * 3).applyMatrix4(m4); v.toArray(pos, (ov + k) * 3);
        v.fromArray(pt.nor, k * 3).applyMatrix3(nm).normalize(); v.toArray(nor, (ov + k) * 3);
      }
      cor.set(pt.cor, ov * 3);
      if (pt.idx) { for (let k = 0; k < pt.idx.length; k++) idx[oi + k] = pt.idx[k] + ov; oi += pt.idx.length; }
      else { for (let k = 0; k < n; k++) idx[oi + k] = ov + k; oi += n; }
      ov += n;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    malhas.push(new THREE.Mesh(geo, mat));
  }
  return malhas;
}

// Quantos objetos o chunk tem (para o medidor)
export function quantosNoChunk(cx, cz) { return POR_CHUNK?.get(chave(cx, cz))?.length || 0; }
