// =============================================================
// FASE 4: SOM AMBIENTE DE CADA BIOMA (gerado por código, sem arquivos)
// Usa a Web Audio (o "sintetizador" que todo navegador e o Android já têm): os sons saem
// de RUÍDO (chiado) passando por FILTROS (que deixam só os graves, só os agudos ou uma faixa),
// com o volume e o tom mudando aos poucos e ao acaso. Por isso nunca se repete igual,
// não precisa baixar nada e não tem problema de licença (é 100% do jogo).
//
//  Floresta:    vento nas folhas e o farfalhar das copas
//  Deserto:     vento seco com rajadas e o chiado da areia (de noite, mais frio e mais grave)
//  Vulcânico:   ronco grave, borbulhar e estalos de lava e, às vezes, uma explosão bem distante
//  Gelo:        vento frio assobiando e estalos de gelo de vez em quando
//  Arquipélago: ondas que chegam e voltam
//  Reino:       só uma brisa fraca
// Sem passarinho, grilo ou sapo (regra do Cristalia: todo ser vivo é um monstro capturável).
//
// Regras: só os 2 biomas mais fortes no lugar tocam ao mesmo tempo; na divisa um diminui
// enquanto o outro aumenta (~3 s); de noite o vento fica mais calmo; na batalha o som abaixa;
// dentro das masmorras some (elas são cavernas e torres fechadas); com o app em segundo plano,
// para. O navegador e o Android só deixam tocar som DEPOIS do primeiro toque na tela.
//
// SONS GRAVADOS (para o futuro): se um dia tiver arquivos próprios ou com licença livre,
// ponha em apps/cristalia/sons/ e escreva o nome aqui. O arquivo toca em loop no lugar do
// som gerado daquele bioma. Ex.: ARQUIVOS = { planta: 'sons/floresta.ogg' }
// =============================================================
import { pesosEm, idDoPeso, N_PESOS } from './mapa/gerador.js';

export const ARQUIVOS = {}; // { planta: 'sons/floresta.ogg', terra: 'sons/deserto.ogg', fogo: 'sons/vulcao.ogg', raio: 'sons/gelo.ogg', agua: 'sons/arquipelago.ogg' }
export const VOLUMES = [
  { id: 'alto', nome: 'Alto', v: 1 },
  { id: 'medio', nome: 'Médio', v: 0.6 },
  { id: 'baixo', nome: 'Baixo', v: 0.3 },
  { id: 'desligado', nome: 'Desligado', v: 0 },
];
const CHAVE = 'cristalia-som';
const GANHO_GERAL = 0.55; // o volume máximo do ambiente (ele fica "de fundo")
const rnd = (a, b) => a + Math.random() * (b - a);

export class SomAmbiente {
  constructor() {
    let v = 'medio';
    try { v = localStorage.getItem(CHAVE) || 'medio'; } catch { /* sem armazenamento */ }
    this.nivel = VOLUMES.find((x) => x.id === v) || VOLUMES[1];
    this.ctx = null;
    this.canais = {};   // bioma -> canal tocando
    this.alvos = {};    // bioma -> volume desejado (0 a 1)
    this.passo = 0;
    this.fora = 1;      // 1 normal; menos na batalha; 0 nas masmorras
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else if (this.nivel.v > 0) this.ctx.resume();
    });
  }

  // Chamado em todo toque: o primeiro cria o som (antes disso o navegador não deixa)
  destravar() {
    if (this.nivel.v <= 0) return;
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return; // aparelho sem Web Audio: fica sem som
      this.ctx = new C();
      this.mestre = this.ctx.createGain();
      this.mestre.gain.value = 0;
      this.mestre.connect(this.ctx.destination);
      this.branco = this.criarRuido(false);
      this.marrom = this.criarRuido(true);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
  }

  trocarVolume() {
    this.nivel = VOLUMES[(VOLUMES.indexOf(this.nivel) + 1) % VOLUMES.length];
    try { localStorage.setItem(CHAVE, this.nivel.id); } catch { /* sem armazenamento */ }
    if (this.nivel.v > 0) this.destravar();
    if (this.ctx) {
      this.mestre.gain.setTargetAtTime(this.nivel.v * GANHO_GERAL * this.fora, this.ctx.currentTime, 0.3);
      if (this.nivel.v <= 0) setTimeout(() => { if (this.nivel.v <= 0) { for (const b of Object.keys(this.canais)) this.pararCanal(b); this.ctx.suspend(); } }, 1200);
    }
    return this.nivel;
  }

  // 4 segundos de chiado (branco: todos os tons; marrom: puxado para o grave, como ronco e mar)
  criarRuido(marrom) {
    const n = this.ctx.sampleRate * 4, buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    let ult = 0;
    for (let i = 0; i < n; i++) {
      const b = Math.random() * 2 - 1;
      if (marrom) { ult = (ult + 0.02 * b) / 1.02; d[i] = ult * 3.5; } else d[i] = b;
    }
    return buf;
  }
  fonte(buf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.start(0, Math.random() * 3.9);
    return s;
  }
  filtro(tipo, freq, q = 1) {
    const f = this.ctx.createBiquadFilter();
    f.type = tipo; f.frequency.value = freq; f.Q.value = q;
    return f;
  }
  ganho(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  // liga uma corrente de nós: a -> b -> c ...
  ligar(...nos) { for (let i = 0; i < nos.length - 1; i++) nos[i].connect(nos[i + 1]); return nos[nos.length - 1]; }

  // um "estalo" curto (tom que cai rápido): gelo e lava
  estalo(saida, freq, dur, vol, tipo = 'sine') {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = this.ganho(0);
    o.type = tipo; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    this.ligar(o, g, saida); o.start(t); o.stop(t + dur + 0.05);
  }
  // um sopro curto de chiado filtrado (bolha, crepitar, explosão distante)
  sopro(saida, tipo, freq, q, dur, vol, ataque = 0.005) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = this.filtro(tipo, freq, q), g = this.ganho(0);
    s.buffer = tipo === 'lowpass' && freq < 300 ? this.marrom : this.branco;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    this.ligar(s, f, g, saida); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
  }

  // ---------- os canais de cada bioma ----------
  criarCanal(bioma) {
    const c = this.ctx, saida = this.ganho(0);
    saida.connect(this.mestre);
    const canal = { saida, fontes: [], tick: () => {}, prox: 0 };
    if (ARQUIVOS[bioma]) { // som gravado (se existir na lista)
      const el = new Audio(ARQUIVOS[bioma]); el.loop = true; el.crossOrigin = 'anonymous';
      c.createMediaElementSource(el).connect(saida); el.play().catch(() => {});
      canal.el = el; this.canais[bioma] = canal; return canal;
    }
    const vento = (freq, q, vol) => { // chiado numa faixa: o vento
      const s = this.fonte(this.branco), f = this.filtro('bandpass', freq, q), g = this.ganho(vol);
      this.ligar(s, f, g, saida); canal.fontes.push(s); return { f, g, base: freq, vol };
    };
    const T = () => c.currentTime;
    // muda devagar o tom e o volume de um vento (rajadas ao acaso)
    const soprar = (v, noite, faixa = 0.35, frio = 1) => {
      const k = rnd(0.35, 1) * (1 - noite * 0.3);
      v.g.gain.setTargetAtTime(v.vol * k, T(), rnd(0.8, 2));
      v.f.frequency.setTargetAtTime(v.base * frio * (1 + rnd(-faixa, faixa)), T(), rnd(1, 2.5));
    };
    switch (bioma) {
      case 'planta': { // vento nas folhas + farfalhar
        const v1 = vento(900, 0.6, 0.35), v2 = vento(3200, 0.8, 0.18);
        canal.tick = (n) => { soprar(v1, n); v2.g.gain.setTargetAtTime(v2.vol * rnd(0.2, 1) * (1 - n * 0.4), T(), rnd(0.15, 0.6)); };
        break;
      }
      case 'terra': { // vento seco + chiado de areia (de noite: mais grave = mais frio)
        const v1 = vento(650, 1.4, 0.4), v2 = vento(5200, 0.7, 0.12);
        canal.tick = (n) => { soprar(v1, n, 0.45, 1 - n * 0.3); v2.g.gain.setTargetAtTime(v2.vol * rnd(0.1, 1), T(), rnd(0.5, 1.5)); };
        break;
      }
      case 'raio': { // vento frio assobiando + estalos de gelo
        const v1 = vento(420, 0.9, 0.35), a1 = vento(820, 9, 0.12), a2 = vento(1180, 11, 0.06);
        canal.tick = (n, dt) => {
          soprar(v1, n); soprar(a1, n, 0.25); soprar(a2, n, 0.2);
          canal.prox -= dt;
          if (canal.prox <= 0) { canal.prox = rnd(5, 14); this.estalo(saida, rnd(1800, 3200), rnd(0.15, 0.4), rnd(0.05, 0.1), 'triangle'); this.sopro(saida, 'highpass', 4000, 0.7, 0.05, 0.06); }
        };
        break;
      }
      case 'fogo': { // ronco grave, borbulhas, crepitar e explosões distantes
        const s = this.fonte(this.marrom), f = this.filtro('lowpass', 140, 0.7), g = this.ganho(0.7);
        this.ligar(s, f, g, saida); canal.fontes.push(s);
        canal.bolha = 0; canal.boom = rnd(20, 45);
        canal.tick = (n, dt) => {
          g.gain.setTargetAtTime(rnd(0.5, 0.8), T(), 1.5);
          canal.bolha -= dt;
          if (canal.bolha <= 0) {
            canal.bolha = rnd(0.15, 0.9);
            if (Math.random() < 0.6) this.sopro(saida, 'bandpass', rnd(180, 420), 4, rnd(0.06, 0.14), rnd(0.12, 0.25)); // bolha
            else this.sopro(saida, 'highpass', rnd(2500, 5000), 1, 0.03, rnd(0.05, 0.12));                        // crepitar
          }
          canal.boom -= dt;
          if (canal.boom <= 0) { canal.boom = rnd(25, 60); this.sopro(saida, 'lowpass', 120, 0.8, 2.8, 0.55, 0.06); } // explosão lá longe
        };
        break;
      }
      case 'agua': { // ondas: o chiado do mar sobe (a onda quebra) e desce (volta), cada uma de um tamanho
        const s = this.fonte(this.marrom), f = this.filtro('lowpass', 500, 0.6), g = this.ganho(0.15);
        const s2 = this.fonte(this.branco), f2 = this.filtro('highpass', 2500, 0.5), g2 = this.ganho(0);
        this.ligar(s, f, g, saida); this.ligar(s2, f2, g2, saida); canal.fontes.push(s, s2);
        canal.onda = 0;
        canal.tick = (n, dt) => {
          canal.onda -= dt;
          if (canal.onda > 0) return;
          const t = T(), per = rnd(5.5, 9.5), forca = rnd(0.55, 1);
          canal.onda = per;
          g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
          g.gain.linearRampToValueAtTime(0.9 * forca, t + per * 0.35); g.gain.linearRampToValueAtTime(0.12, t + per);
          f.frequency.cancelScheduledValues(t); f.frequency.setValueAtTime(f.frequency.value, t);
          f.frequency.linearRampToValueAtTime(1400 * forca, t + per * 0.35); f.frequency.linearRampToValueAtTime(400, t + per);
          g2.gain.cancelScheduledValues(t); g2.gain.setValueAtTime(0, t);
          g2.gain.linearRampToValueAtTime(0.12 * forca, t + per * 0.4); g2.gain.linearRampToValueAtTime(0, t + per * 0.85); // a espuma chiando
        };
        break;
      }
      default: { // o Reino: uma brisa fraca
        const v1 = vento(700, 0.6, 0.18);
        canal.tick = (n) => soprar(v1, n);
      }
    }
    this.canais[bioma] = canal;
    return canal;
  }

  pararCanal(b) {
    const c = this.canais[b]; if (!c) return;
    for (const s of c.fontes) { try { s.stop(); } catch { /* já parou */ } s.disconnect(); }
    if (c.el) { c.el.pause(); c.el.src = ''; }
    c.saida.disconnect();
    delete this.canais[b];
  }

  // Um quadro. lugar = { x, z } do jogador (ou null: sem mapa), fora = 1 no mapa, menos na batalha, 0 nas masmorras
  atualizar(dt, lugar, noite, fora) {
    if (!this.ctx || this.ctx.state !== 'running' || this.nivel.v <= 0) return;
    this.passo -= dt;
    if (this.passo > 0) return;
    const dtp = 0.25 - this.passo; this.passo = 0.25; // 4 vezes por segundo basta
    if (fora !== this.fora) { this.fora = fora; }
    this.mestre.gain.setTargetAtTime(this.nivel.v * GANHO_GERAL * this.fora, this.ctx.currentTime, 0.6);
    // o quanto vale cada bioma onde o jogador está; só os 2 maiores tocam
    for (const b of Object.keys(this.alvos)) this.alvos[b] = 0;
    if (lugar) {
      const P = pesosEm(lugar.x, lugar.z), ord = [];
      for (let i = 0; i < N_PESOS; i++) if (P[i] > 0.02) ord.push([idDoPeso(i), P[i]]);
      ord.sort((a, b) => b[1] - a[1]);
      const dois = ord.slice(0, 2), soma = dois.reduce((s, [, w]) => s + w, 0) || 1;
      for (const [b, w] of dois) this.alvos[b] = w / soma;
    }
    for (const [b, alvo] of Object.entries(this.alvos)) {
      let c = this.canais[b];
      if (!c && alvo > 0) c = this.criarCanal(b);
      if (!c) continue;
      c.saida.gain.setTargetAtTime(alvo, this.ctx.currentTime, 1); // ~3 s para trocar
      if (alvo > 0) { c.zero = 0; c.tick(noite, dtp); }
      else if ((c.zero = (c.zero || 0) + dtp) > 6) this.pararCanal(b); // sumiu de vez: libera
    }
  }

  // Para o teste: o que está tocando
  info() {
    const c = {};
    for (const [b, k] of Object.entries(this.canais)) c[b] = +k.saida.gain.value.toFixed(2);
    return { estado: this.ctx?.state || 'sem som', volume: this.nivel.id, mestre: this.mestre ? +this.mestre.gain.value.toFixed(2) : 0, canais: c };
  }
}
