// =============================================================
// FASE 4 GRÁFICA: MOVIMENTO (vento nas árvores, água, lava e ácido)
// Tudo aqui roda na placa de vídeo (no "shader", o programinha que pinta cada ponto),
// com um relógio só para todos os chunks (UNI_MOV.uTempo). Nenhum desenho a mais.
//  - Vento: as copas, palmeiras, arbustos e folhas balançam um pouco. Quanto mais alto
//    do chão, mais mexe (mas as árvores grandes mexem pouco: ~10 cm no topo). O tronco e as
//    pedras ficam parados. A direção é a mesma numa região inteira (um sopro que passa),
//    com dois ritmos misturados e rajadas lentas. A força muda por bioma (uVento).
//  - Água: ondinhas na cor, brilho do sol que corre na superfície, espuma da margem
//    pulsando (no Arquipélago a espuma vai e volta como onda na praia) e a superfície
//    subindo e descendo um pouco em ondas.
//  - Lava: manchas claras que correm devagar. Ácido: bolhas que acendem.
// O perfil Fraco desliga tudo (uAnim = 0 e uVento = 0): fica como era antes.
// =============================================================
import * as THREE from 'three';

export const UNI_MOV = {
  uTempo: { value: 0 },
  uVento: { value: 0 },  // força do vento nas árvores (0 = parado; ~1 = normal)
  uAnim: { value: 1 },   // 0 = água e lava paradas (Fraco)
  uBrilho: { value: 0 }, // o brilho do sol na água (0 à noite)
};

// Força do vento de cada bioma (mais no Gelo e no Deserto, menos na Floresta fechada)
export const VENTO_BIOMA = { raio: 1.25, terra: 1.2, agua: 1.05, fogo: 0.7, planta: 0.75, campo: 0.85 };

// A copa de uma árvore: quanto a peça pode balançar (só o que tem cor de folha).
// Verde-amarelado até verde-azulado, com um pouco de cor. Tronco, pedra, neve e areia ficam parados.
const _hsl = {};
export function eFolhagem(cor) {
  cor.getHSL(_hsl);
  return _hsl.s > 0.16 && _hsl.h > 0.15 && _hsl.h < 0.55 && _hsl.l > 0.06;
}
// Quanto um ponto balança, pela altura dele acima do chão (contínuo: as peças da mesma árvore não se separam)
export function pesoBalanco(altura) {
  return altura <= 0 ? 0 : 1 - Math.exp(-altura / 1.2);
}

// ---------- vento nas árvores ----------
// Acrescenta o vento a um material que já tem outro onBeforeCompile (o furo e o desbota): os dois continuam.
export function comVento(m) {
  if (m.userData.vento) return m;
  m.userData.vento = true;
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    antes?.call(m, sh, r);
    sh.uniforms.uTempo = UNI_MOV.uTempo; sh.uniforms.uVento = UNI_MOV.uVento;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float balanco;
uniform float uTempo; uniform float uVento;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ float w = balanco * uVento;
  if (w > 0.0) {
    const vec2 dir = vec2(0.894, 0.447);
    vec3 pm = (modelMatrix * vec4(transformed, 1.0)).xyz;
    // a onda anda pelo mundo (o mesmo sopro numa região) e cada árvore tem um atraso (sin/cos da posição)
    float onda = uTempo * 1.15 + dot(pm.xz, dir) * 0.07 + sin(pm.x * 0.19) * 1.6 + cos(pm.z * 0.23) * 1.6;
    float raj = 0.55 + 0.45 * sin(uTempo * 0.31 + dot(pm.xz, dir) * 0.012); // rajadas lentas
    float s = sin(onda) * 0.7 + sin(onda * 2.13 + 1.3) * 0.3;
    transformed.xz += (dir * s * raj + vec2(-dir.y, dir.x) * sin(onda * 0.71 + 2.0) * 0.3) * w * 0.1;
  } }`);
  };
  m.customProgramCacheKey = () => (chave ? chave.call(m) : '') + '|vento';
  m.needsUpdate = true;
  return m;
}

// ---------- água viva ----------
// tipo: 'lago' (lagos e rios), 'arq' (o mar do Arquipélago: a espuma vai e volta na praia)
export function aguaViva(m, tipo = 'lago') {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = UNI_MOV.uTempo; sh.uniforms.uAnim = UNI_MOV.uAnim; sh.uniforms.uBrilho = UNI_MOV.uBrilho;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float espuma;
uniform float uTempo; uniform float uAnim;
varying vec3 vPM; varying float vEsp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vEsp = espuma;
vPM = (modelMatrix * vec4(transformed, 1.0)).xyz;
transformed.y += (sin(vPM.x * 0.55 + uTempo * 1.3) + sin(vPM.z * 0.7 - uTempo * 1.05)) * 0.025 * uAnim;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTempo; uniform float uAnim; uniform float uBrilho;
varying vec3 vPM; varying float vEsp;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float ondW = 0.0, glW = 0.0;
if (uAnim > 0.0) {
  vec2 p = vPM.xz;
  // ondinhas: o tom sobe e desce um pouco
  ondW = sin(p.x * 1.3 + uTempo * 1.2 + sin(p.y * 0.6) * 1.4) * 0.5 + sin(p.y * 1.7 - uTempo * 0.9 + sin(p.x * 0.5) * 1.5) * 0.5;
  diffuseColor.rgb *= 1.0 + ondW * 0.055;
  // o brilho do sol: pontinhos que correm
  float b = sin(p.x * 2.3 + uTempo * 1.7 + ondW) * sin(p.y * 2.1 - uTempo * 1.3);
  glW = smoothstep(0.72, 0.97, b) * uBrilho;
  // a espuma da margem
  ${tipo === 'arq'
    ? 'float vai = 0.5 + 0.5 * sin(uTempo * 0.75 + p.x * 0.08 + p.y * 0.06); // a onda chega e volta\n  float esp = smoothstep(0.08, 0.3, vEsp - (1.0 - vai) * 0.75) * (0.55 + 0.45 * ondW);'
    : 'float esp = vEsp * (0.6 + 0.4 * sin(uTempo * 1.4 - vEsp * 5.0 + p.x * 0.3 + p.y * 0.2));'}
  esp = clamp(esp, 0.0, 1.0) * uAnim;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), esp * 0.5);
  diffuseColor.a = max(diffuseColor.a, esp * 0.85);
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.96, 0.85) * glW * 0.45;`);
  };
  m.customProgramCacheKey = () => 'agua4' + tipo;
  m.needsUpdate = true;
  return m;
}

// ---------- lava e ácido ----------
export function lavaViva(m, acido = false) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = UNI_MOV.uTempo; sh.uniforms.uAnim = UNI_MOV.uAnim;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPM = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo; uniform float uAnim; varying vec3 vPM;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uAnim > 0.0) {
  vec2 p = vPM.xz;
  ${acido
    ? `float b = sin(p.x * 3.1 + sin(p.y * 1.3) * 2.0) * sin(p.y * 2.7 + uTempo * 0.4);
  float bolha = smoothstep(0.86, 0.99, b) * (0.5 + 0.5 * sin(uTempo * 3.0 + p.x * 5.0));
  totalEmissiveRadiance *= 0.85 + bolha * 0.9 * uAnim;`
    : `float n = sin(p.x * 0.8 + uTempo * 0.6 + sin(p.y * 0.5 + uTempo * 0.3) * 2.0) * sin(p.y * 0.7 - uTempo * 0.45 + sin(p.x * 0.4) * 2.0);
  float m2 = n * 0.5 + 0.5;
  totalEmissiveRadiance *= mix(1.0, 0.65 + 0.75 * m2 * m2, uAnim); // casca mais escura e veios claros que correm
  diffuseColor.rgb *= mix(1.0, 0.8 + 0.3 * m2, uAnim);`}
}`);
  };
  m.customProgramCacheKey = () => (acido ? 'acido4' : 'lava4');
  m.needsUpdate = true;
  return m;
}

// ---------- a cachoeira: faixas de água descendo ----------
export function materialCachoeira() {
  const m = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = UNI_MOV.uTempo; sh.uniforms.uAnim = UNI_MOV.uAnim;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vUvC;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvC = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo; uniform float uAnim; varying vec2 vUvC;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float y = vUvC.y * 9.0 + uTempo * 2.6 * uAnim;
  float faixa = sin(y + sin(vUvC.x * 9.0) * 1.2) * 0.5 + 0.5;
  float fio = smoothstep(0.55, 0.95, sin(vUvC.x * 23.0 + sin(y * 0.4)) * 0.5 + 0.5);
  diffuseColor.rgb = mix(vec3(0.55, 0.82, 0.92), vec3(0.97, 1.0, 1.0), max(faixa * 0.7, fio));
  float borda = smoothstep(0.0, 0.12, vUvC.x) * smoothstep(1.0, 0.88, vUvC.x);
  diffuseColor.a *= (0.55 + 0.45 * faixa) * borda; }`);
  };
  m.customProgramCacheKey = () => 'cachoeira4';
  return m;
}
