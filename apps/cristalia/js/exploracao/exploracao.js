// =============================================================
// FASE 5: EXPLORAÇÃO (monumentos, baús escondidos e o registro do Diário)
//  - 4 monumentos por bioma: encostou, você "investiga". Aparece uma inscrição curta, o
//    texto completo fica no Diário e a 1ª vez rende um pouquinho de ouro.
//  - 3 baús escondidos por bioma: abrem UMA vez para sempre (guardado no jogo salvo).
//    O prêmio é fixo por baú (ouro + poção ou cristal) e sai pela Bolsa de sempre.
//  - O registro (estado.exploracao) anota vilas, dungeons e masmorras descobertas e vencidas.
//    Ele só LÊ o que os sistemas existentes já guardam: não muda regra nenhuma deles.
//  - Um brilho discreto (pulso) quando você descobre algo.
// Para pesar pouco: cada ponto é um grupo pequeno (poucas malhas), só desenhado de perto;
// o brilho dos baús e o pulso são pontos num desenho só. Sem luz de verdade, sem sombra.
// Os pontos vêm de exploracao/lugares.js (sorteio próprio, não mexe no mapa existente).
// =============================================================
import * as THREE from 'three';
import { Forno, pontos } from '../biomas/comum.js';
import { alturaEm } from '../mapa/altura.js';
import { VILAS, SEMENTE, aleatorio } from '../mapa/gerador.js';
import { TRACADOS } from '../dungeon.js';
import { NOMES_VILA } from '../vilas.js';
import { MASMORRAS_NOVAS } from '../dados.js';
import { VARIACOES } from '../dungeons/lista.js';
import { PONTOS_EXPLORACAO, MONUMENTOS, BAUS } from './lugares.js';
import { MONUMENTO_PECAS, MONUMENTO_RAIO, COR_BAU, bauCorpo, bauTampa } from './pecas.js';
import { MONUMENTO, SIMBOLO, DESCOBERTA } from './textos.js';

// O prêmio de cada baú (o 1º, o 2º e o 3º de cada bioma). Ouro pequeno, bem abaixo das vilas.
export const PREMIO_BAU = [
  { ouro: [40, 80], comum: 2 },
  { ouro: [60, 100], cura: 1 },
  { ouro: [80, 120], forte: 1 },
];
export const OURO_MONUMENTO = 20;      // 1ª vez que investiga
const DIST_BAU = 2.4;                  // chega perto: abre
const DIST_MONUMENTO = 3.8;            // chega perto: investiga
const DIST_BRILHO = 26;                // o brilho do baú só aparece daqui
const ABRIR = -1.9;                    // quanto a tampa gira (radianos)
export const NOMES_MASMORRA = { brasas: 'Caminho das Brasas', raizes: 'Trilha Ancestral', ...Object.fromEntries(Object.entries(MASMORRAS_NOVAS).map(([id, c]) => [id, c.nome])) };
export const TOTAIS = { vilas: Object.keys(NOMES_VILA).length, dg: Object.keys(VARIACOES).length, mm: Object.keys(NOMES_MASMORRA).length, monumentos: MONUMENTOS.length, baus: BAUS.length };

const txtHash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// O ouro de um baú: sempre o mesmo para o mesmo baú (não dá para "sortear de novo")
export function premioDoBau(p) {
  const P = PREMIO_BAU[p.v], r = aleatorio(txtHash(p.id) ^ SEMENTE)();
  const ouro = Math.round((P.ouro[0] + r * (P.ouro[1] - P.ouro[0])) / 5) * 5;
  return { ouro, comum: P.comum || 0, forte: P.forte || 0, cura: P.cura || 0 };
}

// O que o jogo salvo guarda da exploração (saves antigos não têm: começam vazios)
export function garantirExploracao(estado) {
  let e = estado.exploracao;
  if (!e || typeof e !== 'object' || (e.semente != null && e.semente !== SEMENTE)) e = estado.exploracao = { v: 1, semente: SEMENTE };
  e.semente = SEMENTE;
  for (const k of ['baus', 'investigados', 'vilas', 'dg', 'mm', 'dgVencida', 'mmVencida']) if (!Array.isArray(e[k])) e[k] = [];
  return e;
}
const marca = (lista, id) => { if (id == null || lista.includes(id)) return false; lista.push(id); return true; };

const ease = (k) => 1 - (1 - k) * (1 - k);

export class Exploracao {
  constructor(mundo) {
    this.m = mundo;
    this.grupo = new THREE.Group();
    this.grupo.name = 'exploracao';
    mundo.cena.add(this.grupo);
    this.itens = [];
    this.est = null;          // o jogo salvo que já foi conferido
    this.tPoll = 0;
    for (const p of PONTOS_EXPLORACAO) this.itens.push(p.tipo === 'bau' ? this.criarBau(p) : this.criarMonumento(p));

    // o brilho dos baús que ainda estão fechados (só aparece quando você está perto)
    this.brilho = pontos([0, -999, 0], '#ffe9a0', 0.8, 0.9, true);
    this.brilho.visible = false;
    this.grupo.add(this.brilho);
    // o pulso de descoberta (reaproveitado: um só no mundo todo)
    this.nPulso = 16;
    this.pulso = pontos(new Array(this.nPulso * 3).fill(0), '#9ff0ff', 0.9, 1, true);
    this.pulso.visible = false;
    this.pulso.frustumCulled = false;
    this.grupo.add(this.pulso);
    this.pulsoT = -1;
  }

  // ---------- criar as peças ----------
  criarMonumento(p) {
    const m = this.m, h = alturaEm(p.x, p.z);
    const f = new Forno(), r = (() => { const a = aleatorio(txtHash(p.id) ^ SEMENTE); return a; })();
    MONUMENTO_PECAS[p.bioma][p.v](f.add.bind(f), r);
    const g = new THREE.Group();
    f.montar(g);
    g.position.set(p.x, h, p.z);
    g.rotation.y = p.ang + (p.v % 2 ? 0.25 : -0.25);
    this.grupo.add(g);
    const [rc, rs] = MONUMENTO_RAIO[p.bioma][p.v];
    m.obstaculos.push({ x: p.x, z: p.z, r: rc, fixo: true });   // dá para andar em volta, não por dentro
    m.reservas.push({ x: p.x, z: p.z, r: rs + 1.5 });             // sem árvores nem pedras em cima
    return { p, g, x: p.x, z: p.z, y: h, alcance: 40 };
  }
  criarBau(p) {
    const m = this.m, h = alturaEm(p.x, p.z), c = COR_BAU[p.bioma];
    const g = new THREE.Group();
    const f = new Forno(); bauCorpo(f.add.bind(f), c); f.montar(g);
    const pivo = new THREE.Group(); pivo.position.set(0, 0.6, -0.4);
    const t = new Forno(); bauTampa(t.add.bind(t), c); t.montar(pivo);
    g.add(pivo);
    g.position.set(p.x, h, p.z);
    g.rotation.y = p.ang;
    this.grupo.add(g);
    m.obstaculos.push({ x: p.x, z: p.z, r: 0.75, fixo: true });
    m.reservas.push({ x: p.x, z: p.z, r: 3 });
    return { p, g, pivo, x: p.x, z: p.z, y: h, alcance: 34, anim: 0, aberto: false };
  }

  // ---------- jogo salvo ----------
  get dados() { const e = this.m.jogo.estado; return e ? garantirExploracao(e) : null; }

  sincronizar(estado) {
    this.est = estado;
    const e = garantirExploracao(estado);
    for (const it of this.itens) if (it.p.tipo === 'bau') { it.aberto = e.baus.includes(it.p.id); it.anim = it.aberto ? 1 : 0; it.pivo.rotation.x = it.aberto ? ABRIR : 0; }
    this.refazerBrilho();
    this.pulsoT = -1; this.pulso.visible = false;
  }
  refazerBrilho() {
    const lista = [];
    for (const it of this.itens) if (it.p.tipo === 'bau' && !it.aberto) lista.push(it.x, it.y + 1.15, it.z);
    this.brilho.geometry.dispose();
    this.brilho.geometry = new THREE.BufferGeometry();
    this.brilho.geometry.setAttribute('position', new THREE.Float32BufferAttribute(lista.length ? lista : [0, -999, 0], 3));
    this.brilho.geometry.computeBoundingSphere();
    this.nFechados = lista.length / 3;
  }

  // ---------- o que acontece ----------
  abrirBau(it) {
    const j = this.m.jogo, est = j.estado, e = this.dados;
    if (!marca(e.baus, it.p.id)) return;            // já aberto: nunca mais
    it.aberto = true;
    const pr = premioDoBau(it.p), partes = [];
    if (pr.comum) { est.pedras.comum = (est.pedras.comum || 0) + pr.comum; partes.push(`${pr.comum} Cristais Comuns`); }
    if (pr.forte) { est.pedras.forte = (est.pedras.forte || 0) + pr.forte; partes.push('1 Cristal Forte'); }
    if (pr.cura) { est.pocoes.cura = (est.pocoes.cura || 0) + pr.cura; partes.push('1 Poção de Cura'); }
    j.mostrarZona?.('Baú encontrado!');
    j.bolsa.ganharMoedas(pr.ouro);
    j.aviso(`Baú aberto! ${partes.length ? '+ ' + partes.join(' e ') + '.' : ''} (${e.baus.length}/${TOTAIS.baus} baús)`);
    this.refazerBrilho();
    this.disparar(it.x, it.y + 0.8, it.z, '#ffe08a');
    j.atualizarHudMundo?.();
    j.salvar?.();
  }
  investigar(it) {
    const j = this.m.jogo, e = this.dados, p = it.p, T = MONUMENTO[p.bioma][p.v];
    if (!marca(e.investigados, p.id)) return;
    j.mostrarZona?.(T.nome);
    j.aviso(`${SIMBOLO[p.bioma]} ${T.nome}: ${T.curto}`);
    j.bolsa.ganharMoedas(OURO_MONUMENTO);
    j.aviso(`Anotado no Diário. (${e.investigados.length}/${TOTAIS.monumentos} monumentos)`);
    this.disparar(it.x, it.y + 1.5, it.z, p.bioma === 'fogo' ? '#ff9a4a' : p.bioma === 'planta' ? '#9dff9a' : p.bioma === 'agua' ? '#9ff0ff' : p.bioma === 'terra' ? '#ffe08a' : '#bfe6ff');
    j.salvar?.();
  }

  // o pulso: pontos que sobem em anel e somem em ~1,6 s
  disparar(x, y, z, cor) {
    this.pulsoX = x; this.pulsoY = y; this.pulsoZ = z; this.pulsoT = 0;
    this.pulso.material.color.set(cor);
    this.pulso.visible = true;
  }
  animarPulso(dt) {
    if (this.pulsoT < 0) return;
    this.pulsoT += dt;
    const k = this.pulsoT / 1.6;
    if (k >= 1) { this.pulsoT = -1; this.pulso.visible = false; return; }
    const a = this.pulso.geometry.attributes.position, arr = a.array, n = this.nPulso, e = ease(k);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + k * 1.2, rr = 0.4 + 1.8 * e;
      arr[i * 3] = this.pulsoX + Math.cos(ang) * rr;
      arr[i * 3 + 1] = this.pulsoY + e * 1.8 + (i % 3) * 0.25;
      arr[i * 3 + 2] = this.pulsoZ + Math.sin(ang) * rr;
    }
    a.needsUpdate = true;
    this.pulso.material.opacity = 1 - k * k;
    this.pulso.material.size = 0.8 * (1 - k * 0.5);
  }

  // O registro: lê o que dungeons, masmorras e vilas já guardam (nada aqui muda as regras deles)
  registrar() {
    const m = this.m, j = m.jogo, est = j.estado, e = this.dados, px = m.pos.x, pz = m.pos.z;
    let mudou = false;
    // vilas: chegar dentro da cerca
    for (const v of VILAS) {
      if (e.vilas.includes(v.bioma)) continue;
      if (Math.hypot(px - v.x, pz - v.z) < v.r + 4) {
        marca(e.vilas, v.bioma); mudou = true;
        j.mostrarZona?.(NOMES_VILA[v.bioma]);
        j.aviso(`${DESCOBERTA.vila} (${e.vilas.length}/${TOTAIS.vilas} vilas)`);
        this.disparar(px, alturaEm(px, pz) + 0.4, pz, '#ffe08a');
      }
    }
    // dungeons (as 30 variações já encontradas e os Reis já vencidos)
    for (const v of m.dungeonsNovas?.vagas || []) {
      const var_ = v.sv.variacao;
      if (v.sv.achada && marca(e.dg, var_)) {
        mudou = true;
        const en = v.entrada;
        if (en && Math.hypot(px - en.x, pz - en.z) < 45) { j.aviso(DESCOBERTA.dungeon[v.bioma] || ''); this.disparar(en.x, alturaEm(en.x, en.z) + 3, en.z, '#9ff0ff'); }
      }
      if (v.sv.vencida && marca(e.dgVencida, var_)) mudou = true;
    }
    // masmorras novas
    for (const en of m.masmorras?.entradas || []) {
      const sv = est.masmorras?.[en.id];
      if (!sv) continue;
      if (sv.achada && marca(e.mm, en.id)) {
        mudou = true;
        if (Math.hypot(px - en.x, pz - en.z) < 45) { j.aviso(DESCOBERTA.masmorra[en.cfg.bioma] || ''); this.disparar(en.x, alturaEm(en.x, en.z) + 2, en.z, '#c8a8ff'); }
      }
      if (sv.vitorias > 0 && marca(e.mmVencida, en.id)) mudou = true;
    }
    // as 2 masmorras abertas (corredores): conta quando você entra
    [['brasas', TRACADOS[0]], ['raizes', TRACADOS[1]]].forEach(([id, t]) => {
      if (t?.dentro && t.dentro(px, pz) && marca(e.mm, id)) mudou = true;
      if (est.masmorras?.[id]?.vitorias > 0 && marca(e.mmVencida, id)) mudou = true;
    });
    if (mudou) j.salvar?.();
  }

  // ---------- a cada quadro ----------
  atualizar(dt, t, pausado) {
    const m = this.m, est = m.jogo.estado, dentro = !m.masmorras?.ativa;
    this.grupo.visible = dentro && !!est;
    if (!est || !dentro) return;
    if (est !== this.est) this.sincronizar(est);
    const px = m.pos.x, pz = m.pos.z;
    let perto = false;
    for (const it of this.itens) {
      const d = Math.hypot(px - it.x, pz - it.z);
      it.g.visible = d < Math.min(it.alcance, m.nevoa + 12);
      if (it.p.tipo === 'bau') {
        if (!it.aberto && d < DIST_BRILHO) perto = true;
        if (!pausado && !it.aberto && d < DIST_BAU && m.graca <= 0) this.abrirBau(it);
        // a tampa abre devagar (e fica aberta)
        const alvo = it.aberto ? 1 : 0;
        if (it.anim !== alvo) { it.anim = Math.min(1, it.anim + dt * 2.2); it.pivo.rotation.x = ABRIR * ease(it.anim); }
      } else if (!pausado && d < DIST_MONUMENTO && m.graca <= 0 && !this.dados.investigados.includes(it.p.id)) this.investigar(it);
    }
    this.brilho.visible = perto && this.nFechados > 0;
    if (this.brilho.visible) this.brilho.material.opacity = 0.55 + 0.4 * Math.sin(t * 3);
    this.animarPulso(dt);
    if (!pausado && (this.tPoll -= dt) <= 0) { this.tPoll = 0.5; this.registrar(); }
  }

  // ---------- para o Diário e o GM ----------
  resumo() {
    const e = this.dados;
    if (!e) return null;
    const por = {};
    for (const p of PONTOS_EXPLORACAO) {
      const b = (por[p.bioma] ||= { monumentos: 0, monumentosTotal: 0, baus: 0, bausTotal: 0 });
      if (p.tipo === 'bau') { b.bausTotal++; if (e.baus.includes(p.id)) b.baus++; } else { b.monumentosTotal++; if (e.investigados.includes(p.id)) b.monumentos++; }
    }
    return { e, por };
  }
  zerar() {
    const est = this.m.jogo.estado;
    if (est) { est.exploracao = null; this.sincronizar(est); this.m.jogo.salvar?.(); }
  }
  // GM: um ponto qualquer (para teleportar e testar)
  ponto(id) { return PONTOS_EXPLORACAO.find((p) => p.id === id) || null; }
}
