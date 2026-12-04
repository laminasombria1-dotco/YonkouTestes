// =============================================================
// TELA "TECLAS DO PC" (menu de pausa)
// Uma lista com cada ação e as 2 teclas dela. Clicou numa tecla: ela fica piscando
// "Aperte uma tecla..." e a próxima tecla apertada entra no lugar.
//  - Esc cancela; Backspace (Apagar) ou Delete deixa o lugar vazio.
//  - Se a tecla já era de outra ação, ela sai de lá (e aparece um aviso dizendo qual ficou sem).
//  - "Restaurar padrão" volta tudo ao começo. Salva no aparelho na hora.
// =============================================================
import { ACOES, PROIBIDAS, lerTeclas, gravarTeclas, teclasPadrao, nomeTecla } from './teclas.js';
import { recarregarTeclas } from './controles.js';

const NOME = Object.fromEntries(ACOES.map(([id, n]) => [id, n]));

export class TelaTeclas {
  constructor() {
    this.el = document.getElementById('tela-teclas');
    this.lista = document.getElementById('teclas-lista');
    this.aviso = document.getElementById('teclas-aviso');
    this.esperando = null; // { acao, i, botao } enquanto espera a tecla nova
    this.lista.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-acao-tecla]');
      if (b) this.esperar(b);
    });
    document.getElementById('teclas-padrao').addEventListener('click', () => {
      this.t = teclasPadrao(); this.salvar(); this.desenhar(); this.avisar('As teclas voltaram ao padrão.');
    });
    document.getElementById('teclas-voltar').addEventListener('click', () => this.fechar());
    // Pega a tecla ANTES do jogo (fase de captura): enquanto espera, nenhuma tecla vira golpe nem abre o menu
    window.addEventListener('keydown', (e) => {
      if (!this.esperando) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      this.receber(e.code);
    }, true);
  }

  get aberta() { return !this.el.hidden; }

  abrir() {
    this.t = lerTeclas();
    this.esperando = null;
    this.avisar('');
    this.desenhar();
    this.el.hidden = false;
  }
  fechar() {
    this.esperando = null;
    this.el.hidden = true;
  }

  desenhar() {
    const linhas = ACOES.map(([id, nome]) => {
      const [a, b] = this.t[id];
      const bt = (k, i) => `<button type="button" class="tecla${k ? '' : ' vazia'}" data-acao-tecla="${id}" data-i="${i}">${nomeTecla(k)}</button>`;
      return `<div class="linha-tecla"><span>${nome}</span>${bt(a, 0)}${bt(b, 1)}</div>`;
    });
    this.lista.innerHTML = linhas.join('');
  }

  esperar(botao) {
    for (const b of this.lista.querySelectorAll('.esperando')) b.classList.remove('esperando');
    this.esperando = { acao: botao.dataset.acaoTecla, i: +botao.dataset.i };
    botao.classList.add('esperando');
    botao.textContent = 'Aperte...';
    this.avisar(`Aperte a tecla nova para "${NOME[this.esperando.acao]}". Esc cancela, Apagar deixa vazio.`);
  }

  receber(code) {
    const { acao, i } = this.esperando;
    this.esperando = null;
    if (code === 'Escape') { this.desenhar(); this.avisar('Troca cancelada.'); return; }
    if (code === 'Backspace' || code === 'Delete') { this.t[acao][i] = undefined; this.limpar(acao); this.salvar(); this.desenhar(); this.avisar(`"${NOME[acao]}" ficou sem essa tecla.`); return; }
    if (PROIBIDAS.has(code)) { this.desenhar(); this.avisar('Essa tecla não pode ser trocada.'); return; }
    // a tecla já era de outra ação? sai de lá
    let tirou = null;
    for (const [id, lista] of Object.entries(this.t)) {
      const j = lista.indexOf(code);
      if (j >= 0 && !(id === acao && j === i)) { lista[j] = undefined; this.limpar(id); if (id !== acao) tirou = id; }
    }
    this.t[acao][i] = code;
    this.limpar(acao);
    this.salvar();
    this.desenhar();
    const falta = tirou && !this.t[tirou].length ? ` Atenção: "${NOME[tirou]}" ficou sem nenhuma tecla.` : '';
    this.avisar(`"${NOME[acao]}": ${nomeTecla(code)}.${tirou ? ` (Saiu de "${NOME[tirou]}".)` : ''}${falta}`);
  }

  // tira os buracos (a tecla extra vira a principal quando a principal fica vazia)
  limpar(id) { this.t[id] = this.t[id].filter(Boolean); }

  salvar() { gravarTeclas(this.t); recarregarTeclas(); }
  avisar(txt) { this.aviso.textContent = txt; }
}
