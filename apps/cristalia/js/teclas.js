// =============================================================
// TECLAS DO PC (trocáveis no menu de pausa > "Teclas do PC")
// Cada ação tem até 2 teclas (a principal e uma extra). As escolhidas ficam
// guardadas no aparelho (localStorage "cristalia-teclas"); "Restaurar padrão" volta ao começo.
// As teclas são guardadas pelo "code" do teclado (KeyW, Space, Digit1...), que é o lugar
// da tecla: funciona igual em teclado brasileiro (ABNT) e americano.
// Esc não pode ser trocada: é sempre o menu (e cancela a troca de tecla).
// =============================================================

// [id, nome que aparece na tela, teclas padrão]
export const ACOES = [
  ['cima', 'Andar para frente', ['KeyW', 'ArrowUp']],
  ['baixo', 'Andar para trás', ['KeyS', 'ArrowDown']],
  ['esquerda', 'Andar para a esquerda', ['KeyA', 'ArrowLeft']],
  ['direita', 'Andar para a direita', ['KeyD', 'ArrowRight']],
  ['golpe0', 'Golpe 1', ['KeyJ', 'Digit1']],
  ['golpe1', 'Golpe 2', ['KeyK', 'Digit2']],
  ['golpe2', 'Golpe 3', ['KeyL', 'Digit3']],
  ['esquiva', 'Esquivar', ['Space', 'ShiftLeft']],
  ['cristal', 'Jogar cristal', ['KeyC']],
  ['proxCristal', 'Trocar de cristal', ['KeyV']],
  ['trocar', 'Trocar de monstro', ['KeyQ']],
  ['fugir', 'Fugir', ['KeyF']],
  ['pocao', 'Poções (na batalha)', ['KeyP']],
  ['bolsa', 'Bolsa (no mapa)', ['KeyB']],
  ['pet', 'Invocar / guardar o monstro', ['KeyR']],
  ['controlar', 'Controlar o monstro / voltar', ['KeyT']],
];
export const MOVIMENTO = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };
export const PROIBIDAS = new Set(['Escape']);

const CHAVE = 'cristalia-teclas';
const PADRAO = Object.fromEntries(ACOES.map(([id, , t]) => [id, [...t]]));

// As teclas atuais: { acao: [tecla1, tecla2] }
export function lerTeclas() {
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { /* sem armazenamento ou estragado */ }
  const t = {};
  for (const [id] of ACOES) t[id] = Array.isArray(salvo?.[id]) ? salvo[id].filter((k) => typeof k === 'string' && !PROIBIDAS.has(k)).slice(0, 2) : [...PADRAO[id]];
  return t;
}
export function gravarTeclas(t) {
  try { localStorage.setItem(CHAVE, JSON.stringify(t)); } catch { /* sem armazenamento */ }
}
export function teclasPadrao() { return JSON.parse(JSON.stringify(PADRAO)); }

// De "tecla -> o que faz", para o controle ler rápido
export function montarMapas(t) {
  const mov = {}, acao = {};
  for (const [id, lista] of Object.entries(t)) for (const k of lista) {
    if (MOVIMENTO[id]) mov[k] = MOVIMENTO[id]; else acao[k] = id;
  }
  return { mov, acao };
}

// O nome da tecla para mostrar na tela (KeyW -> W, Space -> Espaço...)
const NOMES = {
  Space: 'Espaço', ShiftLeft: 'Shift esq.', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl esq.', ControlRight: 'Ctrl dir.',
  AltLeft: 'Alt', AltRight: 'Alt Gr', Enter: 'Enter', NumpadEnter: 'Enter (num.)', Tab: 'Tab', Backspace: 'Apagar', CapsLock: 'Caps Lock',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Semicolon: 'Ç', Quote: '~', BracketLeft: '´', BracketRight: '[',
  Backslash: ']', Comma: ',', Period: '.', Slash: ';', IntlRo: '/', Minus: '-', Equal: '=', Backquote: "'",
};
export function nomeTecla(code) {
  if (!code) return '—';
  if (NOMES[code]) return NOMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}
