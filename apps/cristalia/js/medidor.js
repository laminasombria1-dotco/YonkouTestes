// =============================================================
// MEDIDOR DE DESEMPENHO (Plano 6) — menu de pausa > "Medidor de desempenho"
// Um quadradinho discreto no alto da tela que mostra se o jogo está leve ou pesado NESTE aparelho.
// Só MEDE: não muda gráficos, mapa, regras, nem o jogo salvo. Desligado, não gasta nada
// (inicio() e fim() saem na primeira linha). Ligado, guarda alguns números por quadro numa
// lista fixa (sem criar objetos) e só mexe na tela 2 vezes por segundo.
//
// O que ele mostra:
//  - FPS (quadros por segundo) e o tempo de cada quadro, com semáforo: verde = liso, amarelo = ok, vermelho = pesado.
//  - Processador: o tempo que o JavaScript do jogo gasta por quadro (o desenho da placa de vídeo
//    termina depois e NÃO entra nessa conta: não existe um jeito confiável de medir a placa de vídeo no navegador).
//  - Desenhos e triângulos do quadro (vêm do próprio Three.js: renderer.info).
//  - Sessão: média, "1% piores" e quadros lentos desde que o medidor foi ligado (só mapa e batalha).
// Fica embaixo, no meio (o alto é do HUD e da barra do inimigo). Modos: Desligado > Compacto (uma linha) > Detalhado. A escolha fica no aparelho (cristalia-medidor).
// Importante: os números só valem para o aparelho onde o jogo está rodando. Medido no navegador do
// computador, NÃO é o desempenho do celular.
// =============================================================
import { QUALIDADES } from './mapa/config.js';

export const MODOS_MEDIDOR = [
  { id: 'desligado', nome: 'Desligado' },
  { id: 'compacto', nome: 'Compacto' },
  { id: 'detalhado', nome: 'Detalhado' },
];
const CHAVE = 'cristalia-medidor';
const ATUALIZAR_MS = 500;      // de quanto em quanto tempo a tela do medidor se atualiza
const JANELA_MS = 2000;        // o "agora": os últimos 2 segundos
const MAX_QUADROS = 512;       // lista fixa de quadros (cabem 2 s até a 240 Hz)
const BARRAS = 48;             // o gráfico: 48 pontos x 0,5 s = 24 s
const LIMITE_LISO = 55, LIMITE_OK = 40; // FPS: acima de 55 liso, 40 a 55 ok, abaixo pesado
const LENTO_MS = 33.4, ENGASGO_MS = 50;  // quadro lento (abaixo de 30 FPS) e engasgo
const MODOS_VISIVEIS = new Set(['mundo', 'batalha', 'evolucao', 'colecao']);
const COR = { liso: '#5fe08a', ok: '#ffd447', pesado: '#ff6b5b' };
// as causas prováveis de um engasgo (é um palpite pelos números, não uma certeza)
const CAUSAS = {
  cena: 'troca de cena', mapa: 'criação de pedaços do mapa', codigo: 'código do jogo (processador)',
  memoria: 'limpeza de memória (provável)', fora: 'fora do código do jogo (placa de vídeo, sistema ou outro app)',
};
const CURTO = { cena: 'cena', mapa: 'mapa', codigo: 'código', memoria: 'memória', fora: 'fora do jogo' };
const MAX_PIORES = 8;          // quantos engasgos o relatório lista
const JANELA_TROCA_MS = 1000;  // um engasgo até 1 s depois de trocar de cena conta como "troca de cena"
const ROTULO = { liso: 'Liso', ok: 'Médio', pesado: 'Pesado' };

const vg = (n, c = 1) => n.toFixed(c).replace('.', ',');
const mil = (n) => (n >= 10000 ? `${Math.round(n / 1000)} mil` : n >= 1000 ? `${vg(n / 1000)} mil` : String(Math.round(n)));
const tempo = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const veredito = (fps, engasgos) => {
  const v = fps >= LIMITE_LISO ? 'liso' : fps >= LIMITE_OK ? 'ok' : 'pesado';
  return v === 'liso' && engasgos >= 2 ? 'ok' : v; // muitos engasgos tiram o "liso"
};

export function lerModoMedidor() {
  try { const m = localStorage.getItem(CHAVE); if (MODOS_MEDIDOR.some((x) => x.id === m)) return m; } catch { /* sem armazenamento */ }
  return 'compacto';
}
function gravarModoMedidor(m) { try { localStorage.setItem(CHAVE, m); } catch { /* sem armazenamento */ } }

export class Medidor {
  constructor(jogo) {
    this.jogo = jogo;
    this.modo = lerModoMedidor();
    // lista fixa dos últimos quadros: início, intervalo (tempo entre dois quadros) e custo do processador
    this.ts = new Float64Array(MAX_QUADROS);
    this.iv = new Float32Array(MAX_QUADROS);
    this.cpu = new Float32Array(MAX_QUADROS);
    this.n = 0; this.cab = 0;
    this.t0 = 0; this.ult = 0; this.proxAtualizar = 0; this.intervaloAtual = 0; this.pularQuadro = true;
    this.saiu = false; // a aba foi para segundo plano (o tempo parado não conta)
    document.addEventListener('visibilitychange', () => { this.saiu = true; });
    // o que o quadro anterior fez (o engasgo de agora foi causado pelo trabalho do quadro de antes)
    this.ant = { cpu: 0, ger: 0, msGer: 0 };
    this.gerPass = 0; this.msPass = 0; this.modoPass = null; this.masmPass = false;
    this.tTroca = -1e9; this.trocaDesc = ''; this.heapAnt = 0; this.ultimaCausa = ''; this.tUltimaCausa = 0;
    this.hist = new Float32Array(BARRAS); this.nHist = 0; // tempo médio por quadro a cada 0,5 s
    this.zerarSessao();
    this.montar();
    this.aplicarModo();
  }

  // ---------- a tela do medidor ----------
  montar() {
    const el = this.el = document.getElementById('medidor');
    el.innerHTML = `
      <div class="med-topo"><i class="med-luz"></i><b class="med-fps">--</b><small>FPS</small><span class="med-rotulo"></span></div>
      <div class="med-det">
        <canvas class="med-grafico" width="96" height="22"></canvas><small class="med-legenda">Barras: tempo por quadro (24 s), mais alto = mais lento. Linha = 30 FPS.</small>
        <div><span>Quadro</span><b data-m="quadro"></b></div>
        <div><span>Processador</span><b data-m="cpu"></b></div>
        <div><span>Desenhos</span><b data-m="calls"></b></div>
        <div><span>Triângulos</span><b data-m="tri"></b></div>
        <div><span>Texturas</span><b data-m="mem"></b></div>
        <div><span>Qualidade</span><b data-m="qual"></b></div>
        <div><span>Engasgos</span><b data-m="eng"></b></div>
        <div class="med-so-chrome"><span>Memória JS</span><b data-m="heap"></b></div>
        <div><span>Sessão</span><b data-m="sessao"></b></div>
        <div><span>1% piores</span><b data-m="piores"></b></div>
        <p class="med-dica" data-m="dica"></p>
      </div>`;
    this.r = {};
    el.querySelectorAll('[data-m]').forEach((e) => { this.r[e.dataset.m] = e; });
    this.luz = el.querySelector('.med-luz');
    this.rFps = el.querySelector('.med-fps');
    this.rRotulo = el.querySelector('.med-rotulo');
    this.canvas = el.querySelector('.med-grafico');
    this.g2 = this.canvas.getContext('2d');
    if (!performance.memory) el.querySelector('.med-so-chrome').hidden = true;
    this.ultTexto = new Map();
  }
  texto(chave, valor) { // só mexe no DOM se o texto mudou
    if (this.ultTexto.get(chave) === valor) return;
    this.ultTexto.set(chave, valor);
    const e = this.r[chave];
    if (e) e.textContent = valor;
  }

  // ---------- modo (menu de pausa) ----------
  trocarModo() {
    const i = MODOS_MEDIDOR.findIndex((m) => m.id === this.modo);
    this.modo = MODOS_MEDIDOR[(i + 1) % MODOS_MEDIDOR.length].id;
    gravarModoMedidor(this.modo);
    this.aplicarModo();
    this.zerarSessao();
    return this.modo;
  }
  get nomeModo() { return MODOS_MEDIDOR.find((m) => m.id === this.modo).nome; }
  get ligado() { return this.modo !== 'desligado'; }
  aplicarModo() {
    this.el.dataset.modo = this.modo;
    this.el.hidden = !this.ligado || !this.mostrando;
    this.n = 0; this.cab = 0; this.ult = 0; this.nHist = 0; this.proxAtualizar = 0;
    this.jogo.atualizarBotaoMedidor?.();
  }
  get mostrando() { return MODOS_VISIVEIS.has(this.jogo.modo); }

  // ---------- a sessão (média desde que o medidor foi ligado) ----------
  zerarSessao() {
    this.sessao = { segundos: 0, quadros: 0, soma: 0, pior: 0, lentos: 0, engasgos: 0, bins: new Uint32Array(201), somaCalls: 0, somaTri: 0, maxCalls: 0, maxTri: 0, nAmostras: 0, causas: {}, piores: [] };
  }

  // ---------- chamado pelo laço do jogo (main.js > quadro) ----------
  inicio() {
    if (this.modo === 'desligado') return;
    const agora = this.t0 = performance.now();
    const iv = this.ult ? agora - this.ult : 0;
    this.ult = agora;
    // o 1º quadro e o voltar de outra aba (app em segundo plano) não contam; uma parada longa com o jogo na tela conta
    const voltou = this.saiu; this.saiu = false;
    if (iv <= 0 || document.hidden || voltou) { this.pularQuadro = true; return; }
    this.pularQuadro = false;
    this.iv[this.cab] = iv; this.ts[this.cab] = agora;
    this.intervaloAtual = iv;
  }
  fim() {
    if (this.modo === 'desligado') return;
    const agora = performance.now();
    if (!this.pularQuadro) {
      const cpu = this.cpu[this.cab] = agora - this.t0;
      this.cab = (this.cab + 1) % MAX_QUADROS;
      if (this.n < MAX_QUADROS) this.n++;
      const contou = this.contarSessao(this.intervaloAtual);
      this.acompanhar(agora, cpu, contou);
    }
    if (agora >= this.proxAtualizar) { this.proxAtualizar = agora + ATUALIZAR_MS; this.atualizar(agora); }
  }
  contarSessao(iv) {
    const j = this.jogo;
    if (!MODOS_VISIVEIS.has(j.modo) || j.modo === 'evolucao' || j.modo === 'colecao' || j.emPe) return false; // a sessão só conta mapa e batalha
    const s = this.sessao;
    s.segundos += iv / 1000; s.quadros++; s.soma += iv;
    if (iv > s.pior) s.pior = iv;
    if (iv > LENTO_MS) s.lentos++;
    if (iv > ENGASGO_MS) s.engasgos++;
    s.bins[Math.min(200, Math.round(iv))]++;
    return true;
  }

  // ---------- o registro dos engasgos: quando, quanto, onde e a causa provável ----------
  // Chamado a cada quadro, só com contas simples (nada é criado, a não ser quando há um engasgo).
  acompanhar(agora, cpu, contou) {
    const j = this.jogo, st = j.mundo?.chunks?.stats;
    const ger = st ? st.gerados - this.gerPass : 0, msGer = st ? st.msTotal - this.msPass : 0;
    if (st) { this.gerPass = st.gerados; this.msPass = st.msTotal; }
    const modo = j.modo, masm = !!j.mundo?.masmorras?.ativa;
    if (this.modoPass !== null && (modo !== this.modoPass || masm !== this.masmPass)) { // trocou de cena
      this.tTroca = agora;
      this.trocaDesc = masm !== this.masmPass ? (masm ? 'entrou numa masmorra ou dungeon' : 'saiu da masmorra ou dungeon') : `${this.modoPass} para ${modo}`;
    }
    this.modoPass = modo; this.masmPass = masm;
    const iv = this.intervaloAtual;
    if (contou && iv > ENGASGO_MS) this.registrarEngasgo(agora, iv, modo, masm);
    this.ant.cpu = cpu; this.ant.ger = ger; this.ant.msGer = msGer;
  }
  registrarEngasgo(agora, ms, modo, masm) {
    const s = this.sessao, a = this.ant;
    let causa;
    if (agora - this.tTroca < JANELA_TROCA_MS) causa = 'cena';
    else if (a.ger > 0 && a.msGer >= Math.max(8, a.cpu * 0.4)) causa = 'mapa';
    else if (a.cpu >= ms * 0.6) causa = 'codigo';
    else if (performance.memory && this.heapAnt && performance.memory.usedJSHeapSize < this.heapAnt - 1.5 * 1048576) causa = 'memoria';
    else causa = 'fora';
    s.causas[causa] = (s.causas[causa] || 0) + 1;
    this.ultimaCausa = CURTO[causa]; this.tUltimaCausa = agora;
    const lista = s.piores;
    if (lista.length < MAX_PIORES || ms > lista[lista.length - 1].ms) {
      lista.push({ t: s.segundos, ms, cpu: a.cpu, ger: a.ger, msGer: a.msGer, modo: masm ? 'masmorra/dungeon' : modo, zona: this.jogo.mundo?.zonaAvisada || '', causa, troca: causa === 'cena' ? this.trocaDesc : '' });
      lista.sort((x, y) => y.ms - x.ms);
      if (lista.length > MAX_PIORES) lista.length = MAX_PIORES;
    }
  }

  // ---------- as contas (2 vezes por segundo) ----------
  janela(agora) {
    let n = 0, soma = 0, somaCpu = 0, pior = 0, engasgos = 0;
    for (let k = 1; k <= this.n; k++) {
      const i = (this.cab - k + MAX_QUADROS) % MAX_QUADROS;
      if (agora - this.ts[i] > JANELA_MS) break;
      n++; soma += this.iv[i]; somaCpu += this.cpu[i];
      if (this.iv[i] > pior) pior = this.iv[i];
      if (this.iv[i] > ENGASGO_MS) engasgos++;
    }
    return { n, soma, somaCpu, pior, engasgos };
  }
  percentilPior(p = 0.01) { // o quadro mais lento entre os 1% piores da sessão (ms)
    const s = this.sessao;
    if (!s.quadros) return 0;
    let alvo = Math.max(1, Math.ceil(s.quadros * p)), acc = 0;
    for (let b = 200; b >= 0; b--) { acc += s.bins[b]; if (acc >= alvo) return b; }
    return 0;
  }
  atualizar(agora) {
    const j = this.jogo;
    const mostrar = this.mostrando && this.ligado;
    if (this.el.hidden === mostrar) this.el.hidden = !mostrar;
    if (!mostrar) return;
    const w = this.janela(agora);
    if (w.n < 3) return;
    const fps = w.n / w.soma * 1000, msQ = w.soma / w.n, msCpu = w.somaCpu / w.n;
    const v = veredito(fps, w.engasgos);
    this.luz.style.background = COR[v];
    this.luz.style.boxShadow = `0 0 6px ${COR[v]}`;
    this.rFps.textContent = String(Math.round(fps));
    this.rFps.style.color = COR[v];
    this.rRotulo.textContent = ROTULO[v];
    this.hist[this.nHist % BARRAS] = msQ; this.nHist++;
    const info = j.renderer.info;
    const sessao = this.sessao;
    if (MODOS_VISIVEIS.has(j.modo) && j.modo !== 'evolucao' && j.modo !== 'colecao') { // média de desenhos e triângulos
      sessao.nAmostras++; sessao.somaCalls += info.render.calls; sessao.somaTri += info.render.triangles;
      if (info.render.calls > sessao.maxCalls) sessao.maxCalls = info.render.calls;
      if (info.render.triangles > sessao.maxTri) sessao.maxTri = info.render.triangles;
    }
    if (performance.memory) this.heapAnt = performance.memory.usedJSHeapSize; // para perceber a limpeza de memória num engasgo
    if (this.modo !== 'detalhado') return;
    this.texto('quadro', `${vg(msQ)} ms (pior ${vg(w.pior, 0)})`);
    this.texto('eng', `${w.engasgos}${agora - this.tUltimaCausa < 8000 ? ' · último: ' + this.ultimaCausa : ''}`);
    this.texto('cpu', `${vg(msCpu)} ms (${Math.round(msCpu / msQ * 100)}%)`);
    this.texto('calls', String(info.render.calls));
    this.texto('tri', mil(info.render.triangles));
    this.texto('mem', `${info.memory.textures} · geom. ${info.memory.geometries}`);
    const q = QUALIDADES[j.mundo?.chunks?.nomeQ]?.nome || '?';
    this.texto('qual', `${q} · ${vg(j.renderer.getPixelRatio())}×`);
    if (performance.memory) this.texto('heap', `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB`);
    this.texto('sessao', sessao.quadros ? `${tempo(sessao.segundos)} · ${Math.round(sessao.quadros / sessao.soma * 1000)} FPS` : 'mapa e batalha');
    const p1 = this.percentilPior();
    this.texto('piores', p1 ? `${Math.round(1000 / p1)} FPS · ${Math.round(sessao.lentos / sessao.quadros * 100)}% lentos` : '--');
    this.texto('dica', this.dica(v, fps, msQ, msCpu));
    this.desenharGrafico();
  }
  // uma indicação simples do que provavelmente está limitando (não é certeza: o navegador não mede a placa de vídeo)
  dica(v, fps, msQ, msCpu) {
    if (v === 'liso') return 'Rodando leve neste aparelho.';
    const nomeQ = this.jogo.mundo?.chunks?.nomeQ;
    const sug = nomeQ && nomeQ !== 'fraco' ? ' Tente a qualidade Fraco.' : '';
    if (msCpu / msQ > 0.7) return `Limite provável: processador (o código do jogo).${sug}`;
    return `Limite provável: placa de vídeo ou tela.${sug}`;
  }
  desenharGrafico() {
    const g = this.g2, W = this.canvas.width, H = this.canvas.height, n = Math.min(this.nHist, BARRAS);
    g.clearRect(0, 0, W, H);
    const lar = W / BARRAS;
    for (let k = 0; k < n; k++) {
      const ms = this.hist[(this.nHist - n + k) % BARRAS];
      const alt = Math.max(2, Math.min(1, ms / 50) * H);
      g.fillStyle = ms <= 1000 / LIMITE_LISO + 1 ? COR.liso : ms <= 1000 / LIMITE_OK + 1 ? COR.ok : COR.pesado;
      g.fillRect((BARRAS - n + k) * lar, H - alt, lar - 1, alt);
    }
    g.fillStyle = 'rgba(255,255,255,0.35)'; // a linha de 30 FPS (33 ms)
    g.fillRect(0, H - (LENTO_MS / 50) * H, W, 1);
  }

  // ---------- o relatório (para copiar e me mandar) ----------
  relatorio() {
    const j = this.jogo, s = this.sessao, r = j.renderer;
    let gpu = '?';
    try {
      const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    } catch { /* sem a informação */ }
    const q = QUALIDADES[j.mundo?.chunks?.nomeQ]?.nome || '?';
    const p1 = this.percentilPior();
    const movel = /Mali|Adreno|PowerVR|Apple/i.test(gpu) || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad/i.test(navigator.userAgent));
    const pc = /SwiftShader|NVIDIA|GeForce|Radeon|Intel|Direct3D|llvmpipe/i.test(gpu) && !movel;
    const linhas = ['Relatório do medidor de desempenho (Cristalia)'];
    if (!s.quadros) { linhas.push('Ainda sem dados: jogue um pouco no mapa ou na batalha com o medidor ligado.'); }
    else {
      linhas.push(
        `Duração medida: ${tempo(s.segundos)} (só mapa e batalha)`,
        `FPS médio: ${Math.round(s.quadros / s.soma * 1000)}`,
        `1% piores: ${p1 ? Math.round(1000 / p1) + ' FPS' : '--'}`,
        `Pior quadro: ${vg(s.pior, 0)} ms`,
        `Quadros lentos (abaixo de 30 FPS): ${vg(s.lentos / s.quadros * 100)}%`,
        `Engasgos (mais de ${ENGASGO_MS} ms): ${s.engasgos}`,
        `Desenhos: média ${s.nAmostras ? Math.round(s.somaCalls / s.nAmostras) : '--'}, máximo ${s.maxCalls}`,
        `Triângulos: média ${s.nAmostras ? mil(s.somaTri / s.nAmostras) : '--'}, máximo ${mil(s.maxTri)}`,
      );
      if (s.piores.length) {
        linhas.push('', 'Engasgos por causa provável (é um palpite pelos números):');
        for (const id of Object.keys(CAUSAS)) if (s.causas[id]) linhas.push(`  - ${CAUSAS[id]}: ${s.causas[id]}`);
        linhas.push(`Os ${s.piores.length} piores engasgos (quando · duração · onde · causa provável):`);
        s.piores.forEach((e, i) => {
          const extra = [`processador do quadro anterior ${vg(e.cpu, 0)} ms`];
          if (e.ger > 0) extra.push(`mapa criou ${e.ger} pedaço${e.ger > 1 ? 's' : ''} (${vg(e.msGer, 0)} ms)`);
          linhas.push(`  ${i + 1}) ${tempo(e.t)} · ${vg(e.ms, 0)} ms · ${e.modo}${e.zona ? ', ' + e.zona : ''} · ${CAUSAS[e.causa]}${e.troca ? ' (' + e.troca + ')' : ''} · ${extra.join(' · ')}`);
        });
        linhas.push('');
      }
    }
    linhas.push(
      `Qualidade do jogo: ${q} · ${vg(r.getPixelRatio())}× pixels · imagem ${r.domElement.width}×${r.domElement.height}`,
      `Aparelho: ${navigator.hardwareConcurrency || '?'} núcleos · ${navigator.deviceMemory ? '~' + navigator.deviceMemory + ' GB' : 'memória ?'} · tela ${screen.width}×${screen.height} · placa de vídeo: ${gpu}`,
      movel ? 'Origem: aparelho móvel (a placa de vídeo é de celular ou tablet).'
        : pc ? 'Atenção: este relatório parece vir de um computador, não do celular: não vale como medida do celular.'
          : 'Atenção: não deu para saber se veio do celular ou do computador. Só vale como medida do celular se vier dele.',
    );
    return linhas.join('\n');
  }
  async copiar() {
    const texto = this.relatorio();
    try { await navigator.clipboard.writeText(texto); return true; } catch { /* tenta o jeito antigo */ }
    try {
      const t = document.createElement('textarea');
      t.value = texto; t.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    } catch { return false; }
  }
}
