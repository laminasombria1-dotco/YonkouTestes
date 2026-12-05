// =============================================================
// MUNDO GRANDE (modo de teste): o mapa de 38,2 km² feito no Blender
// Só liga com ?mundo=grande no endereço. Sem isso, G = null e o jogo é o de sempre.
// Lê os dados de mundo-grande/dados/ (veja mundo-grande/LEIA-ME.md) ANTES do resto do jogo:
//  - alturas.bin  : a altura do chão a cada 8 m
//  - bioma.bin    : o bioma de cada ponto (1 Reino, 2 Gelo, 3 Vulcânico, 4 Floresta, 5 Arquipélago, 6 Deserto)
//  - superficie.bin: terra, mar, lago, lava, estrada...
//  - cores.bin    : a cor do chão do Blender
//  - objetos.bin  : as árvores, pedras e plantas (desenhadas em mapa/grande-objetos.js)
//  - mapa.json    : os lugares (vilas, masmorras, dungeons...)
// Medidas: 1 = 1 metro, norte = -Z. A água do Blender fica em 0; no jogo ela fica em NIVEL_AGUA,
// então tudo do Blender desce DY metros.
// =============================================================
import { CONFIG_MAPA } from './config.js';

function ligado() {
  try { return new URLSearchParams(location.search).get('mundo') === 'grande'; } catch { return false; }
}

export const BASE_GRANDE = new URL('../../mundo-grande/', import.meta.url).href;
const DY = CONFIG_MAPA.agua.nivel; // a água do Blender (y = 0) vai para o nível da água do jogo

async function carregar() {
  const ler = async (nome, Tipo) => new Tipo(await (await fetch(BASE_GRANDE + 'dados/' + nome)).arrayBuffer());
  const mapa = await (await fetch(BASE_GRANDE + 'dados/mapa.json')).json();
  const [alt, bio, sup, cor, obj] = await Promise.all([
    ler('alturas.bin', Float32Array), ler('bioma.bin', Uint8Array), ler('superficie.bin', Uint8Array),
    ler('cores.bin', Uint8Array), ler('objetos.bin', Float32Array),
  ]);
  return criar(mapa, alt, bio, sup, cor, obj);
}

// Os códigos do bioma.bin -> os nomes do jogo ('campo' = o chão do Reino)
const BIOMA_DO_CODIGO = [null, 'campo', 'raio', 'fogo', 'planta', 'agua', 'terra'];
const BIOMA_DO_NOME = { gelo: 'raio', vulcao: 'fogo', floresta: 'planta', arquipelago: 'agua', deserto: 'terra', reino: 'campo' };
// sRGB (0..255) -> cor linear (o THREE trabalha com cor linear)
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

function criar(mapa, alt, bio, sup, cor, obj) {
  const N = mapa.grade, L = mapa.lado, CEL = mapa.celula, MEIO = L / 2;
  // célula em volta de (x, z): índices e pesos para misturar os 4 pontos vizinhos
  const cel = { i: 0, tx: 0, tz: 0 };
  function celula(x, z) {
    const fx = Math.min(Math.max((x + MEIO) / CEL - 0.5, 0), N - 1.001);
    const fz = Math.min(Math.max((z + MEIO) / CEL - 0.5, 0), N - 1.001);
    const c = Math.floor(fx), l = Math.floor(fz);
    cel.i = l * N + c; cel.tx = fx - c; cel.tz = fz - l;
    return cel;
  }
  const perto = (x, z) => {   // índice do ponto mais perto
    const c = Math.min(N - 1, Math.max(0, Math.floor((x + MEIO) / CEL)));
    const l = Math.min(N - 1, Math.max(0, Math.floor((z + MEIO) / CEL)));
    return l * N + c;
  };

  const G = {
    mapa, N, L, CEL, DY, obj,
    raioMundo: 4000,            // o mapa é quadrado (6,18 km); o "raio" só serve para as contas de distância do jogo
    raioReino: 235,             // a muralha do Reino do Blender
    // Altura do chão (já no nível do jogo)
    altura(x, z) {
      const { i, tx, tz } = celula(x, z);
      return alt[i] * (1 - tx) * (1 - tz) + alt[i + 1] * tx * (1 - tz) + alt[i + N] * (1 - tx) * tz + alt[i + N + 1] * tx * tz + DY;
    },
    // Quanto cada bioma vale no ponto (os 4 vizinhos misturados: a borda fica suave)
    pesos(x, z, P, IDS) {
      P.fill(0);
      const { i, tx, tz } = celula(x, z);
      const add = (k, w) => { const id = BIOMA_DO_CODIGO[bio[k]] || 'agua'; P[IDS.indexOf(id)] += w; };
      add(i, (1 - tx) * (1 - tz)); add(i + 1, tx * (1 - tz)); add(i + N, (1 - tx) * tz); add(i + N + 1, tx * tz);
      return P;
    },
    // Cor do chão do Blender (linear), escrita em "c" ({ r, g, b })
    cor(x, z, c) {
      const { i, tx, tz } = celula(x, z);
      const w = [(1 - tx) * (1 - tz), tx * (1 - tz), (1 - tx) * tz, tx * tz], k = [i, i + 1, i + N, i + N + 1];
      let r = 0, g = 0, b = 0;
      for (let a = 0; a < 4; a++) { const p = k[a] * 3; r += LIN[cor[p]] * w[a]; g += LIN[cor[p + 1]] * w[a]; b += LIN[cor[p + 2]] * w[a]; }
      c.r = r; c.g = g; c.b = b;
      return c;
    },
    // 0 terra, 1 mar, 2 lago, 3 congelado, 4 ácido, 5 oásis, 6 pântano, 7 rio, 8 lava, 9 estrada
    superficie(x, z) { return sup[perto(x, z)]; },
    lava(x, z) { return sup[perto(x, z)] === 8; },
    // Um ponto em terra firme perto de (x, z) (para entradas que no Blender ficaram na água)
    emTerra(x, z, minimo = 0.6) {
      if (G.altura(x, z) - DY > minimo) return { x, z };
      for (let r = 6; r < 220; r += 6) for (let a = 0; a < 24; a++) {
        const X = x + Math.cos(a * Math.PI / 12) * r, Z = z + Math.sin(a * Math.PI / 12) * r;
        if (G.altura(X, Z) - DY > minimo && sup[perto(X, Z)] === 0) return { x: X, z: Z };
      }
      return { x, z };
    },
    bioma: (nome) => BIOMA_DO_NOME[nome] || nome,
  };

  // As masmorras do jogo, por bioma, na ordem do "lugar" (dados.js: lugar 1, lugar 2)
  const ORDEM_MASMORRAS = {
    raio: ['gruta_trovao', 'torre_nevasca'], terra: ['mina', 'tumba'], planta: ['pantano_sombrio'],
    fogo: ['forja_antiga'], agua: ['templo_submerso', 'gruta_mares'],
  };
  G.masmorras = [];
  for (const [bioma, ids] of Object.entries(ORDEM_MASMORRAS)) {
    for (const id of ids) {
      const m = mapa.masmorras.find((q) => q.id === id);
      if (!m) continue;
      const p = G.emTerra(m.entrada[0], m.entrada[2]);
      G.masmorras.push({ tipo: 'masmorra', bioma, id, x: p.x, z: p.z, r: 12, ang: Math.atan2(p.z, p.x) }); // (ang = a direção do lugar visto do centro, como no gerador)
    }
  }
  // As dungeons: os 6 lugares de cada bioma (a entrada olha para o Reino)
  G.dungeons = {};
  for (const d of mapa.dungeons) {
    const b = BIOMA_DO_NOME[d.bioma], p = G.emTerra(d.posicao[0], d.posicao[2]);
    (G.dungeons[b] ||= []).push({ x: p.x, z: p.z, ang: Math.atan2(-p.x, -p.z) });
  }
  // As pontes do Blender viram "pisos" (mundo.pisos: retângulos onde dá para andar por cima da água).
  // Sem elas, o Reino e cada bioma seriam ilhas: a água funda bloqueia.
  // Mesma conta do gerar_mundo.py (pontes()): onde a estrada passa sobre a água, uma ponte em arco.
  G.pontes = [];
  const hB = (x, z) => G.altura(x, z) - DY; // altura do Blender (água = 0)
  const caminhos = [];
  for (const [b, pts] of Object.entries(mapa.estradas.estrada_real)) caminhos.push([b, pts]);
  for (const [b, lista] of Object.entries(mapa.estradas.ramais)) for (const pts of lista) caminhos.push([b, pts]);
  for (const [b, pts] of caminhos) {
    const am = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, az] = pts[k], [cx, cz] = pts[k + 1], n = Math.max(1, Math.floor(Math.hypot(cx - ax, cz - az) / 4));
      for (let q = 0; q < n; q++) am.push([ax + (cx - ax) * q / n, az + (cz - az) * q / n]);
    }
    am.push(pts[pts.length - 1]);
    const agua = am.map(([x, z]) => hB(x, z) < 0.6);
    for (let k = 0; k < agua.length; k++) {
      if (!agua[k]) continue;
      const k0 = Math.max(0, k - 3);
      while (k < agua.length && agua[k]) k++;
      const k1 = Math.min(agua.length - 1, k + 2);
      const A = am[k0], B = am[k1], za = Math.max(hB(A[0], A[1]), 1.5), zb = Math.max(hB(B[0], B[1]), 1.5);
      const Lp = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / Lp, dz = (B[1] - A[1]) / Lp;
      const raiz = b === 'floresta', n = Math.max(2, Math.floor(Lp / 3)), meia = raiz ? 2.6 : b === 'arquipelago' ? 2.1 : 4.5;
      for (let q = 0; q < n; q++) {
        const f = (q + 0.5) / n;
        const y = raiz ? za + (zb - za) * f + Math.sin(Math.PI * f) * Lp * 0.18 + 0.5
                       : za + (zb - za) * f + Math.sin(Math.PI * f) * Math.min(8, Lp * 0.04) + 1.0 + 0.2;
        G.pontes.push({ x: A[0] + (B[0] - A[0]) * f, z: A[1] + (B[1] - A[1]) * f, a: Math.atan2(-dz, dx), hx: Lp / n / 2 + 0.15, hz: meia, y: y + DY });
      }
    }
  }
  // Onde o jogador nasce: a praça do Reino, na frente da fonte (a fonte do Blender fica em z = +40)
  G.nascer = { x: 0, z: 62, ang: Math.PI }; // de frente para o castelo (norte)
  return G;
}

export const GRANDE = ligado();
export const G = GRANDE ? await carregar() : null;
