// =============================================================
// FASE 5: AS PEÇAS 3D DOS PONTOS DE EXPLORAÇÃO
// Cada monumento e cada baú é feito com as formas básicas de sempre (UNI, em biomas/comum.js)
// e juntado por material (Forno): poucas malhas, poucos triângulos. Nada de luz de verdade:
// o brilho vem dos materiais que já brilham (c = ciano, f = fogo, o = ouro, t = turquesa, l = lápis).
// As peças são desenhadas ao redor de (0, 0, 0), no chão, e depois postas no mapa.
// Tudo tem no máximo uns 5 m, para pesar pouco.
// add(forma, material, x, y, z, escalaX, escalaY, escalaZ, rotX, rotY, rotZ, cor)
// =============================================================
const B = '#ffffff'; // cor dos materiais que já têm cor própria (c, f, o, t, l, g)
const sorteio = (r, l) => l[Math.floor(r() * l.length)];
const PI = Math.PI;

// uma laje de base (esconde o desnível do chão)
const laje = (add, r, cor, h = 0.5) => add('cil', 'n', 0, h / 2 - 0.25, 0, r * 2, h, r * 2, 0, 0, 0, cor);

// ---------- GELO ----------
const NEVE = '#edf4fa', NEVE2 = '#dbe8f3', ROCHA = '#7088a0', ROCHA2 = '#5f7388', AZUL = '#7ab8da';
const gelo = [
  // 0 · Obelisco do Trovão Congelado
  (add, r) => {
    laje(add, 2.2, NEVE2);
    add('caixa', 'n', 0, 0.3, 0, 2.6, 0.4, 2.6, 0, 0.2, 0, ROCHA);
    add('caixa', 'n', 0, 0.65, 0, 1.9, 0.35, 1.9, 0, 0.1, 0, ROCHA2);
    add('obel', 'n', 0, 3.3, 0, 1.3, 5, 1.3, 0, 0.3, 0, AZUL);
    add('pir', 'n', 0, 6.0, 0, 0.7, 0.9, 0.7, 0, 0.3, 0, NEVE);
    add('octa', 'c', 0, 7.0, 0, 0.6, 1.0, 0.6, 0, 0, 0, B);                       // o cristal que flutua no topo
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.5; add('octa', 'c', Math.cos(a) * 1.9, 0.5, Math.sin(a) * 1.9, 0.35, 0.8 + r() * 0.5, 0.35, (r() - 0.5) * 0.4, a, (r() - 0.5) * 0.4, B); }
  },
  // 1 · Ruína da Torre de Neve
  (add, r) => {
    laje(add, 3, NEVE2, 0.4);
    const parede = (x, z, ry, comp, alt) => {
      add('caixa', 'n', x, alt / 2, z, comp, alt, 0.7, 0, ry, 0, sorteio(r, [ROCHA, ROCHA2]));
      add('caixa', 'n', x, alt + 0.1, z, comp * 1.05, 0.25, 0.85, 0, ry, 0, NEVE);
    };
    parede(0, -2, 0, 4.2, 2.8); parede(-2.1, -0.4, PI / 2, 3.2, 1.9); parede(2.1, 0.2, PI / 2, 2.4, 3.4);
    for (let i = 0; i < 5; i++) add('ico', 'n', (r() - 0.5) * 5, 0.25, 0.5 + r() * 2, 0.5 + r() * 0.5, 0.4, 0.5 + r() * 0.5, 0, r() * 6, 0, sorteio(r, [ROCHA, NEVE]));
    add('octa', 'c', 0.2, 0.5, 0.8, 0.35, 0.7, 0.35, 0.1, 0, 0.1, B);
  },
  // 2 · Altar de Cristal Azul
  (add, r) => {
    laje(add, 2.4, NEVE2);
    add('disco', 'n', 0, 0.45, 0, 3.0, 1, 3.0, 0, 0, 0, ROCHA);
    add('caixa', 'n', 0, 0.95, 0, 1.4, 0.9, 1.4, 0, 0.4, 0, NEVE);
    add('octa', 'c', 0, 2.5, 0, 0.9, 1.5, 0.9, 0, 0, 0, B);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; add('cil6', 'n', Math.cos(a) * 1.9, 0.9, Math.sin(a) * 1.9, 0.35, 1.7, 0.35, 0, 0, 0, ROCHA2); add('cone', 'n', Math.cos(a) * 1.9, 1.95, Math.sin(a) * 1.9, 0.4, 0.4, 0.4, 0, 0, 0, NEVE); }
  },
  // 3 · Estátua Quebrada
  (add, r) => {
    laje(add, 1.8, NEVE2, 0.4);
    add('caixa', 'n', 0, 0.55, 0, 1.4, 0.9, 1.4, 0, 0, 0, ROCHA);
    add('cilF', 'n', 0, 1.9, 0, 0.9, 1.9, 0.9, 0, 0, 0, sorteio(r, [ROCHA, ROCHA2]));
    add('caixa', 'n', -0.55, 2.4, 0, 0.35, 1.0, 0.5, 0, 0, 0.3, ROCHA);          // o braço, partido
    add('ico', 'n', 1.7, 0.35, 0.9, 0.7, 0.7, 0.7, 0.3, 0.4, 0.2, ROCHA);         // a cabeça, caída
    add('octa', 'c', 0, 2.2, 0.48, 0.2, 0.3, 0.12, 0, 0, 0, B);                   // o símbolo do raio no peito
    add('cone', 'n', 0, 2.95, 0, 0.9, 0.35, 0.9, 0, 0, 0, NEVE);
  },
];

// ---------- VULCÂNICO ----------
const OBS = '#2a2428', BAS = '#5b4a4d', CIN = '#85736e';
const fogo = [
  // 0 · Altar de Obsidiana
  (add) => {
    laje(add, 2.2, BAS);
    add('caixa', 'n', 0, 0.35, 0, 3.0, 0.5, 2.0, 0, 0, 0, OBS);
    add('caixa', 'n', 0, 1.0, 0, 1.8, 0.8, 1.0, 0, 0, 0, OBS);
    add('caixa', 'n', 0, 1.45, 0, 2.0, 0.12, 1.2, 0, 0, 0, CIN);
    add('octa', 'f', -0.5, 1.9, 0, 0.45, 0.85, 0.45, 0, 0, 0.1, B);
    add('octa', 'f', 0.5, 1.8, 0, 0.4, 0.7, 0.4, 0, 0, -0.1, B);
    for (const s of [-1, 1]) { add('hex', 'n', s * 1.8, 1.1, 0.1, 0.5, 2.2, 0.5, 0, 0, 0, OBS); add('octa', 'f', s * 1.8, 2.5, 0.1, 0.35, 0.5, 0.35, 0, 0, 0, B); }
  },
  // 1 · Estátua de Pedra
  (add, r) => {
    laje(add, 1.8, BAS, 0.4);
    add('caixa', 'n', 0, 0.55, 0, 1.5, 0.9, 1.5, 0, 0, 0, OBS);
    add('cilF', 'n', 0, 2.0, 0, 1.0, 2.1, 1.0, 0, 0, 0, sorteio(r, [CIN, BAS]));
    add('caixa', 'n', 0, 2.95, 0, 1.5, 0.35, 0.7, 0, 0, 0, CIN);                   // os ombros
    add('esf', 'n', 0, 3.4, 0, 0.7, 0.75, 0.7, 0, 0, 0, CIN);                       // a cabeça
    add('caixa', 'n', 0.8, 3.7, 0, 0.3, 1.2, 0.35, 0, 0, -0.2, CIN);                // o braço erguido
    add('octa', 'f', 1.0, 4.4, 0, 0.18, 0.3, 0.18, 0, 0, 0, B);                     // uma brasa na mão
    add('cone', 'n', 0, 3.8, 0, 0.8, 0.2, 0.8, 0, 0, 0, '#8a7a76');                 // cinza sobre a cabeça
  },
  // 2 · Círculo das Colunas
  (add, r) => {
    laje(add, 3.0, BAS, 0.35);
    add('disco', 'f', 0, 0.1, 0, 3.0, 1, 3.0, 0, 0, 0, B);                           // o chão que brilha
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 2 / 5 + 0.3, h = 2.2 + r() * 2.2;
      add('hex', 'n', Math.cos(a) * 2.5, h / 2, Math.sin(a) * 2.5, 0.7, h, 0.7, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12, OBS);
    }
    add('octa', 'f', 0, 0.9, 0, 0.4, 0.8, 0.4, 0, 0, 0, B);
  },
  // 3 · Cristal de Fogo
  (add, r) => {
    laje(add, 1.8, BAS, 0.4);
    add('ico', 'n', 0, 0.45, 0, 2.6, 1.0, 2.2, 0, 0.4, 0, OBS);
    add('ico', 'n', 1.1, 0.35, 0.7, 1.2, 0.7, 1.0, 0, 1.2, 0, BAS);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, d = i ? 0.4 + r() * 0.5 : 0, h = i ? 1.0 + r() * 1.2 : 2.6;
      add('octa', 'f', Math.cos(a) * d, 0.8 + h / 2, Math.sin(a) * d, 0.5 + r() * 0.2, h, 0.5 + r() * 0.2, (r() - 0.5) * 0.4, a, (r() - 0.5) * 0.4, B);
    }
  },
];

// ---------- FLORESTA ----------
const PMUS = '#6b7a62', PED = '#8a8f82', RAIZ = '#4a3624', FOL = '#3f7a34', FOL2 = '#4f8f3a';
const planta = [
  // 0 · Ruína de Raízes
  (add, r) => {
    laje(add, 2.8, '#4b5a3c', 0.35);
    add('caixa', 'n', -1.8, 1.1, 0, 0.8, 2.2, 3.4, 0, 0.1, 0, PMUS);
    add('caixa', 'n', 1.8, 0.8, 0.5, 0.8, 1.6, 2.6, 0, -0.1, 0, PED);
    add('caixa', 'n', 0, 0.45, -1.7, 3.6, 0.9, 0.8, 0, 0, 0, PMUS);
    add('arco', 'n', 0, 2.2, 0, 1.8, 1.8, 1.0, 0, PI / 2, 0, RAIZ);                // raiz em arco sobre a ruína
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; add('cilF', 'n', Math.cos(a) * 1.9, 0.5, Math.sin(a) * 1.9, 0.5, 1.4, 0.5, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9, RAIZ); }
    for (let i = 0; i < 4; i++) add('ico', 'n', (r() - 0.5) * 3.4, 0.35, (r() - 0.5) * 3, 0.7, 0.5, 0.7, 0, r() * 6, 0, sorteio(r, [FOL, FOL2]));
  },
  // 1 · Monumento Coberto de Musgo
  (add, r) => {
    laje(add, 2.0, '#4b5a3c', 0.35);
    add('caixa', 'n', 0, 2.1, 0, 1.4, 4.0, 0.9, 0, 0.3, 0, PED);
    for (let i = 0; i < 6; i++) add('ico', 'n', (r() - 0.5) * 1.3, 0.8 + r() * 2.8, (r() - 0.5) * 0.9, 0.5 + r() * 0.5, 0.4 + r() * 0.4, 0.4 + r() * 0.4, 0, r() * 6, 0, sorteio(r, [FOL, FOL2, PMUS]));
    add('toro', 't', 0, 3.4, 0.47, 0.5, 0.5, 0.5, 0, 0.3, 0, B);                    // o anel que brilha
    add('cone', 'n', 0, 4.25, 0, 1.2, 0.4, 0.9, 0, 0.3, 0, FOL);
  },
  // 2 · Altar Natural
  (add, r) => {
    laje(add, 2.6, '#4b5a3c', 0.35);
    add('ico', 'n', 0, 0.6, 0, 2.8, 0.9, 2.2, 0, 0.5, 0, PED);
    for (let i = 0; i < 3; i++) {
      const a = i * PI * 2 / 3 + 0.5;
      add('tronco', 'n', Math.cos(a) * 2.2, 1.7, Math.sin(a) * 2.2, 1.1, 3.4, 1.1, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, RAIZ);
      add('esf', 'n', Math.cos(a) * 1.3, 3.5, Math.sin(a) * 1.3, 1.5, 0.9, 1.5, 0, 0, 0, sorteio(r, [FOL, FOL2]));
    }
    add('esf', 't', 0, 2.0, 0, 0.5, 0.5, 0.5, 0, 0, 0, B);                           // a luz que paira
  },
  // 3 · Portal Escondido
  (add, r) => {
    laje(add, 2.4, '#4b5a3c', 0.35);
    add('caixa', 'n', -1.5, 1.6, 0, 0.9, 3.2, 0.9, 0, 0, 0.03, PMUS);
    add('caixa', 'n', 1.5, 1.5, 0, 0.9, 3.0, 0.9, 0, 0, -0.03, PED);
    add('caixa', 'n', 0, 3.25, 0, 4.0, 0.7, 1.0, 0, 0, 0.04, PMUS);
    for (let i = 0; i < 9; i++) { const lado = i % 2 ? 1 : -1; add('cone', 'n', lado * (1.0 + r() * 1.0), 0.8 + r() * 2.6, 0.5, 0.6, 0.9, 0.5, 0, r() * 6, lado * 0.5, sorteio(r, [FOL, FOL2])); }
    add('cilF', 'n', 1.5, 0.4, 0.5, 0.45, 1.2, 0.45, 0.8, 0, 0.5, RAIZ);
  },
];

// ---------- ARQUIPÉLAGO ----------
const CAL = '#d9d2bd', CAL2 = '#c9c1a8', ARE = '#e6d3a3', ALG = '#2f8f6a', COR = ['#e8806a', '#f2a0a0', '#d96a8a', '#f0a070'];
const agua = [
  // 0 · Ruína Costeira
  (add, r) => {
    laje(add, 3.0, ARE, 0.3);
    [[-2, 0, 3.6], [-0.7, -0.6, 2.4], [0.8, 0.2, 3.2], [2.1, -0.5, 1.6]].forEach(([x, z, h]) => {
      add('hex', 'n', x, h / 2, z, 0.9, h, 0.9, 0, 0, 0, sorteio(r, [CAL, CAL2]));
      add('caixa', 'n', x, h + 0.05, z, 1.1, 0.2, 1.1, 0, 0.2, 0, CAL2);
    });
    add('hex', 'n', 0.4, 0.45, 2.0, 0.9, 3.0, 0.9, 0, 0, PI / 2 - 0.1, CAL);        // a que caiu
    add('arco', 'n', 1.5, 0.3, -1.8, 1.4, 1.2, 0.7, 0, 0.5, 0, CAL2);
    for (let i = 0; i < 3; i++) add('dode', 'n', (r() - 0.5) * 4, 0.2, 1 + r() * 1.5, 0.45, 0.3, 0.45, 0, r() * 6, 0, ARE);
  },
  // 1 · Estátua Submersa (fica em água rasa: a água cobre os pés)
  (add, r) => {
    add('caixa', 'n', 0, 0.25, 0, 1.6, 0.5, 1.6, 0, 0.3, 0, CAL2);
    add('cilF', 'n', 0, 1.4, 0, 0.9, 2.0, 0.9, 0, 0, 0, CAL);
    add('caixa', 'n', 0, 2.45, 0, 1.4, 0.3, 0.6, 0, 0, 0, CAL);
    add('esf', 'n', 0, 2.95, 0, 0.65, 0.7, 0.65, 0, 0, 0, CAL);
    add('caixa', 'n', 0.8, 2.2, 0.1, 0.28, 1.1, 0.32, 0, 0, 0.2, CAL);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; add('cone', 'n', Math.cos(a) * 0.5, 0.9 + (i % 3) * 0.45, Math.sin(a) * 0.5, 0.18, 0.8, 0.18, 0, 0, 0, sorteio(r, [ALG, '#3aa57a'])); }
    for (let i = 0; i < 5; i++) add('ico', 'n', (r() - 0.5) * 3.4, 0.15, (r() - 0.5) * 3.4, 0.5, 0.35, 0.5, 0, r() * 6, 0, CAL2);
  },
  // 2 · Monumento de Coral
  (add, r) => {
    laje(add, 2.2, ARE, 0.3);
    add('obel', 'n', 0, 1.7, 0, 1.0, 3.2, 1.0, 0, 0.4, 0, CAL2);
    for (let i = 0; i < 14; i++) {
      const a = i * 0.9, d = 0.5 + (i % 4) * 0.35, h = 0.5 + r() * 1.7;
      if (i % 3) add('cone', 'n', Math.cos(a) * d, h / 2 + 0.2, Math.sin(a) * d, 0.35, h, 0.35, (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5, sorteio(r, COR));
      else add('esf', 'n', Math.cos(a) * d, 0.5, Math.sin(a) * d, 0.7, 0.55, 0.7, 0, 0, 0, sorteio(r, COR));
    }
  },
  // 3 · Pequeno Santuário
  (add, r) => {
    laje(add, 2.2, ARE, 0.3);
    for (const [x, z] of [[-1.3, -1.0], [1.3, -1.0], [-1.3, 1.0], [1.3, 1.0]]) add('hex', 'n', x, 1.0, z, 0.38, 2.0, 0.38, 0, 0, 0, CAL);
    add('pir', 'n', 0, 2.65, 0, 3.8, 1.2, 3.0, 0, 0, 0, CAL2);
    add('caixa', 'n', 0, 0.45, 0, 1.8, 0.3, 1.2, 0, 0, 0, CAL);
    for (let i = 0; i < 7; i++) add('dode', 'n', (r() - 0.5) * 1.6, 0.7, (r() - 0.5) * 1.0, 0.28, 0.2, 0.28, 0, r() * 6, 0, sorteio(r, COR.concat(['#ffffff'])));
    add('esf', 't', 0, 1.6, 0, 0.4, 0.4, 0.4, 0, 0, 0, B);
  },
];

// ---------- DESERTO ----------
const ARE2 = '#d9c7a3', ARE3 = '#c98a5a', BASD = '#2b282c';
const terra = [
  // 0 · Obelisco do Sol Poente
  (add) => {
    laje(add, 2.2, ARE2);
    add('caixa', 'n', 0, 0.35, 0, 2.4, 0.4, 2.4, 0, 0.2, 0, ARE3);
    add('obel', 'n', 0, 3.2, 0, 1.2, 5.2, 1.2, 0, 0.2, 0, BASD);
    for (const y of [1.6, 2.5, 3.4]) add('obel', 'n', 0, y, 0, 1.28 - (y - 1.6) * 0.08, 0.28, 1.28 - (y - 1.6) * 0.08, 0, 0.2, 0, '#2f6fa8'); // faixas azuis
    add('pir', 'o', 0, 6.05, 0, 0.8, 1.0, 0.8, 0, 0.2, 0, B);
  },
  // 1 · Guardião de Arenito (uma esfinge pequena, meio soterrada)
  (add, r) => {
    add('ico', 'n', 0, 0.2, 0, 4.4, 1.0, 3.6, 0, 0.3, 0, ARE2);
    add('caixa', 'n', 0, 0.85, 0, 1.4, 1.1, 2.6, 0, 0, 0, ARE3);
    add('caixa', 'n', 0.5, 0.45, 1.8, 0.5, 0.5, 1.2, 0, 0, 0, ARE3);
    add('caixa', 'n', -0.5, 0.45, 1.8, 0.5, 0.5, 1.2, 0, 0, 0, ARE3);
    add('caixa', 'n', 0, 1.85, 1.0, 1.0, 1.1, 1.0, 0, 0, 0, ARE2);
    add('esf', 'n', 0, 2.2, 1.1, 0.9, 0.95, 0.9, 0, 0, 0, ARE2);
    add('caixa', 'n', 0, 2.75, 1.1, 1.3, 0.2, 1.0, 0, 0, 0, '#2f6fa8'); // o pano azul
    add('ico', 'n', 1.6, 0.2, -1.4, 1.0, 0.5, 0.9, 0, r() * 6, 0, ARE3);
  },
  // 2 · Estrutura Soterrada (só o topo do portal fora da areia)
  (add, r) => {
    add('ico', 'n', -1.6, 0.1, 0.4, 3.2, 1.2, 3.0, 0, 0.4, 0, ARE2);
    add('ico', 'n', 1.8, 0.1, -0.2, 3.0, 1.0, 2.6, 0, 1.4, 0, ARE2);
    add('caixa', 'n', -1.3, 1.2, 0, 1.0, 1.5, 1.0, 0, 0, 0.1, ARE3);
    add('caixa', 'n', 1.5, 1.0, 0, 1.0, 1.2, 1.0, 0, 0, -0.1, ARE3);
    add('caixa', 'n', 0.1, 1.95, 0, 4.2, 0.75, 1.1, 0, 0, 0.1, ARE2);
    add('caixa', 'n', 0.1, 1.95, 0.56, 3.6, 0.2, 0.05, 0, 0, 0.1, '#2f6fa8');              // a faixa azul
    add('cone4', 'n', 0.8, 0.5, 1.8, 0.9, 0.5, 0.9, 0, r() * 6, 0, ARE2);
  },
  // 3 · Monumento Solar
  (add, r) => {
    laje(add, 2.4, ARE2);
    add('caixa', 'n', 0, 0.4, 0, 3.0, 0.5, 3.0, 0, 0.2, 0, ARE3);
    add('caixa', 'n', 0, 0.9, 0, 2.2, 0.5, 2.2, 0, 0.1, 0, ARE2);
    add('caixa', 'n', 0, 2.0, 0, 0.9, 2.2, 0.7, 0, 0, 0, ARE3);
    add('disco', 'o', 0, 3.6, 0.1, 1.1, 1.0, 1.1, PI / 2, 0, 0, B);                  // o disco de ouro
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; add('caixa', 'n', Math.cos(a) * 1.0, 3.6 + Math.sin(a) * 1.0, 0.1, 0.18, 0.5, 0.12, 0, 0, a - PI / 2, ARE3); }
    add('esf', 'o', 0, 3.6, 0.2, 0.3, 0.3, 0.3, 0, 0, 0, B);
  },
];

export const MONUMENTO_PECAS = { raio: gelo, fogo, planta, agua, terra };
// o tamanho de cada monumento (para a colisão e para o espaço sem árvores): [raio de colisão, raio sem árvores]
export const MONUMENTO_RAIO = {
  raio: [[1.2, 3], [1.5, 3.6], [1.4, 3.2], [1.0, 2.6]],
  fogo: [[1.8, 3], [1.0, 2.6], [1.0, 3.6], [1.2, 2.6]],
  planta: [[1.5, 3.6], [0.9, 2.6], [1.4, 3.4], [1.5, 3]],
  agua: [[1.5, 3.8], [0.9, 2.2], [1.1, 3], [1.4, 3]],
  terra: [[1.2, 3], [2.0, 3.4], [1.4, 3.4], [1.2, 3.2]],
};

// ---------- BAÚS ----------
// cada bioma pinta o baú de um jeito: [madeira, faixa, detalhe (tipo de material do brilho)]
export const COR_BAU = {
  raio: { corpo: '#7e93a8', faixa: '#cfeaf7', metal: '#9fc4dc' },
  fogo: { corpo: '#2a2226', faixa: '#6a3a2a', metal: '#b45a1e' },
  planta: { corpo: '#5a4a2c', faixa: '#3f7a34', metal: '#c8a84a' },
  agua: { corpo: '#b79a74', faixa: '#e8806a', metal: '#e8e0c8' },
  terra: { corpo: '#b9895a', faixa: '#2f6fa8', metal: '#f2c040' },
};
// O corpo do baú (parado) e a tampa (que gira pelo eixo de trás). A tampa é separada para poder abrir.
export function bauCorpo(add, c) {
  add('caixa', 'n', 0, 0.3, 0, 1.2, 0.6, 0.8, 0, 0, 0, c.corpo);
  add('caixa', 'n', 0, 0.3, 0, 1.26, 0.62, 0.2, 0, 0, 0, c.faixa);
  add('caixa', 'n', -0.46, 0.3, 0, 0.12, 0.64, 0.84, 0, 0, 0, c.metal);
  add('caixa', 'n', 0.46, 0.3, 0, 0.12, 0.64, 0.84, 0, 0, 0, c.metal);
  add('caixa', 'n', 0, 0.58, 0, 1.0, 0.06, 0.6, 0, 0, 0, '#f0b82a');                       // o tesouro lá dentro (só aparece aberto)
  add('caixa', 'n', 0, 0.05, 0, 1.3, 0.2, 0.9, 0, 0, 0, '#3a2f26');                // o pé
}
export function bauTampa(add, c) {
  // o eixo é o fundo do baú: z = 0 é o fundo; a tampa se estende para +z
  add('caixa', 'n', 0, 0.12, 0.4, 1.2, 0.24, 0.8, 0, 0, 0, c.corpo);
  add('cil', 'n', 0, 0.24, 0.4, 0.8, 1.2, 0.8, 0, 0, PI / 2, c.corpo);               // o topo redondo
  add('caixa', 'n', 0, 0.2, 0.4, 1.26, 0.3, 0.2, 0, 0, 0, c.faixa);
  add('caixa', 'n', -0.46, 0.2, 0.4, 0.12, 0.34, 0.84, 0, 0, 0, c.metal);
  add('caixa', 'n', 0.46, 0.2, 0.4, 0.12, 0.34, 0.84, 0, 0, 0, c.metal);
  add('caixa', 'n', 0, 0.02, 0.78, 0.2, 0.22, 0.1, 0, 0, 0, '#f0b82a');                   // a fechadura
}
