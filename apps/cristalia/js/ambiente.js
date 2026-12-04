// =============================================================
// FASE 4 GRÁFICA: PARTÍCULAS DO AMBIENTE (em volta do jogador)
// Um "estoque" fixo de partículas criado uma vez só (o máximo do perfil Forte). Cada uma
// que fica velha ou longe do jogador (mais de RAIO m) é REAPROVEITADA num lugar novo perto
// dele, com o tipo do bioma daquele lugar. Nada é criado nem apagado enquanto se joga.
// Tudo num desenho só (THREE.Points com um shader pequeno: bolinha suave, folha ou brilho).
//
// Por bioma (na divisa os dois se misturam, pelo peso de cada um no lugar sorteado):
//  Floresta:    folhas caindo girando, pólen dourado (de dia), esporos azulados (à noite)
//  Deserto:     poeira rente ao chão, grãos de areia e, de vez em quando, uma rajada de areia de lado
//  Vulcânico:   brasas subindo (muito mais perto da lava), cinzas caindo e fumaça fraca na lava
//  Gelo:        flocos de neve (mais e maiores no alto dos picos) e cristaizinhos que piscam
//  Arquipélago: maresia (névoa clara rente ao mar) e gotinhas de espuma na beira da praia
// Seres vivos: NENHUM (regra do Cristalia: todo ser vivo é um monstro capturável).
// Quantidade: QUALIDADES[...].ambiente no config.js (Fraco 40, Médio 140, Forte 300).
// =============================================================
import * as THREE from 'three';
import { pesosEm, idDoPeso, N_PESOS, NIVEL_AGUA } from './mapa/gerador.js';
import { alturaEm } from './mapa/altura.js';

const MAX = 300;          // o estoque (o perfil Forte usa todas)
const RAIO = 24;          // até onde as partículas ficam em volta do jogador (m)
const VENTO = new THREE.Vector2(0.894, 0.447); // a mesma direção do vento das árvores (movimento.js)
const FORMA = { bola: 0, folha: 1, brilho: 2 };
const VISTA = 1.9;        // a câmera fica a ~20 m do jogador: as partículas são maiores que "de verdade" para dar para ver

// Os tipos de partícula. cor (hex), a = opacidade, tam = tamanho (m), vida (s), forma
const TIPOS = {
  folha:   { cores: ['#6a8a2a', '#8a9a30', '#c98a2a', '#a8642a', '#4f7a2e'], a: 0.95, tam: [0.4, 0.55], vida: [7, 11], forma: 'folha' },
  polen:   { cores: ['#ffe58a', '#fff2b8'], a: 0.8, tam: [0.13, 0.19], vida: [5, 9], forma: 'bola' },
  esporo:  { cores: ['#7af0e0', '#9ad8ff'], a: 0.85, tam: [0.2, 0.3], vida: [5, 9], forma: 'brilho' },
  poeira:  { cores: ['#d8bf8a', '#c9ad78'], a: 0.22, tam: [0.9, 1.6], vida: [4, 7], forma: 'bola' },
  areia:   { cores: ['#f0d9a0', '#e6c88a'], a: 0.75, tam: [0.08, 0.12], vida: [2, 4], forma: 'bola' },
  brasa:   { cores: ['#ffb04a', '#ff7a2a', '#ffd27a'], a: 0.95, tam: [0.22, 0.34], vida: [2.5, 4.5], forma: 'brilho' },
  cinza:   { cores: ['#8a8480', '#a09a94', '#6a6460'], a: 0.6, tam: [0.12, 0.17], vida: [6, 10], forma: 'bola' },
  fumaca:  { cores: ['#5a4e4a', '#6e625c'], a: 0.16, tam: [1.8, 3], vida: [5, 8], forma: 'bola' },
  neve:    { cores: ['#ffffff', '#eef6ff'], a: 0.9, tam: [0.13, 0.2], vida: [6, 10], forma: 'bola' },
  cristal: { cores: ['#c8f4ff', '#ffffff'], a: 0.9, tam: [0.2, 0.3], vida: [3, 6], forma: 'brilho' },
  maresia: { cores: ['#eaf8ff', '#ffffff'], a: 0.13, tam: [2.2, 3.6], vida: [6, 10], forma: 'bola' },
  espuma:  { cores: ['#ffffff', '#e8fbff'], a: 0.9, tam: [0.13, 0.2], vida: [0.8, 1.4], forma: 'bola' },
};
// Que tipo nasce em cada bioma (peso de dia, peso de noite). "campo" = dentro do Reino (pouca coisa)
const DO_BIOMA = {
  planta: [['folha', 6, 4], ['polen', 5, 0.5], ['esporo', 0, 4]],
  terra:  [['poeira', 2, 1.5], ['areia', 6, 4]],
  fogo:   [['brasa', 9, 12], ['cinza', 2.5, 2], ['fumaca', 1.5, 1.5]],
  raio:   [['neve', 8, 8], ['cristal', 2, 2]],
  agua:   [['maresia', 0.4, 0.4], ['espuma', 6, 6]],
  campo:  [['polen', 2, 0.3], ['esporo', 0, 1]],
};
// Quanto cada bioma "enche" (o Reino quase vazio; o resto cheio)
const CHEIO = { planta: 1, terra: 0.9, fogo: 1, raio: 1, agua: 0.8, campo: 0.25 };

const rnd = (a, b) => a + Math.random() * (b - a);
const _c = new THREE.Color();

export class Ambiente {
  constructor(mundo) {
    this.m = mundo;
    this.n = 0;            // quantas o perfil usa
    this.maxFolhas = 0;
    this.folhas = 0;       // quantas folhas estão no ar agora
    this.rajada = 0;       // a rajada de areia do Deserto (segundos que faltam)
    this.proxRajada = rnd(25, 50);
    this.lavaPerto = [];   // pontos de lava em volta do jogador (as brasas e a fumaça nascem ali)
    this.margemPerto = []; // pontos de beira de água (a espuma nasce ali)
    this.procurarT = 0;
    this.centro = { x: 1e9, z: 1e9 };
    // os dados de cada partícula (fora da placa de vídeo)
    this.tipo = new Array(MAX).fill(null);
    this.vida = new Float32Array(MAX); this.vida0 = new Float32Array(MAX);
    this.vel = new Float32Array(MAX * 3); this.fase = new Float32Array(MAX); this.giroV = new Float32Array(MAX);
    this.a0 = new Float32Array(MAX);
    // o que vai para a placa de vídeo
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3).fill(-1000);
    this.cor = new Float32Array(MAX * 4); this.tam = new Float32Array(MAX); this.forma = new Float32Array(MAX); this.giro = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCor', new THREE.BufferAttribute(this.cor, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTam', new THREE.BufferAttribute(this.tam, 1));
    g.setAttribute('aForma', new THREE.BufferAttribute(this.forma, 1));
    g.setAttribute('aGiro', new THREE.BufferAttribute(this.giro, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.uEscala = { value: 400 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uEscala: this.uEscala },
      transparent: true, depthWrite: false,
      vertexShader: `
attribute vec4 aCor; attribute float aTam; attribute float aForma; attribute float aGiro;
uniform float uEscala;
varying vec4 vCor; varying float vForma; varying float vGiro;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aTam * uEscala / max(0.1, -mv.z), 1.0, 64.0);
  vCor = aCor; vForma = aForma; vGiro = aGiro;
}`,
      fragmentShader: `
varying vec4 vCor; varying float vForma; varying float vGiro;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a;
  if (vForma < 0.5) a = smoothstep(0.5, 0.15, length(c));              // bolinha suave
  else if (vForma < 1.5) {                                               // folha: um losango arredondado que gira
    float s = sin(vGiro), k = cos(vGiro);
    vec2 r = vec2(c.x * k - c.y * s, c.x * s + c.y * k);
    a = smoothstep(0.5, 0.4, length(r * vec2(1.0, 2.4)) + abs(r.x) * 0.25);
  } else {                                                               // brilho: miolo + cruz fina
    float d = length(c);
    a = smoothstep(0.5, 0.0, d) * 0.6 + smoothstep(0.08, 0.0, min(abs(c.x), abs(c.y))) * smoothstep(0.5, 0.1, d) * 0.6;
  }
  a *= vCor.a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCor.rgb, a);
}`,
    });
    this.pontos = new THREE.Points(g, mat);
    this.pontos.frustumCulled = false; // estão sempre em volta do jogador
    this.pontos.renderOrder = 5;       // depois da água
    mundo.cena.add(this.pontos);
    this.definirQualidade(mundo.chunks.q);
  }

  definirQualidade(q) {
    const c = q.ambiente || { max: 0, folhas: 0 };
    this.n = Math.min(MAX, c.max); this.maxFolhas = c.folhas;
    this.pontos.geometry.setDrawRange(0, this.n);
    for (let i = this.n; i < MAX; i++) this.apagar(i);
  }

  apagar(i) {
    if (this.tipo[i] === 'folha') this.folhas--;
    this.tipo[i] = null; this.vida[i] = 0; this.pos[i * 3 + 1] = -1000; this.cor[i * 4 + 3] = 0;
  }

  // De vez em quando procura lava e beira de água perto do jogador (para as brasas, a fumaça e a espuma)
  procurar(px, pz) {
    this.lavaPerto.length = 0; this.margemPerto.length = 0;
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const x = px + a * 4 + rnd(-1.5, 1.5), z = pz + b * 4 + rnd(-1.5, 1.5);
      const h = alturaEm(x, z);
      if (h < NIVEL_AGUA - 0.02) {
        const P = pesosEm(x, z);
        if (P[this.iFogo] > 0.5) this.lavaPerto.push(x, z);
        else if (h > NIVEL_AGUA - 0.5 && P[this.iAgua] > 0.3) this.margemPerto.push(x, z);
      } else if (h < NIVEL_AGUA + 0.35 && pesosEm(x, z)[this.iAgua] > 0.3) this.margemPerto.push(x, z);
    }
    this.centro.x = px; this.centro.z = pz;
  }

  // Escolhe o tipo de uma partícula que vai nascer em (x, z)
  sortearTipo(x, z, noite) {
    const P = pesosEm(x, z);
    let r = Math.random(), bioma = 'campo';
    for (let i = 0; i < N_PESOS; i++) { r -= P[i]; if (r <= 0) { bioma = idDoPeso(i); break; } }
    if (Math.random() > (CHEIO[bioma] ?? 1)) return null; // o Reino fica quase vazio
    const lista = DO_BIOMA[bioma]; if (!lista) return null;
    let total = 0;
    for (const [, d, n] of lista) total += d + (n - d) * noite;
    let s = Math.random() * total;
    for (const [t, d, n] of lista) { s -= d + (n - d) * noite; if (s <= 0) return t; }
    return lista[0][0];
  }

  // Põe a partícula i num lugar novo perto do jogador
  nascer(i, px, pz, noite) {
    if (this.tipo[i] === 'folha') this.folhas--;
    this.tipo[i] = null;
    let x = px + rnd(-RAIO, RAIO), z = pz + rnd(-RAIO, RAIO);
    let t = this.sortearTipo(x, z, noite);
    if (!t) { this.apagar(i); this.vida[i] = rnd(0.5, 2); return; } // tenta de novo daqui a pouco
    if (t === 'folha' && this.folhas >= this.maxFolhas) t = 'polen';
    // brasas e fumaça nascem na lava; a espuma, na beira da água (se não tiver perto, vira outra coisa)
    if (t === 'brasa' || t === 'fumaca') {
      if (this.lavaPerto.length && (t === 'fumaca' || Math.random() < 0.8)) { const k = 2 * Math.floor(Math.random() * this.lavaPerto.length / 2); x = this.lavaPerto[k] + rnd(-1.5, 1.5); z = this.lavaPerto[k + 1] + rnd(-1.5, 1.5); }
      else if (t === 'fumaca') t = 'cinza';
      else if (Math.random() < 0.6) t = 'cinza'; // longe da lava, poucas brasas
    }
    if (t === 'espuma') {
      if (this.margemPerto.length) { const k = 2 * Math.floor(Math.random() * this.margemPerto.length / 2); x = this.margemPerto[k] + rnd(-1.2, 1.2); z = this.margemPerto[k + 1] + rnd(-1.2, 1.2); }
      else if (Math.random() < 0.35) t = 'maresia';
      else { this.apagar(i); this.vida[i] = rnd(0.5, 2); return; } // no mar aberto, pouca coisa
    }
    const T = TIPOS[t], h = alturaEm(x, z), chao = Math.max(h, NIVEL_AGUA);
    let y = chao, vx = 0, vy = 0, vz = 0;
    switch (t) {
      case 'folha': y = chao + rnd(3, 7); vy = -rnd(0.35, 0.6); break;
      case 'polen': case 'esporo': y = chao + rnd(0.3, 2.5); vy = rnd(-0.05, 0.08); break;
      case 'poeira': y = chao + rnd(0.1, 0.8); vx = VENTO.x * rnd(0.6, 1.2); vz = VENTO.y * rnd(0.6, 1.2); break;
      case 'areia': y = chao + rnd(0.05, 1.2); vx = VENTO.x * rnd(1.5, 3); vz = VENTO.y * rnd(1.5, 3); break;
      case 'brasa': y = chao + rnd(0, 0.6); vy = rnd(0.8, 1.6); break;
      case 'cinza': y = chao + rnd(3, 8); vy = -rnd(0.25, 0.45); break;
      case 'fumaca': y = chao + rnd(0.2, 1); vy = rnd(0.25, 0.5); break;
      case 'neve': { const alto = Math.min(1, Math.max(0, (h - 6) / 10)); y = chao + rnd(4, 9); vy = -rnd(0.7, 1.1) * (1 + alto * 0.6); break; }
      case 'cristal': y = chao + rnd(0.3, 2.5); vy = rnd(-0.05, 0.05); break;
      case 'maresia': y = NIVEL_AGUA + rnd(0.3, 1.4); vx = VENTO.x * rnd(0.3, 0.6); vz = VENTO.y * rnd(0.3, 0.6); break;
      case 'espuma': y = NIVEL_AGUA + 0.05; vy = rnd(1.4, 2.2); vx = rnd(-0.4, 0.4); vz = rnd(-0.4, 0.4); break;
    }
    this.tam[i] = rnd(...T.tam) * VISTA * (t === 'neve' && h > 6 ? 1.3 : 1);
    this.tipo[i] = t; if (t === 'folha') this.folhas++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.vida[i] = this.vida0[i] = rnd(...T.vida);
    this.fase[i] = Math.random() * 6.28; this.giro[i] = Math.random() * 6.28; this.giroV[i] = rnd(-2.5, 2.5);
    _c.set(T.cores[Math.floor(Math.random() * T.cores.length)]);
    this.cor[i * 4] = _c.r; this.cor[i * 4 + 1] = _c.g; this.cor[i * 4 + 2] = _c.b; this.cor[i * 4 + 3] = 0;
    this.a0[i] = T.a; this.forma[i] = FORMA[T.forma];
    this.sujo = true; // o tamanho e a forma só mudam quando uma nasce
  }

  atualizar(dt, t, pausado) {
    const m = this.m, g = this.pontos.geometry;
    // dentro das masmorras e dungeons novas (que têm o clima delas): nada
    const ligado = this.n > 0 && !m.masmorras?.ativa;
    this.pontos.visible = ligado;
    if (!ligado || pausado) return;
    if (this.iFogo === undefined) { for (let i = 0; i < N_PESOS; i++) { if (idDoPeso(i) === 'fogo') this.iFogo = i; if (idDoPeso(i) === 'agua') this.iAgua = i; } }
    // o tamanho dos pontos acompanha a tela (como as coisas 3D)
    const cam = m.camera, alt = m.jogo?.renderer?.domElement?.height || 780;
    this.uEscala.value = alt / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    const px = m.pos.x, pz = m.pos.z, noite = m.fatorNoite || 0;
    this.procurarT -= dt;
    if (this.procurarT <= 0 || Math.hypot(px - this.centro.x, pz - this.centro.z) > 10) { this.procurarT = 1.5; this.procurar(px, pz); }
    // a rajada de areia (só faz sentido no Deserto: as outras partículas não sentem)
    this.proxRajada -= dt;
    if (this.proxRajada <= 0) { this.rajada = 5; this.proxRajada = rnd(25, 50); }
    this.rajada = Math.max(0, this.rajada - dt);
    const forcaRaj = this.rajada > 0 ? Math.sin(Math.PI * (this.rajada / 5)) : 0;
    const R2 = (RAIO + 4) * (RAIO + 4), P = this.pos, V = this.vel, C = this.cor;
    // no máximo algumas partículas nascem por quadro (evita um pico quando o jogador se teleporta)
    let nasce = 12;
    for (let i = 0; i < this.n; i++) {
      const tp = this.tipo[i], k = i * 3;
      if (!tp) { this.vida[i] -= dt; if (this.vida[i] <= 0 && nasce-- > 0) this.nascer(i, px, pz, noite); continue; }
      this.vida[i] -= dt;
      const dx = P[k] - px, dz = P[k + 2] - pz;
      if (this.vida[i] <= 0 || dx * dx + dz * dz > R2) { if (nasce-- > 0) this.nascer(i, px, pz, noite); else this.apagar(i); continue; }
      const f = this.fase[i];
      let ax = 0, az = 0;
      switch (tp) {
        case 'folha': ax = Math.sin(t * 1.3 + f) * 0.6 + VENTO.x * 0.35; az = Math.cos(t * 1.1 + f) * 0.6 + VENTO.y * 0.35; this.giro[i] += this.giroV[i] * dt; break;
        case 'polen': case 'esporo': case 'cristal': ax = Math.sin(t * 0.7 + f) * 0.15; az = Math.cos(t * 0.6 + f) * 0.15; break;
        case 'neve': ax = Math.sin(t * 1.5 + f) * 0.3 + VENTO.x * 0.3; az = Math.cos(t * 1.2 + f) * 0.3 + VENTO.y * 0.3; break;
        case 'cinza': ax = Math.sin(t * 0.8 + f) * 0.25; az = Math.cos(t * 0.9 + f) * 0.25; break;
        case 'brasa': ax = Math.sin(t * 3 + f) * 0.25; az = Math.cos(t * 2.6 + f) * 0.25; break;
        case 'poeira': case 'areia': ax = VENTO.x * forcaRaj * 6; az = VENTO.y * forcaRaj * 6; break;
        case 'espuma': V[k + 1] -= 6 * dt; break; // sobe um pouquinho e cai de volta
      }
      P[k] += (V[k] + ax) * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += (V[k + 2] + az) * dt;
      if (tp === 'espuma' && P[k + 1] < NIVEL_AGUA) { this.vida[i] = 0; }
      // aparece e some aos poucos (o começo e o fim da vida)
      const v = this.vida[i], v0 = this.vida0[i];
      let a = this.a0[i] * Math.min(1, (v0 - v) / 0.6, v / 0.8);
      if (tp === 'cristal') a *= 0.4 + 0.6 * Math.max(0, Math.sin(t * 4 + f));   // pisca
      else if (tp === 'brasa') a *= 0.7 + 0.3 * noite;                               // de noite, mais forte
      else if (tp === 'areia' || tp === 'poeira') a *= 1 + forcaRaj * 0.6;          // a rajada levanta mais areia
      C[i * 4 + 3] = Math.max(0, a);
    }
    g.attributes.position.needsUpdate = true; g.attributes.aCor.needsUpdate = true;
    g.attributes.aGiro.needsUpdate = true;
    if (this.sujo) { this.sujo = false; g.attributes.aTam.needsUpdate = true; g.attributes.aForma.needsUpdate = true; }
  }

  // Para o teste e o GM: quantas de cada tipo estão no ar agora
  info() {
    const c = {};
    for (let i = 0; i < this.n; i++) if (this.tipo[i]) c[this.tipo[i]] = (c[this.tipo[i]] || 0) + 1;
    return { usadas: Object.values(c).reduce((a, b) => a + b, 0), max: this.n, folhas: this.folhas, ...c };
  }
}
