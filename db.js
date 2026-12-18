'use strict';
/* =========================================================
   MeloMy — banco em tempo real (Firebase Firestore, grátis)
   melomy/{casa}                 config, metas, totais
   melomy/{casa}/tarefas         modelos de tarefa (editáveis)
   melomy/{casa}/feitos          cada tarefa feita = 1 registro
   melomy/{casa}/estoque         itens (quantidade muda por soma)
   melomy/{casa}/gastos          cada gasto = 1 registro
   melomy/{casa}/vales, bilhetes, checkins, exportacoes
   Ninguém sobrescreve o outro: tudo é registro novo, soma
   (increment) ou alteração de um campo só (update).
   Funciona offline: o Firestore guarda e envia depois.
   ========================================================= */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCeUscJ3TUmNe0HwXlPqrwf8Eakj2DVs7U',
  authDomain: 'evolui-9f462.firebaseapp.com',
  projectId: 'evolui-9f462',
  appId: '1:1084127663592:web:3a423bc2b80561d83fc05d',
};
const FB_VER = '10.14.1';
let fsdb = null, fbApp = null;
const FV = () => firebase.firestore.FieldValue;
const agora = () => FV().serverTimestamp();

function carregaScript(src) {
  return new Promise((ok, falha) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = falha; document.head.appendChild(s); });
}
let fbPronto = null;
function iniciaFirebase() {
  if (!fbPronto) fbPronto = (async () => {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    if (!window.firebase) { // (o teste automático já injeta um firebase falso)
      await carregaScript(base + 'firebase-app-compat.js');
      await carregaScript(base + 'firebase-firestore-compat.js');
    }
    fbApp = firebase.initializeApp(FIREBASE_CONFIG, 'melomy'); // app com nome próprio: não mistura com o Evolui
    fsdb = fbApp.firestore();
    try { await fsdb.enablePersistence({ synchronizeTabs: true }); } catch (e) { /* sem suporte ou outra aba */ }
  })();
  return fbPronto;
}
const refCasa = () => fsdb.collection('melomy').doc(S.casaId);
const col = n => refCasa().collection(n);

function estadoSync(e) { const s = $('#sync'); if (s) { s.className = 'sync ' + e; s.title = { ok: 'Sincronizado', sync: 'Sincronizando…', off: 'Desconectado', erro: 'Erro de sincronização' }[e] || e; } }
function falhaEscrita(e) {
  console.error(e);
  estadoSync('erro');
  toast(e && e.code === 'permission-denied' ? 'O banco recusou (regras do Firebase ainda não liberadas)' : 'Não salvou: ' + (e.message || e));
}

// ---------- ouvintes ----------
let ouvintes = [];
async function conectar() {
  ouvintes.forEach(u => u()); ouvintes = [];
  estadoSync('sync');
  try { await iniciaFirebase(); } catch (e) { estadoSync('off'); toast('Sem internet para abrir o banco'); return; }
  const marca = (k, docs) => { S[k] = docs; S.pronto[k] = true; render(); aoMudar(k); };
  const lista = snap => snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
  const limite = somaDias(hoje(), -75);
  const iniMesAnt = mesAnterior() + '-01';
  ouvintes.push(refCasa().onSnapshot({ includeMetadataChanges: true }, d => {
    estadoSync(d.metadata.hasPendingWrites ? 'sync' : (d.metadata.fromCache ? 'off' : 'ok'));
    if (!d.exists) { if (!d.metadata.fromCache) { S.pronto.casaFalhou = true; S.casa = null; render(); } return; }
    S.pronto.casaFalhou = false;
    S.casa = d.data({ serverTimestamps: 'estimate' });
    render(); aoMudar('casa');
  }, e => { falhaEscrita(e); S.pronto.casaFalhou = e.code !== 'permission-denied'; render(); }));
  ouvintes.push(col('tarefas').onSnapshot(s => marca('tarefas', lista(s).sort((a, b) => (a.ordem || 0) - (b.ordem || 0))), falhaEscrita));
  ouvintes.push(col('feitos').where('dia', '>=', limite).onSnapshot(s => marca('feitos', lista(s)), falhaEscrita));
  ouvintes.push(col('estoque').onSnapshot(s => marca('estoque', lista(s).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))), falhaEscrita));
  ouvintes.push(col('gastos').where('dia', '>=', iniMesAnt).onSnapshot(s => marca('gastos', lista(s)), falhaEscrita));
  ouvintes.push(col('vales').onSnapshot(s => marca('vales', lista(s)), falhaEscrita));
  ouvintes.push(col('bilhetes').orderBy('emMs', 'desc').limit(60).onSnapshot(s => marca('bilhetes', lista(s)), falhaEscrita));
  ouvintes.push(col('checkins').where('dia', '>=', limite).onSnapshot(s => marca('checkins', lista(s)), falhaEscrita));
  ouvintes.push(col('exportacoes').orderBy('emMs', 'desc').limit(20).onSnapshot(s => marca('exportacoes', lista(s)), falhaEscrita));
  window.addEventListener('online', () => estadoSync('sync'));
  window.addEventListener('offline', () => estadoSync('off'));
}

// ---------- escrita (não espera o servidor: funciona offline) ----------
function novo(nome, obj) {
  const ref = col(nome).doc();
  ref.set({ ...obj, quem: obj.quem || S.eu, em: agora(), emMs: Date.now() }).catch(falhaEscrita);
  return ref.id;
}
function muda(nome, id, campos) { col(nome).doc(id).update(campos).catch(falhaEscrita); }
function apaga(nome, id) { col(nome).doc(id).delete().catch(falhaEscrita); }
function mudaCasa(campos) { refCasa().update(campos).catch(falhaEscrita); }
const inc = n => FV().increment(n);

// ---------- criação da casa com os padrões ----------
const TAREFAS_PADRAO = [
  { id: 'banheiro', nome: 'Banheiro', ic: '🛁', unica: true, ops: [['limpei', 'Só limpei (rapidinho)', 5], ['lavei', 'Lavei o banheiro', 15]] },
  { id: 'louca', nome: 'Louça', ic: '🍽️', ops: [['pratos', 'Lavei os pratos', 5], ['panelas', 'Lavei as panelas', 8]] },
  { id: 'chao', nome: 'Chão', ic: '🧹', unica: true, ops: [['varri', 'Só varri', 6], ['pano', 'Varri e passei pano', 10]] },
  { id: 'roupa', nome: 'Roupa', ic: '👕', ops: [['lavei', 'Lavei', 8], ['estendi', 'Estendi', 5], ['recolhi', 'Recolhi', 5], ['dobrei', 'Dobrei', 6]] },
  { id: 'gato', nome: 'Gato', ic: '🐈‍⬛', ops: [['racao', 'Ração', 3], ['agua', 'Água', 2], ['areia', 'Caixa de areia', 6]] },
  { id: 'lixo', nome: 'Lixo', ic: '🗑️', ops: [['tirar', 'Tirei o lixo', 3], ['saco', 'Troquei o saco', 3]] },
  { id: 'cozinha', nome: 'Cozinha', ic: '🔥', ops: [['fogao', 'Limpei o fogão', 10], ['geladeira', 'Limpei a geladeira', 12], ['pia', 'Limpei a pia', 5]] },
  { id: 'cama', nome: 'Cama', ic: '🛏️', ops: [['arrumar', 'Arrumei a cama', 3], ['lencol', 'Troquei o lençol', 8]] },
  { id: 'moveis', nome: 'Móveis', ic: '🪑', ops: [['pano', 'Passei pano nos móveis', 5]] },
  { id: 'plantas', nome: 'Plantas', ic: '🌿', ops: [['regar', 'Reguei', 3]] },
  { id: 'janelas', nome: 'Janelas', ic: '🪟', ops: [['limpar', 'Limpei as janelas', 10]] },
  { id: 'armario', nome: 'Armário', ic: '🗄️', ops: [['organizar', 'Organizei o armário', 8]] },
];
// [nome, categoria, unidade, alvo/mês, mínimo, essencial]
const ESTOQUE_PADRAO = [
  ['Leite', 'alimentos', 'L', 5, 1, true], ['Arroz', 'alimentos', 'kg', 5, 1, false], ['Feijão', 'alimentos', 'kg', 2, 1, false],
  ['Café', 'alimentos', 'pct', 2, 1, true], ['Açúcar', 'alimentos', 'kg', 1, 0, false], ['Óleo', 'alimentos', 'un', 1, 0, false],
  ['Ovos', 'alimentos', 'dz', 2, 0, false], ['Macarrão', 'alimentos', 'pct', 3, 1, false], ['Sal', 'alimentos', 'kg', 1, 0, false],
  ['Detergente', 'limpeza', 'un', 3, 1, false], ['Sabão em pó', 'limpeza', 'cx', 1, 0, false], ['Amaciante', 'limpeza', 'un', 1, 0, false],
  ['Desinfetante', 'limpeza', 'un', 2, 0, false], ['Água sanitária', 'limpeza', 'un', 1, 0, false], ['Esponja', 'limpeza', 'un', 3, 1, false],
  ['Saco de lixo', 'limpeza', 'rolo', 2, 1, false],
  ['Papel higiênico', 'higiene', 'rolo', 16, 4, true], ['Sabonete', 'higiene', 'un', 4, 1, false], ['Pasta de dente', 'higiene', 'un', 2, 1, false],
  ['Shampoo', 'higiene', 'un', 1, 0, false], ['Desodorante', 'higiene', 'un', 2, 1, false],
  ['Ração do gato', 'gato', 'kg', 3, 1, true], ['Areia do gato', 'gato', 'pct', 2, 1, true], ['Sachê do gato', 'gato', 'un', 15, 3, false],
];
const RECOMPENSAS_PADRAO = ['Escolher o filme 🎬', 'Folga da louça 🍽️', 'Massagem 💆', 'Lanche favorito 🍔', 'Vale carinho ♥', 'Escolher o programa do fim de semana 🌙'];
const FRASES_PADRAO = ['Obrigado(a) por cuidar da nossa casa ♥', 'Você arrasou hoje!', 'Vi o que você fez, ficou lindo. Obrigado(a)!', 'Meu parceiro(a) de time 🖤', 'Te amo, viu? E obrigado(a) pela ajuda.'];

async function criarCasa(id) {
  await iniciaFirebase();
  const casa = fsdb.collection('melomy').doc(id);
  const b = fsdb.batch();
  b.set(casa, {
    nome: 'Nosso Castelo', criadaEm: agora(), criadaPor: S.eu, versao: 1,
    pessoas: { arthur: { nome: 'Arthur', apelido: 'ArtMello' }, andressa: { nome: 'Andressa', apelido: 'Chasmy' } },
    metas: { feira: 500, cota: { arthur: 250, andressa: 250 }, pontosMes: { arthur: 300, andressa: 300 } },
    tot: { arthur: { pts: 0, n: 0 }, andressa: { pts: 0, n: 0 } },
    recompensas: RECOMPENSAS_PADRAO, frases: FRASES_PADRAO, feiraManual: {}, dicasPeso: {},
    exportAut: { arthur: 'resumo', andressa: 'nada' },
  });
  TAREFAS_PADRAO.forEach((t, i) => b.set(casa.collection('tarefas').doc(t.id), {
    nome: t.nome, ic: t.ic, unica: !!t.unica, ordem: i, ops: t.ops.map(([oid, nome, pts]) => ({ id: oid, nome, pts })),
  }));
  ESTOQUE_PADRAO.forEach(([nome, cat, un, alvo, min, ess]) => b.set(casa.collection('estoque').doc(), {
    nome, cat, un, alvo, min, essencial: ess, atual: 0, preco: 0, em: agora(),
  }));
  b.commit().catch(falhaEscrita); // offline também vale: sobe quando voltar
}

// ---------- avisos (só coisas importantes) ----------
const avisados = new Set(ls.get('avisados', []));
function avisar(chave, titulo, corpo) {
  if (avisados.has(chave)) return;
  avisados.add(chave); ls.set('avisados', Array.from(avisados).slice(-300));
  if (ls.get('notif', true) && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    navigator.serviceWorker && navigator.serviceWorker.ready.then(r => r.showNotification(titulo, { body: corpo, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: chave }))
      .catch(() => { try { new Notification(titulo, { body: corpo }); } catch (e) { /* sem suporte */ } });
  } else if (document.visibilityState === 'visible') toast(`${esc(titulo)}: ${esc(corpo)}`);
}
let primeiraCarga = {};
let antes = {};
function aoMudar(k) {
  if (!S.eu || !S.casa) { if (k === 'estoque') S.estoque.forEach(i => antes[i.id] = i.atual || 0); return; }
  const salvaAntes = () => { if (k === 'estoque') { antes = {}; S.estoque.forEach(i => antes[i.id] = i.atual || 0); } };
  if (!primeiraCarga[k]) { primeiraCarga[k] = true; if (k === 'bilhetes') S.bilhetes.forEach(b => avisados.add('b:' + b.id)); salvaAntes(); return; }
  try { aoMudar2(k); } finally { salvaAntes(); }
}
function aoMudar2(k) {
  if (k === 'bilhetes') for (const b of S.bilhetes) if (b.para === S.eu && !b.lido) avisar('b:' + b.id, `Bilhete de ${nomeP(b.quem)} ♥`, b.texto);
  if (k === 'estoque') for (const it of S.estoque) {
    // só avisa quando um essencial ACABA (tinha e zerou), não quando a casa começa vazia
    if (it.essencial && (it.atual || 0) <= 0 && (antes[it.id] || 0) > 0) avisar('z:' + it.id + ':' + hoje(), 'Acabou um essencial', `${it.nome} zerou no estoque`);
  }
  if (k === 'casa' || k === 'feitos') {
    const f = proximaFeira();
    if (diasAte(f) === 1) avisar('feira:' + f, 'Feira amanhã 🛒', `${listaCompras().length} itens na lista`);
  }
  if (k === 'gastos') {
    const g = gastoFeiraMes(), meta = S.casa.metas.feira;
    if (g > meta * 0.9) avisar('estouro:' + mesAtual() + ':' + (g > meta ? 2 : 1), g > meta ? 'Feira passou da meta' : 'Feira perto da meta', `${reais(g)} de ${reais(meta)}`);
  }
}

// ---------- área pessoal cifrada (privado de verdade, com PIN) ----------
const cripto = {
  chave: null,
  async derivar(pin) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new TextEncoder().encode('melomy:' + S.casaId + ':' + S.eu), iterations: 150000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  },
  async carregar() {
    const j = ls.get('chave:' + S.casaId + ':' + S.eu, null);
    if (j && !this.chave) this.chave = await crypto.subtle.importKey('jwk', j, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
    return this.chave;
  },
  async definir(pin) {
    this.chave = await this.derivar(pin);
    ls.set('chave:' + S.casaId + ':' + S.eu, await crypto.subtle.exportKey('jwk', this.chave));
  },
  async fechar(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.chave, new TextEncoder().encode(JSON.stringify(obj))));
    const b64 = u => btoa(String.fromCharCode.apply(null, u));
    return b64(iv) + '.' + b64(ct);
  },
  async abrir(txt) {
    try {
      const [a, b] = txt.split('.');
      const u = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u(a) }, this.chave, u(b));
      return JSON.parse(new TextDecoder().decode(pt));
    } catch (e) { return null; }
  },
};
