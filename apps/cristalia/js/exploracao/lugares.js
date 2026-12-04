// =============================================================
// FASE 5: ONDE FICAM OS PONTOS DE EXPLORAÇÃO (só matemática, sem nada de 3D)
// Por bioma: 4 monumentos (para investigar) e 3 baús escondidos = 7 pontos (35 no mapa).
// O sorteio é INDEPENDENTE: tem a própria sequência aleatória (SEMENTE ^ constante própria),
// então NÃO muda nada do que o mapa já sorteia (relevo, rios, vilas, masmorras, dungeons).
// O mesmo mapa dá os mesmos pontos para todos os jogadores.
// Um ponto só vale se estiver: dentro do bioma (com folga das divisas), em chão firme e
// plano (ou em água rasa, só para a estátua submersa), longe de vilas, entradas, estradas,
// rios e lagos, dos 6 lugares possíveis das dungeons e dos lugares únicos dos biomas.
// =============================================================
import {
  BIOMAS, LAGOS, RAIO_MUNDO, RAIO_REINO, ANEL_TRANQUILO, NIVEL_AGUA, FUNDO_BLOQUEIO, SEMENTE, VERSAO_MAPA,
  aleatorio, biomaEm, geloEm, naEstradaReal, acidoEm, lagoEm,
} from '../mapa/gerador.js';
import { alturaEm } from '../mapa/altura.js';
import { TRACADOS } from '../dungeon.js';
import { naTrilhaGelo } from '../biomas/lugares.js';
import { reservadoDeserto } from '../biomas/deserto.js';
import { reservadoVulcao } from '../biomas/vulcao.js';
import { EVITAR, LUGARES_DUNGEON } from '../dungeons/lugares.js';

// a ordem dos 7 pontos de cada bioma: 4 monumentos (variante 0 a 3) e 3 baús (0 a 2)
export const MODELO = [
  ...[0, 1, 2, 3].map((v) => ({ tipo: 'monumento', v })),
  ...[0, 1, 2].map((v) => ({ tipo: 'bau', v })),
];
export const POR_BIOMA = MODELO.length;
export const ESPACO = 55;        // metros entre dois pontos (de qualquer bioma)
const ESPACO_MIN = [ESPACO, 42, 32]; // se o bioma for apertado (Arquipélago), aceita mais junto
const SALT = 0x5eed5ca1;

const ANEL = Array.from({ length: 8 }, (_, a) => [Math.cos(a * Math.PI / 4), Math.sin(a * Math.PI / 4)]);
const NA = NIVEL_AGUA;

// O chão aqui é seco, firme e plano? (r = tamanho da peça)
function secoPlano(x, z, r) {
  if (alturaEm(x, z) < NA + 0.4) return false;
  let lo = alturaEm(x, z), hi = lo;
  for (const [c, s] of ANEL) {
    const h = alturaEm(x + c * r, z + s * r);
    if (h < NA + 0.3) return false;
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  return hi - lo < 0.9;
}
// Água rasa (dá para andar, e a água não cobre a cabeça da estátua): só para a estátua submersa
function aguaRasa(x, z) {
  const ok = (h) => h > FUNDO_BLOQUEIO + 0.1 && h < NA - 0.2;
  if (!ok(alturaEm(x, z))) return false;
  for (const [c, s] of ANEL) if (!ok(alturaEm(x + c * 3, z + s * 3))) return false;
  return true;
}

function serve(x, z, bio, agua) {
  const d = Math.hypot(x, z);
  if (d < RAIO_REINO + ANEL_TRANQUILO + 20 || d > RAIO_MUNDO - 40) return false;
  if (biomaEm(x, z) !== bio) return false;
  for (const [c, s] of ANEL) if (biomaEm(x + c * 14, z + s * 14) !== bio) return false; // longe da divisa
  if (EVITAR.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) return false;
  for (const l of LUGARES_DUNGEON[bio] || []) if (Math.hypot(l.x - x, l.z - z) < 40) return false; // os 6 lugares possíveis
  for (const L of LAGOS) if (Math.hypot(L.x - x, L.z - z) < L.r + 10) return false;
  if (!(agua ? aguaRasa(x, z) : secoPlano(x, z, 4))) return false; // o chão primeiro (é o que mais reprova)
  if (naTrilhaGelo(x, z) < 10) return false;
  const pontos = [[x, z]];
  for (const [c, s] of ANEL) pontos.push([x + c * 8, z + s * 8]);
  for (const [X, Z] of pontos) {
    if (reservadoDeserto(X, Z) || reservadoVulcao(X, Z) || acidoEm(X, Z)) return false;
    if (TRACADOS.some((t) => t.reservado(X, Z))) return false;
    const e = naEstradaReal(X, Z); if (e.dentro && e.lat < 12) return false;
    if (geloEm(X, Z) || lagoEm(X, Z, 3)) return false;
  }
  return true;
}

function buscar() {
  const rng = aleatorio(SEMENTE ^ SALT);
  const todos = [];
  for (const B of BIOMAS) {
    MODELO.forEach((mod, i) => {
      const agua = B.id === 'agua' && mod.tipo === 'monumento' && mod.v === 1; // a estátua submersa
      let achou = null;
      for (const espaco of ESPACO_MIN) {
        for (let t = 0; t < 6000 && !achou; t++) {
          const x = (rng() * 2 - 1) * (RAIO_MUNDO - 40), z = (rng() * 2 - 1) * (RAIO_MUNDO - 40);
          if (biomaEm(x, z) !== B.id || todos.some((p) => Math.hypot(p.x - x, p.z - z) < espaco)) continue;
          if (!serve(x, z, B.id, agua)) continue;
          achou = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 };
        }
        if (achou) break;
      }
      // a frente olha para o centro do mapa (de onde o jogador vem)
      if (achou) todos.push({ id: `${B.id}-${mod.tipo === 'bau' ? 'b' : 'm'}${mod.v}`, bioma: B.id, tipo: mod.tipo, v: mod.v, agua, ...achou, ang: Math.atan2(-achou.x, -achou.z) });
    });
  }
  return todos;
}

// A busca leva uns décimos de segundo: o resultado fica guardado no aparelho (pela semente e pela versão
// do mapa) e, da 2ª vez em diante, o jogo só lê. Mudou a regra dos lugares? Suba a VERSAO_LUGARES.
const VERSAO_LUGARES = 1;
const CHAVE = `cristalia-exploracao-lugares:v${VERSAO_LUGARES}:${SEMENTE}:${VERSAO_MAPA}`;
function carregar() {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t) { const r = JSON.parse(t); if (Array.isArray(r) && r.length && r.every((p) => p.id && Number.isFinite(p.x) && Number.isFinite(p.z))) return r; }
  } catch { /* sem armazenamento: busca de novo */ }
  const r = buscar();
  try { localStorage.setItem(CHAVE, JSON.stringify(r)); } catch { /* tudo bem */ }
  return r;
}
export const PONTOS_EXPLORACAO = carregar();
export const MONUMENTOS = PONTOS_EXPLORACAO.filter((p) => p.tipo === 'monumento');
export const BAUS = PONTOS_EXPLORACAO.filter((p) => p.tipo === 'bau');
export const pontoPorId = (id) => PONTOS_EXPLORACAO.find((p) => p.id === id) || null;
