// =============================================================
// CONFIGURAÇÃO DO MAPA PROCEDURAL
// Tudo o que dá para ajustar no mapa fica aqui.
//  - O mapa é gerado a partir de uma SEMENTE (seed): a mesma semente
//    sempre dá o mesmo mapa. Todos os jogadores usam a mesma semente
//    (um mundo só para todos). O GM pode testar outra pela URL (?semente=123).
//  - O mundo é dividido em CHUNKS (quadrados de tamChunk metros). Só os
//    chunks perto do jogador ficam carregados; os longe são apagados da memória.
//  - QUALIDADES: perfis para celular fraco, médio e forte.
// =============================================================

export const CONFIG_MAPA = {
  semente: 20261121,      // seed do mundo (a mesma para todos os jogadores)
  raioMundo: 390,         // raio do mapa redondo, em metros (mundo novo: 5 biomas de ~300 m em volta do Reino)
  versaoMapa: 3,          // sobe quando o desenho do mapa muda (o jogo salvo de outro mapa acorda no castelo)
  tamChunk: 32,           // tamanho de cada chunk (m)
  divisoes: 12,           // quadrados do chão por lado do chunk (perto)
  divisoesLonge: 6,       // quadrados do chão por lado do chunk (longe: LOD)
  raioReino: 100,         // o Reino fica no meio do mapa (platô redondo com muralha)
  anelTranquilo: 45,      // depois dos portões, esses metros de cada bioma só têm monstros fracos (sem grupos)

  // Biomas em fatias em volta do Reino, na ORDEM FIXA abaixo (cada um ao lado de vizinhos que combinam):
  // Gelo (noroeste) > Vulcânico (nordeste) > Floresta (leste) > Água (sul) > Deserto (oeste) > (volta ao Gelo).
  //  raio = Gelo (Picos Nevados), planta = Floresta, terra = Deserto, fogo = Vulcânico, agua = Arquipélago
  biomas: {
    lista: ['raio', 'fogo', 'planta', 'agua', 'terra'],
    angulo0: -126,        // o 1º bioma (Gelo) fica no "noroeste" (graus; -90 = norte = -z)
    distancia: 250,       // distância do centro de cada bioma até o meio do Reino (m)
    tamanhoPorBioma: { raio: 1, planta: 1, terra: 1, fogo: 1, agua: 1 }, // quem ocupa mais espaço
    torcao: 60,           // quanto as bordas dos biomas são onduladas (m)
    transicao: 22,        // largura da mistura entre dois biomas (m)
  },

  agua: {
    nivel: -0.55,         // altura da água (rios e lagos) e da lava
    rios: 0.04,           // largura dos rios (0 = sem rios)
  },

  // Quantos pontos (de 64 por chunk) ganham um objeto (árvore, pedra, cacto...)
  densidade: { campo: 0.12, planta: 0.3, terra: 0.15, raio: 0.3, fogo: 0.17, agua: 0.16 },
  orcamentoMs: 3,         // tempo máximo por quadro criando chunks (para não travar; sempre sai pelo menos 1)
};

// Perfis de qualidade (o jogador escolhe no menu de pausa)
//  raioChunks: quantos chunks em volta ficam carregados (distância de carregamento)
//  detalhe:    até quantos chunks de distância o chão e os objetos pequenos têm detalhe total (LOD)
//  nevoa:      distância de visão (m)
//  densidade:  multiplica a quantidade de objetos
//  pixel:      resolução máxima da tela (1 = mais leve)
//  solo:       o grão do chão (Fase 3 gráfica, veja mapa/solo.js): 0 = sem textura de detalhe, 1 = uma camada, 2 = duas
//  vegetacao:  a grama 3D (Fase 2 gráfica, veja mapa/vegetacao.js). Só os chunks de detalhe total (detalhe) têm.
//    dens    = fração das células de 0,8 m que podem ter planta (o mesmo tufo que existe no Fraco existe no Forte)
//    max     = limite de plantas por chunk (trava de segurança)
//    tipos   = quais modelos existem (o Fraco só tem os simples)
//    laminas = quantas lâminas num tufo (mín, máx) · petalas = pétalas da flor · aneis/ladoArbusto = o arbusto
//    folhas  = [mín, máx, triângulos por folha] das plantas de folhas largas
//    vento   = 0 sem vento · 1 ondas simples · 2 ondas e rajadas
//    fade    = [onde as plantas começam a sumir, onde somem de vez] em metros do jogador
//              (tem que ser menor que a largura do detalhe total: 32 m por chunk de detalhe)
//  movimento:  Fase 4 gráfica (mapa/movimento.js): vento = força do vento nas árvores (0 = paradas), agua = água, lava e cachoeira se mexendo
//  ambiente:   Fase 4 gráfica (js/ambiente.js): max = partículas do bioma ao mesmo tempo em volta do jogador, folhas = quantas delas podem ser folhas caindo
export const QUALIDADES = {
  fraco: { nome: 'Fraco', raioChunks: 2, detalhe: 1, nevoa: 78, densidade: 0.6, pixel: 1, solo: 0,
    vegetacao: { dens: 0.45, max: 600, tipos: ['tufo', 'flor', 'seco'], laminas: [3, 3], petalas: 3, aneis: 1, ladoArbusto: 5, folhas: [3, 4, 1], vento: 0, fade: [14, 26] },
    movimento: { vento: 0, agua: 0 }, ambiente: { max: 40, folhas: 0 } },
  medio: { nome: 'Médio', raioChunks: 3, detalhe: 1, nevoa: 108, densidade: 1, pixel: 1.5, solo: 1,
    vegetacao: { dens: 0.8, max: 1100, tipos: ['tufo', 'flor', 'seco', 'capim', 'arbusto', 'folha'], laminas: [4, 5], petalas: 4, aneis: 2, ladoArbusto: 5, folhas: [4, 5, 1], vento: 1, fade: [18, 30] },
    movimento: { vento: 1, agua: 1 }, ambiente: { max: 140, folhas: 12 } },
  forte: { nome: 'Forte', raioChunks: 4, detalhe: 2, nevoa: 138, densidade: 1.2, pixel: 1.75, solo: 2,
    vegetacao: { dens: 1, max: 1800, tipos: ['tufo', 'flor', 'seco', 'capim', 'arbusto', 'folha'], laminas: [5, 7], petalas: 6, aneis: 2, ladoArbusto: 6, folhas: [5, 6, 2], vento: 2, fade: [34, 56] },
    movimento: { vento: 1, agua: 1 }, ambiente: { max: 300, folhas: 24 } },
};
export const ORDEM_QUALIDADES = ['fraco', 'medio', 'forte'];
const CHAVE_QUALIDADE = 'cristalia-qualidade';

// Qualidade guardada no aparelho; na 1ª vez, escolhe pelo celular
export function lerQualidade() {
  try {
    const q = localStorage.getItem(CHAVE_QUALIDADE);
    if (QUALIDADES[q]) return q;
  } catch { /* sem armazenamento */ }
  const nucleos = navigator.hardwareConcurrency || 4, memoria = navigator.deviceMemory || 4;
  return nucleos <= 4 || memoria <= 3 ? 'fraco' : 'medio';
}
export function gravarQualidade(q) {
  try { localStorage.setItem(CHAVE_QUALIDADE, q); } catch { /* sem armazenamento */ }
}
