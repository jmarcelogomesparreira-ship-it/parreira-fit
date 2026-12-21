// Avatar 3D do Parreira Fit — Universal Base Characters e Universal Animation Library (Quaternius, CC0)
// Um único WebGL desenha todos os avatares da tela; cada um vai para o seu <canvas> 2D.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// circunferências do modelo (cm) e quanto cada shape key muda cada medida (gerado por ferramentas/avatar3d-construir.py)
const MED = {"F":{"base":{"cintura":67.46,"quadril":106.13,"busto":86,"braco":27.59,"coxa":61.56,"pescoco":34.24},"keys":{"liso":{},"gordura":{"cintura":9.88,"quadril":15.9,"busto":8.03,"braco":6.54,"coxa":15.93,"pescoco":7.09},"barriga":{"cintura":12.32},"pneu":{"cintura":14.79},"cintura":{"cintura":19.3,"busto":0.8},"quadril":{"quadril":19.95,"coxa":9.55},"busto":{"busto":5.56},"braco":{"braco":14.86},"coxa":{"quadril":11.21,"coxa":15.45}},"niveis":{"cintura":1.1094,"quadril":0.9018,"busto":1.2606,"coxa":0.8241,"pescoco":1.5149,"braco_x":0.2718,"braco_z":1.4181,"altura":1.7666}},"M":{"base":{"cintura":82.75,"quadril":96.07,"busto":100.64,"braco":42.5,"coxa":61.29,"pescoco":40},"keys":{"liso":{"braco":-1.22},"gordura":{"cintura":10.17,"quadril":12.9,"busto":8.09,"braco":6.34,"coxa":11.97,"pescoco":6.28},"barriga":{"cintura":12.8,"quadril":2.06},"pneu":{"cintura":19.72},"cintura":{"cintura":22.04},"quadril":{"quadril":19.6,"coxa":10.72},"busto":{"busto":10.96},"braco":{"braco":13.72},"coxa":{"quadril":11.6,"coxa":15.28}},"niveis":{"cintura":1.092,"quadril":0.9191,"busto":1.2809,"coxa":0.8512,"pescoco":1.5505,"braco_x":0.3375,"braco_z":1.4555,"altura":1.8101}}};
const BASE = (document.currentScript?.src || import.meta.url).replace(/[^/]*$/, '');
const cl = (v,a,b) => Math.max(a, Math.min(b, v));

let renderer, loader, modelos = {}, anims = null, falhou = false;
const vistas = new Set();
function iniciar(){
  if(renderer || falhou) return !!renderer;
  try {
    renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, preserveDrawingBuffer:true});
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setPixelRatio(1);
    const draco = new DRACOLoader(); draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    return true;
  } catch(e){ falhou = true; return false; }
}
function carregar(url){ return new Promise((ok, err) => loader.load(url, ok, undefined, err)); }
function modelo(sexo){
  if(!modelos[sexo]) modelos[sexo] = carregar(BASE+`modelos/avatar-${sexo}.glb`);
  if(!anims) anims = carregar(BASE+'modelos/avatar-animacoes.glb').then(g=>g.animations);
  return Promise.all([modelos[sexo], anims]);
}

// medidas reais -> influências das shape keys
export function influencias(sexo, md){
  const T = MED[sexo==='M'?'M':'F'], K = T.keys;
  const g = cl(((md.imc||22) - (sexo==='M'?24:22)) / 10, -0.45, 1.3);
  const inf = {gordura:g};
  const atual = k => T.base[k] + g*(K.gordura[k]||0);
  const resolve = (key, alvo) => { if(alvo==null || !isFinite(alvo)) return 0; return cl((alvo - atual(key) - extra[key]) / K[key][key], -1, 1.6); };
  const extra = {cintura:0, quadril:0, busto:0, braco:0, coxa:0};
  // cintura: quando aumenta, vai pra barriga e pneuzinho (é onde mais engorda); quando diminui, afina por igual
  const falta = (md.c ?? atual('cintura')) - atual('cintura');
  if(falta > 0){ const u = (K.barriga.cintura||0) + 0.8*(K.pneu.cintura||0), x = cl(falta/u, 0, 1.7); inf.barriga = x; inf.pneu = 0.8*x; inf.cintura = 0; }
  else { inf.barriga = 0; inf.pneu = 0; inf.cintura = cl(falta/K.cintura.cintura, -1, 0); }
  inf.quadril = resolve('quadril', md.q); extra.coxa += inf.quadril*(K.quadril.coxa||0);
  inf.busto = resolve('busto', md.b);
  inf.braco = resolve('braco', md.braco ?? (T.base.braco*0 + (sexo==='M'?30:27) + (md.imc-22)*0.9 + (md.musc||0)*4));
  inf.coxa = resolve('coxa', md.coxa ?? ((sexo==='M'?54:56) + (md.imc-22)*1.4 + (md.musc||0)*3));
  if(md.musc){ inf.busto += md.musc*0.4; inf.braco += md.musc*0.5; }
  inf.liso = cl(md.liso ?? (sexo==='M' ? 0.6 : 0.75), 0, 1);
  return inf;
}

let logoTex = null;
function texturaLogo(){
  if(logoTex) return logoTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.clearRect(0,0,512,128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 80px Poppins, Arial, sans-serif'; if(g.letterSpacing!==undefined) g.letterSpacing = '3px';
  g.fillText('PARREIRA FIT', 256, 68, 500);
  logoTex = new THREE.CanvasTexture(c); logoTex.colorSpace = THREE.SRGBColorSpace; logoTex.anisotropy = 4; logoTex.flipY = false;
  return logoTex;
}
const PELE = {'#f9d7bd':[1.22,1.12,1.08], '#eebc94':[1.05,1.0,0.98], '#c98d62':[0.86,0.76,0.7], '#8d5a3b':[0.6,0.46,0.4]};
const CABELO_F = {rabo:'Hair_Long', solto:'Hair_Long', coque:'Hair_Buns', curto:'Hair_SimpleParted', raspado:'Hair_BuzzedFemale', Long:'Hair_Long', Buns:'Hair_Buns'};
const CABELO_M = {curto:'Hair_SimpleParted', topete:'Hair_SimpleParted', raspado:'Hair_Buzzed', longo:'Hair_Long'};

function aplicarLook(obj, cfg){
  const sexo = cfg.sexo, L = cfg.look || {};
  const tint = PELE[L.pele] || PELE['#eebc94'];
  const hair = (sexo==='M' ? CABELO_M : CABELO_F)[L.estilo] || (sexo==='M' ? 'Hair_SimpleParted' : 'Hair_Long');
  const corCab = new THREE.Color(L.cabelo || '#2b1d14').multiplyScalar(2.2);
  const corTop = new THREE.Color(cfg.corRoupa || L.roupa || '#ff4f7b');
  obj.traverse(m => {
    if(!m.isMesh) return;
    const n = m.name.replace(/_\d+$/, '').replace(/\.\d+$/, '');
    if(!m.userData.mat0){ m.userData.mat0 = true; m.material = m.material.clone(); m.frustumCulled = false; }
    if(n.startsWith('Corpo')){ m.material.color.setRGB(...tint); if(m.material.normalMap) m.material.normalScale.set(0.6,0.6); }
    else if(n.startsWith('Hair_Beard')) m.visible = !!L.barba, m.material.color.copy(corCab);
    else if(n.startsWith('Hair_')){ m.visible = n===hair; m.material.color.copy(corCab); }
    else if(n.startsWith('Eyebrows')) m.material.color.copy(corCab);
    else if(n==='Top' || n==='Regata') m.material.color.copy(corTop);
    else if(n==='Legging') m.material.color.set('#3b2d5c');
    else if(n==='Short') m.material.color.set('#24292f');
    else if(n==='Tenis') m.material.color.set('#ffffff');
    else if(n==='Sola') m.material.color.set('#3a3a46');
    else if(n==='Faixa') m.material.color.copy(sexo==='M' ? corTop : new THREE.Color('#ffffff'));
    else if(n==='Cos') m.material.color.copy(corTop).lerp(new THREE.Color('#ffffff'), sexo==='M'?0:0.15);
    else if(n==='Logo'){ m.material.map = texturaLogo(); m.material.transparent = true; m.material.alphaTest = 0.35; m.material.color.set('#ffffff'); m.material.needsUpdate = true; m.renderOrder = 2; }
    if(m.morphTargetDictionary && cfg.inf){ for(const [k,v] of Object.entries(cfg.inf)){ const i = m.morphTargetDictionary[k]; if(i!=null) m.morphTargetInfluences[i] = v; } }
  });
}

function fita(obj, cfg){
  const T = MED[cfg.sexo==='M'?'M':'F'], nv = T.niveis, campo = cfg.fita;
  const alvo = {pescoco:cfg.md.pescoco, busto:cfg.md.b, cintura:cfg.md.c, quadril:cfg.md.q, braco:cfg.md.braco, coxa:cfg.md.coxa}[campo]
            || ({pescoco:T.base.pescoco, busto:T.base.busto, cintura:T.base.cintura, quadril:T.base.quadril, braco:T.base.braco, coxa:T.base.coxa}[campo]);
  if(!alvo) return;
  const r = alvo/100/(2*Math.PI)*1.14;
  const anel = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016/r, 10, 56), new THREE.MeshBasicMaterial({color:0xfacc15}));
  anel.userData.fita = true;
  let pos, osso, giro;
  if(campo==='braco'){ pos = new THREE.Vector3(-nv.braco_x, nv.braco_z, 0.05); osso = 'upperarm_r'; giro = new THREE.Euler(0, Math.PI/2, 0); }
  else if(campo==='coxa'){ pos = new THREE.Vector3(-0.11, nv.coxa, 0.03); osso = 'thigh_r'; giro = new THREE.Euler(Math.PI/2, 0, 0); }
  else { pos = new THREE.Vector3(0, nv[campo], campo==='pescoco'?-0.02:0.0); osso = {pescoco:'neck_01', busto:'spine_03', cintura:'spine_01', quadril:'pelvis'}[campo]; giro = new THREE.Euler(Math.PI/2, 0, 0); }
  const sx = campo==='braco'||campo==='coxa'||campo==='pescoco' ? 1 : 1.12, sz = campo==='braco'||campo==='coxa'||campo==='pescoco' ? 1 : 0.92;
  anel.scale.set(r*sx, r*sz, r); if(campo==='braco'){ anel.scale.set(r, r, r); }
  anel.rotation.copy(giro); anel.position.copy(pos);
  obj.updateMatrixWorld(true);
  const b = obj.getObjectByName(osso);
  if(b){ b.updateMatrixWorld(true); anel.updateMatrix(); const inv = b.matrixWorld.clone().invert(); anel.applyMatrix4(inv); b.add(anel); }
  else obj.add(anel);
}

class Vista {
  constructor(el){
    this.el = el; this.cfg = JSON.parse(el.dataset.cfg); this.ang = 0; this.vang = 0; this.t0 = performance.now();
    this.cv = document.createElement('canvas'); this.cv.className = 'av3dcv'; this.ctx = this.cv.getContext('2d');
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8e7fa6, 2.1));
    const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(1.2, 2.6, 3.5); this.scene.add(d);
    const d2 = new THREE.DirectionalLight(0xffd6e6, 0.8); d2.position.set(-2, 1.5, -2); this.scene.add(d2);
    const rosto = new THREE.SpotLight(0xfff4ea, 6, 4, 0.35, 0.6); rosto.position.set(0, 2.1, 1.8); rosto.target.position.set(0, 1.55, 0); this.scene.add(rosto, rosto.target);
    if(!this.cfg.fita) this.cenario();
    this.cam = new THREE.PerspectiveCamera(24, 0.6, 0.1, 50);
    const pr = this.cfg.fita ? null : new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({color:0x2a1840, transparent:true, opacity:0.12}));
    if(pr){ pr.rotation.x = -Math.PI/2; pr.position.y = 0.022; this.scene.add(pr); }
    this.pronto = this.montar();
    const arrasta = e => { if(!this.drag) return; this.vang = (e.clientX - this.drag)*0.012; this.ang += this.vang; this.drag = e.clientX; };
    this.cv.addEventListener('pointerdown', e => { this.drag = e.clientX; this.cv.setPointerCapture(e.pointerId); this.mov = 0; });
    this.cv.addEventListener('pointermove', e => { if(this.drag!=null){ this.mov += Math.abs(e.clientX-this.drag); arrasta(e); } });
    this.cv.addEventListener('pointerup', () => { if(this.mov < 6) this.festa(); this.drag = null; });
  }
  cenario(){
    const cor = new THREE.Color(this.cfg.corRoupa || '#ff4f7b');
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.04, 64), new THREE.MeshStandardMaterial({color:0x2b2b36, roughness:0.95}));
    base.position.y = 0.0; this.scene.add(base);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.012, 8, 80), new THREE.MeshStandardMaterial({color:cor, emissive:cor, emissiveIntensity:0.35}));
    aro.rotation.x = Math.PI/2; aro.position.y = 0.02; this.scene.add(aro);
    const ferro = new THREE.MeshStandardMaterial({color:0x9aa0aa, metalness:0.8, roughness:0.35}), anilha = new THREE.MeshStandardMaterial({color:0x1d1d24, roughness:0.6});
    const halter = (x, z, ang) => { const g = new THREE.Group();
      const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12), ferro); barra.rotation.z = Math.PI/2; g.add(barra);
      for(const s of [-1,1]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 20), anilha); p.rotation.z = Math.PI/2; p.position.x = s*0.1; g.add(p); }
      g.position.set(x, 0.075, z); g.rotation.y = ang; this.scene.add(g); };
    halter(0.42, 0.22, 0.5); halter(-0.45, 0.12, -0.3);
  }
  async montar(){
    const [g, clips] = await modelo(this.cfg.sexo);
    this.obj = SkeletonUtils.clone(g.scene);
    const esc = cl((this.cfg.altura||165)/(this.cfg.sexo==='M'?178:166), 0.9, 1.1);
    this.obj.scale.setScalar(esc); if(!this.cfg.fita) this.obj.position.y = 0.02;
    this.cfg.inf = influencias(this.cfg.sexo, this.cfg.md);
    aplicarLook(this.obj, this.cfg);
    if(this.cfg.fita) fita(this.obj, this.cfg);
    this.scene.add(this.obj);
    this.mixer = new THREE.AnimationMixer(this.obj); this.clips = clips;
    this.tocar(this.cfg.anim || 'Idle_Loop');
    this.mixer.update(Math.random()*2);
    const alt = MED[this.cfg.sexo==='M'?'M':'F'].niveis.altura*esc;
    if(this.cfg.fita){ const nv = MED[this.cfg.sexo==='M'?'M':'F'].niveis; const y = this.cfg.fita==='braco'?nv.braco_z:nv[this.cfg.fita]; const xo = this.cfg.fita==='braco' ? -0.22 : this.cfg.fita==='coxa' ? -0.08 : 0; this.cam.position.set(xo, y*esc+0.12, 1.9); this.cam.lookAt(xo, y*esc-0.06, 0); this.cam.fov = 30; }
    else { this.cam.position.set(0, alt*0.56, 4.9); this.cam.lookAt(0, alt*0.47, 0); }
    this.cam.updateProjectionMatrix();
    this.el.classList.add('ok'); this.el.appendChild(this.cv);
  }
  tocar(nome, umaVez){
    const c = this.clips.find(a=>a.name===nome); if(!c) return;
    const nova = this.mixer.clipAction(c);
    if(umaVez){ nova.setLoop(THREE.LoopOnce, 1); nova.clampWhenFinished = true; }
    nova.reset().fadeIn(0.3).play(); if(this.atual && this.atual!==nova) this.atual.fadeOut(0.3); this.atual = nova;
  }
  festa(){ if(this.cfg.fita) return; this.tocar('Dance_Loop'); clearTimeout(this.tf); this.tf = setTimeout(()=>this.tocar(this.cfg.anim||'Idle_Loop'), 3800); }
  desenhar(dt){
    if(!this.obj) return;
    const w = Math.round(this.el.clientWidth), h = Math.round(this.el.clientHeight);
    if(!w || !h) return;
    const dpr = (navigator.deviceMemory||4) <= 3 ? 1 : Math.min(2, window.devicePixelRatio||1);
    if(this.cv.width !== w*dpr || this.cv.height !== h*dpr){ this.cv.width = w*dpr; this.cv.height = h*dpr; }
    this.mixer.update(dt);
    if(this.drag==null){ this.vang *= 0.92; this.ang += this.vang; if(Math.abs(this.vang)<0.001) this.ang += (Math.sin((performance.now()-this.t0)/2600)*0.35 - this.ang)*0.02*(this.cfg.fita?0:1); }
    this.obj.rotation.y = this.ang;
    this.cam.aspect = w/h; this.cam.updateProjectionMatrix();
    renderer.setSize(w*dpr, h*dpr, false);
    renderer.render(this.scene, this.cam);
    this.ctx.clearRect(0,0,this.cv.width,this.cv.height); this.ctx.drawImage(renderer.domElement, 0, 0);
  }
  liberar(){ this.scene.traverse(o=>{ if(o.userData.fita){ o.geometry.dispose(); } }); }
}

let ultimo = performance.now(), rodando = false;
function loop(){
  const agora = performance.now(), dt = Math.min(0.05, (agora-ultimo)/1000); ultimo = agora;
  for(const v of [...vistas]){
    if(!v.el.isConnected){ v.liberar(); vistas.delete(v); continue; }
    const r = v.el.getBoundingClientRect();
    if(r.bottom < -50 || r.top > innerHeight+50) continue;
    v.desenhar(dt);
  }
  if(vistas.size && !document.hidden) requestAnimationFrame(loop); else rodando = false;
}
export function montar(raiz=document){
  if(!iniciar()) return false;
  raiz.querySelectorAll('.av3d:not(.mont)').forEach(el => { el.classList.add('mont'); const v = new Vista(el); vistas.add(v); v.pronto.catch(()=>{ el.classList.add('erro'); vistas.delete(v); }); });
  if(vistas.size && !rodando){ rodando = true; ultimo = performance.now(); requestAnimationFrame(loop); }
  return true;
}
document.addEventListener('visibilitychange', () => { if(!document.hidden && vistas.size && !rodando){ rodando = true; ultimo = performance.now(); requestAnimationFrame(loop); } });

// foto estática (card do Instagram, rosto do ranking, fotos de exemplo)
export async function foto(cfg, w=600, h=1000, rosto=false){
  if(!iniciar()) return null;
  const el = document.createElement('div'); el.dataset.cfg = JSON.stringify(cfg);
  const v = new Vista(el); await v.pronto;
  v.mixer.update(1.2);
  if(rosto){ const nv = MED[cfg.sexo==='M'?'M':'F'].niveis, esc = v.obj.scale.x, y = (nv.altura-0.13)*esc; v.cam.position.set(0, y+0.02, 1.25); v.cam.lookAt(0, y, 0); v.cam.fov = 22; }
  v.ang = cfg.ang ?? (rosto ? 0.15 : 0.25); v.obj.rotation.y = v.ang;
  v.cam.aspect = w/h; v.cam.updateProjectionMatrix();
  renderer.setSize(w, h, false); renderer.render(v.scene, v.cam);
  return renderer.domElement.toDataURL('image/png');
}
export const disponivel = () => iniciar();
export function atualizar(el, cfg){
  const v = [...vistas].find(x=>x.el===el); if(!v || !v.obj) return false;
  if(cfg.sexo !== v.cfg.sexo) return false;
  const animAntes = v.cfg.anim || 'Idle_Loop';
  v.cfg = {...v.cfg, ...cfg}; el.dataset.cfg = JSON.stringify(v.cfg);
  if((v.cfg.anim || 'Idle_Loop') !== animAntes) v.tocar(v.cfg.anim || 'Idle_Loop');
  v.cfg.inf = influencias(v.cfg.sexo, v.cfg.md);
  const esc = cl((v.cfg.altura||165)/(v.cfg.sexo==='M'?178:166), 0.9, 1.1); v.obj.scale.setScalar(esc);
  aplicarLook(v.obj, v.cfg);
  return true;
}
