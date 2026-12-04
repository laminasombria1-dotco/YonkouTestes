// =============================================================
// DIÁRIO DE EXPLORAÇÃO (menu de pausa > "Diário")
// Um painel simples que só MOSTRA o que o jogo já sabe (vilas, dungeons, masmorras) e o que
// a Fase 5 anota (monumentos investigados e baús abertos). Não muda nada do jogo.
// Os números vêm de estado.exploracao (veja exploracao/exploracao.js).
// =============================================================
import { PONTOS_EXPLORACAO } from './exploracao/lugares.js';
import { TOTAIS, NOMES_MASMORRA } from './exploracao/exploracao.js';
import { MONUMENTO, SIMBOLO, NOME_BIOMA } from './exploracao/textos.js';
import { NOMES_VILA } from './vilas.js';
import { VARIACOES } from './dungeons/lista.js';

const $ = (s) => document.querySelector(s);
const ORDEM = ['raio', 'fogo', 'planta', 'agua', 'terra'];

export class Diario {
  constructor(jogo) {
    this.jogo = jogo;
    this.el = $('#tela-diario');
    $('#diario-voltar').addEventListener('click', () => this.fechar());
  }
  get aberta() { return !this.el.hidden; }
  abrir() { this.desenhar(); this.el.hidden = false; }
  fechar() { this.el.hidden = true; }

  desenhar() {
    const r = this.jogo.mundo.exploracao.resumo();
    if (!r) { $('#diario-corpo').textContent = 'Comece um jogo para usar o diário.'; return; }
    const e = r.e, T = TOTAIS;
    const card = (nome, a, total, extra = '') => `<div class="dia-card"><b>${a}<small>/${total}</small></b><span>${nome}</span>${extra ? `<i>${extra}</i>` : ''}</div>`;
    const lista = (titulo, itens) => `<details class="dia-det"><summary>${titulo}</summary>${itens.length ? `<ul>${itens.map((t) => `<li>${t}</li>`).join('')}</ul>` : '<p class="dica">Nada ainda.</p>'}</details>`;
    const nomesDg = e.dg.map((id) => VARIACOES[id]?.nome).filter(Boolean);
    const nomesMm = e.mm.map((id) => NOMES_MASMORRA[id]).filter(Boolean);
    const nomesVila = e.vilas.map((id) => NOMES_VILA[id]).filter(Boolean);
    const bioma = ORDEM.map((b) => {
      const x = r.por[b] || { monumentos: 0, monumentosTotal: 0, baus: 0, bausTotal: 0 };
      return `<div class="dia-bioma"><span>${SIMBOLO[b]} ${NOME_BIOMA[b]}</span><span>Monumentos ${x.monumentos}/${x.monumentosTotal}</span><span>Baús ${x.baus}/${x.bausTotal}</span></div>`;
    }).join('');
    const insc = PONTOS_EXPLORACAO.filter((p) => p.tipo === 'monumento' && e.investigados.includes(p.id))
      .map((p) => { const t = MONUMENTO[p.bioma][p.v]; return `<details class="dia-insc"><summary>${SIMBOLO[p.bioma]} ${t.nome}</summary><p>${t.texto}</p></details>`; }).join('');
    $('#diario-corpo').innerHTML = `
      <div class="dia-cards">
        ${card('Vilas', e.vilas.length, T.vilas)}
        ${card('Dungeons encontradas', e.dg.length, T.dg, `${e.dgVencida.length} Reis vencidos`)}
        ${card('Masmorras', e.mm.length, T.mm, `${e.mmVencida.length} chefes vencidos`)}
        ${card('Monumentos', e.investigados.length, T.monumentos)}
        ${card('Baús', e.baus.length, T.baus)}
      </div>
      <h3>Por bioma</h3>${bioma}
      <h3>Descobertas</h3>
      ${lista('Vilas', nomesVila)}${lista('Dungeons', nomesDg)}${lista('Masmorras', nomesMm)}
      <h3>Inscrições</h3>${insc || '<p class="dica">Encoste nos monumentos antigos do mapa para ler o que está gravado neles.</p>'}`;
  }
}
