// =============================================================
// FASE 4: O JEITO DE CADA MONSTRO SELVAGEM (mundo mais vivo)
// Só muda COMO os selvagens que já existem andam e param. Eles continuam sendo os
// mesmos monstros de sempre: encostou, começa a batalha e dá para capturar.
// Nada de espécie nova nem de bicho decorativo (regra do Cristalia).
//
// Estados (s.estado):
//  parado      fica parado um pouco (a animação de parado do modelo continua)
//  andando     anda numa direção
//  descansando fica parado bem mais tempo
//  olhando     parado, virando devagar para um lado e para o outro
//  indoBeber   vai até a beira de um rio ou lago perto (só quem gosta de água)
//  bebendo     parado na beira, inclinado para a água
// Os voadores fazem curvas quando andam. À noite quase todos descansam mais
// (os de Lua e Trevas, que são da noite, ficam mais ativos).
// =============================================================
import { ESPECIES } from './dados.js';
import { NIVEL_AGUA, biomaEm, geloEm } from './mapa/gerador.js';
import { alturaEm } from './mapa/altura.js';

// parado/andando = [mín, máx] em segundos · descansa/olha/bebe = chance de escolher esse estado
// vel = multiplica a velocidade de passeio · ronda = vai e volta (meia-volta em vez de direção nova)
// arranca = anda em arrancadas curtas e rápidas · bando = chance de nascer com 1 ou 2 da mesma linha juntos
const PADRAO = { parado: [1, 3.5], andando: [1.5, 3.5], descansa: 0.15, olha: 0.2, bebe: 0, vel: 1, bando: 0.2 };
export const JEITOS = {
  terra:     { parado: [3, 7], andando: [1, 2.5], descansa: 0.45, olha: 0.15, vel: 0.8, bando: 0.25 },     // Pedrisco: lento, descansa muito
  raio:      { parado: [0.6, 1.6], andando: [0.5, 1.1], descansa: 0.05, olha: 0.3, vel: 1.7, arranca: true, bando: 0.2 }, // Faisquinho: arrancadas
  agua:      { bebe: 0.45, descansa: 0.15, bando: 0.3 },                                                   // Gotinho: vai à água
  fogo:      { parado: [0.8, 2], andando: [2, 3.5], ronda: true, descansa: 0.05, olha: 0.1, vel: 1.1, bando: 0.2 }, // Brasito: de um lado para o outro
  planta:    { parado: [4, 9], andando: [1, 2], descansa: 0.5, olha: 0.1, vel: 0.7, bando: 0.3 },          // Musguinho: quase parado entre as árvores
  sol:       { olha: 0.35, bando: 0.1 },
  luz:       { olha: 0.3, bebe: 0.1, bando: 0.1 },
  lua:       { olha: 0.35, noturno: true, bando: 0.1 },
  trevas:    { parado: [2, 5], descansa: 0.2, noturno: true, bando: 0.05 },
  vulcarapa: { parado: [4, 8], andando: [1.5, 3], descansa: 0.5, vel: 0.6, bando: 0 },                   // a tartaruga de basalto
  aquaraia:  { bebe: 0.5, bando: 0 },
  espinhal:  { parado: [3, 7], descansa: 0.4, vel: 0.8, bando: 0 },
};

export function jeitoDe(especie) {
  const e = ESPECIES[especie];
  return { ...PADRAO, ...(JEITOS[e?.linha] || {}), linha: e?.linha || null };
}

const sortear = ([a, b]) => a + Math.random() * (b - a);

// Procura a beira de água (rio, lago, mar raso) a até ~13 m: devolve o ponto seco de onde dá para beber
function acharBeira(x, z) {
  const a0 = Math.random() * 6.28;
  for (let i = 0; i < 12; i++) {
    const a = a0 + (i / 12) * 6.28, sx = Math.sin(a), cz = Math.cos(a);
    for (let d = 3; d <= 13; d += 2) {
      const px = x + sx * d, pz = z + cz * d;
      if (alturaEm(px, pz) < NIVEL_AGUA - 0.05) {
        if (biomaEm(px, pz) === 'fogo' || geloEm(px, pz)) break; // lava e gelo não servem
        return { x: px - sx * 1.2, z: pz - cz * 1.2, ang: a };
      }
    }
  }
  return null;
}

// Escolhe o próximo estado (quando o tempo do estado atual acaba)
function proximo(s, noite) {
  const J = s.jeito;
  const ativo = J.noturno ? 1 - noite * 0.5 + (1 - noite) * 0.3 : 1 + noite * 0.8; // >1 = mais preguiçoso
  if (s.estado !== 'parado' && s.estado !== 'descansando' && s.estado !== 'olhando' && s.estado !== 'bebendo') {
    // acabou de andar: para (às vezes descansa ou olha em volta)
    const r = Math.random();
    if (r < J.descansa * ativo) { s.estado = 'descansando'; s.t = sortear(J.parado) * 2.5 * ativo; }
    else if (r < J.descansa * ativo + J.olha) { s.estado = 'olhando'; s.t = 2.5 + Math.random() * 2.5; s.angBase = s.ang; }
    else { s.estado = 'parado'; s.t = sortear(J.parado) * ativo; }
    return;
  }
  // estava parado: anda (ou vai beber água)
  if (J.bebe && Math.random() < J.bebe) {
    const b = acharBeira(s.x, s.z);
    if (b) { s.estado = 'indoBeber'; s.alvo = b; s.t = 9; return; }
  }
  s.estado = 'andando';
  s.t = sortear(J.andando);
  if (J.ronda && s.angRonda != null) s.ang = s.angRonda + Math.PI + (Math.random() - 0.5) * 0.6; // meia-volta
  else s.ang = Math.random() * 6.28;
  s.angRonda = s.ang;
  // no bando, quem se afastou volta para perto dos outros
  if (s.bando && s.bando.modelo?.parent) {
    const dx = s.bando.x - s.x, dz = s.bando.z - s.z;
    if (dx * dx + dz * dz > 16) s.ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.8;
  }
}

// Um quadro do monstro. Devolve { andando, vel (multiplicador), inclina (para beber) }
const R = { andando: false, vel: 1, inclina: 0 };
export function pensar(s, dt, t, noite) {
  const J = s.jeito;
  s.t -= dt;
  if (s.t <= 0) proximo(s, noite);
  R.andando = false; R.vel = J.vel; R.inclina = 0;
  switch (s.estado) {
    case 'andando':
      R.andando = true;
      if (J.arranca) R.vel = J.vel * (0.6 + 0.8 * Math.max(0, Math.sin(t * 5 + s.dados.nivel)));
      if (s.modelo.userData.voa) s.ang += Math.sin(t * 0.9 + s.dados.nivel) * dt * 0.9; // voadores fazem curvas
      break;
    case 'olhando':
      s.ang = s.angBase + Math.sin((5 - s.t) * 1.2) * 0.9;
      break;
    case 'indoBeber': {
      const dx = s.alvo.x - s.x, dz = s.alvo.z - s.z, d = Math.hypot(dx, dz);
      if (d < 0.7) { s.estado = 'bebendo'; s.t = 4 + Math.random() * 3; s.ang = s.alvo.ang; break; }
      s.ang = Math.atan2(dx, dz); R.andando = true; R.vel = J.vel * 0.9;
      break;
    }
    case 'bebendo': R.inclina = 0.22 + Math.sin(t * 2.2) * 0.05; break;
  }
  return R;
}
