'use strict';
/* ===== Aba EU ("Seu pessoal"): check-in diário, privacidade em 3 níveis,
   área da Andressa (ciclo, cólica, TPM, rinite, ansiedade) e o assistente do casal.
   Privado = só a pessoa vê. Com PIN, fica cifrado no banco (nem abrindo o banco dá para ler).
   Dica sem detalhe = o parceiro recebe só um aviso genérico.  Compartilhado = o parceiro vê. ===== */

const NIVEIS = { privado: '🔒 Privado (só eu)', dica: '💡 Dica sem detalhe', compart: '🤝 Compartilhado' };
const HUMORES = [[5, '😄', 'Ótimo'], [4, '🙂', 'Bem'], [3, '😐', 'Ok'], [2, '😕', 'Mal'], [1, '😣', 'Muito mal']];
const SENTE = [['feliz', 'Feliz'], ['animado', 'Animado(a)'], ['cansado', 'Cansado(a)'], ['ansioso', 'Ansioso(a)'], ['irritado', 'Irritado(a)'], ['chateado', 'Chateado(a)'], ['carente', 'Carente']];
const PRECISA = [['carinho', 'Carinho'], ['espaco', 'Espaço'], ['ajuda', 'Ajuda em casa'], ['conversa', 'Conversar'], ['nada', 'Nada, tô bem']];
const DORES = [['nenhuma', 'Nenhuma'], ['cabeca', 'Cabeça'], ['costas', 'Costas'], ['barriga', 'Barriga'], ['outra', 'Outra']];
const CICLO = [['menstruada', 'Menstruada'], ['colica', 'Cólica'], ['tpm', 'TPM'], ['rinite', 'Rinite atacada']];

const abertos = {}; // checkin id -> dados decifrados (só os meus)
const docCheckin = (p, d) => S.checkins.find(c => c.pessoa === p && c.dia === d);

async function dadosDe(c) {
  if (!c) return null;
  if (c.pessoa === S.eu) {
    if (c.dados) return c.dados;
    if (c.dadosPriv) return c.dadosPriv;
    if (c.cifrado) {
      if (abertos[c.id + c.emMs]) return abertos[c.id + c.emMs];
      if (!(await cripto.carregar())) return null;
      const d = await cripto.abrir(c.cifrado);
      if (d) abertos[c.id + c.emMs] = d;
      return d;
    }
    return null;
  }
  return c.nivel === 'compart' ? c.dados || null : null; // do parceiro só o compartilhado
}
// versão síncrona para desenhar (usa o que já foi decifrado)
function dadosJa(c) {
  if (!c) return null;
  if (c.dados) return (c.pessoa === S.eu || c.nivel === 'compart') ? c.dados : null;
  if (c.pessoa !== S.eu) return null;
  if (c.dadosPriv) return c.dadosPriv;
  const k = c.id + c.emMs;
  if (c.cifrado && !abertos[k] && !abertos['_t' + k]) { abertos['_t' + k] = 1; dadosDe(c).then(d => d && render()); }
  return abertos[k] || null;
}

function sinaisDe(d) {
  const s = new Set();
  if (!d) return [];
  const neg = ['cansado', 'ansioso', 'irritado', 'chateado'].some(x => (d.sente || []).includes(x));
  const ciclo = d.ciclo || {};
  if ((d.humor && d.humor <= 2) || neg || ciclo.colica || ciclo.tpm || ciclo.menstruada || ciclo.rinite || (d.ansiedade || 0) >= 2 || (d.dor || []).some(x => x !== 'nenhuma')) s.add('gentileza');
  if (d.semConversa || (d.precisa || []).includes('espaco')) s.add('espaco');
  if ((d.precisa || []).includes('carinho') || (d.sente || []).includes('carente')) s.add('carinho');
  if (!s.has('gentileza') && ((d.humor || 0) >= 4 || (d.sente || []).includes('feliz') || (d.sente || []).includes('animado'))) s.add('feliz');
  return Array.from(s);
}
const negativo = d => d && ((d.humor && d.humor <= 2) || ['chateado', 'ansioso'].some(x => (d.sente || []).includes(x)) || (d.ansiedade || 0) >= 3);

function termometro(d) {
  if (!d) return { pct: 0, nota: 0 };
  const campos = [d.humor, d.diaFoi, d.acordou != null, d.comeu != null, (d.sente || []).length, (d.precisa || []).length, (d.dor || []).length, d.ansiedade != null];
  const pct = Math.round(campos.filter(Boolean).length / campos.length * 100);
  let nota = ((d.humor || 3) - 1) / 4 * 60 + (d.acordou ? 10 : 0) + (d.comeu ? 10 : 0) + (d.diaFoi === 'bom' ? 15 : d.diaFoi === 'normal' ? 8 : 0)
    + ((d.dor || []).every(x => x === 'nenhuma') ? 5 : 0);
  return { pct, nota: Math.max(3, Math.min(100, Math.round(nota))) };
}

// ---------- tela ----------
TELAS.eu = () => {
  const c = docCheckin(S.eu, hoje());
  const d = dadosJa(c);
  const t = termometro(d);
  const temPin = !!ls.get('chave:' + S.casaId + ':' + S.eu, null);
  let h = lembreteCheckin(true);
  h += `<div class="card destaque"><div class="entre"><h2>Seu dia</h2><small class="fraco">${c ? NIVEIS[c.nivel] : ''}</small></div>
    ${c && !d ? '<p class="fraco">Check-in de hoje está cifrado. Coloque seu PIN em Privacidade para ver.</p>' : ''}
    ${d ? `<div class="entre" style="margin:6px 0"><span>Termômetro do dia</span><b>${t.nota}%</b></div><div class="termo"><i style="left:calc(${t.nota}% - 2px)"></i></div>
      <small class="fraco">Check-in ${t.pct}% preenchido · ${resumoCheckin(d)}</small>` : '<p class="fraco" style="margin:4px 0 10px">Um check-in rapidinho, só tocando. Nunca é obrigatório.</p>'}
    <div style="margin-top:12px"><button class="btn larga" data-acao="checkin">${d ? 'Atualizar check-in' : 'Fazer check-in de hoje'}</button></div></div>`;
  h += semanaPessoal();
  if (!ele(S.eu)) h += cicloCard();
  h += dicasCard(true);
  h += `<div class="card"><h3>🔐 Privacidade</h3>
    <p class="fraco" style="font-size:.85rem;margin:0 0 8px">Cada check-in tem o nível que você escolher. Você muda quando quiser. ${temPin ? '<b style="color:var(--ok)">PIN ativo:</b> o privado fica cifrado no banco.' : 'Com um PIN, o que é privado fica <b>cifrado</b>: nem abrindo o banco dá para ler.'}</p>
    <div class="campo"><label>Nível padrão dos meus check-ins</label><div class="seg" id="nivPad">${Object.entries(NIVEIS).map(([k, v]) => `<button data-acao="nivelPadrao" data-v="${k}" class="${ls.get('nivel', 'privado') === k ? 'sel' : ''}">${v}</button>`).join('')}</div></div>
    <div class="linha" style="margin-top:8px"><button class="btn sec mini" data-acao="definirPin">${temPin ? 'Trocar PIN' : 'Criar PIN'}</button>
      <button class="btn sec mini" data-acao="toggleLembrete">${ls.get('lembrete', true) ? '🔔 Lembrete gentil: ligado' : '🔕 Lembrete: desligado'}</button></div></div>`;
  h += `<div class="card"><h3>🧾 Check-up do app</h3><p class="fraco" style="font-size:.85rem;margin:0 0 8px">Gera um resumo em arquivo para o Arthur entregar ao Claude melhorar o app. Seus dados pessoais só entram no nível que você autorizar.</p>
    <button class="btn sec mini" data-ir="exportar">Abrir check-up</button></div>`;
  return h;
};

function resumoCheckin(d) {
  const p = [];
  const hm = HUMORES.find(x => x[0] === d.humor); if (hm) p.push(hm[1] + ' ' + hm[2]);
  (d.sente || []).forEach(s => p.push((SENTE.find(x => x[0] === s) || [, s])[1]));
  const ci = d.ciclo || {}; CICLO.forEach(([k, n]) => ci[k] && p.push(n));
  if (d.semConversa) p.push('sem papo hoje');
  return esc(p.join(' · ') || 'registrado');
}

function semanaPessoal() {
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(hoje(), i - 6));
  const ds = dias.map(d => dadosJa(docCheckin(S.eu, d)));
  const feitos = ds.filter(Boolean);
  if (feitos.length < 2) return '';
  const media = Math.round(feitos.reduce((s, d) => s + termometro(d).nota, 0) / feitos.length);
  const conta = k => feitos.filter(d => (d.sente || []).includes(k)).length;
  const obs = [];
  if (feitos.filter(d => d.acordou === false).length >= 3) obs.push('acordou mal em vários dias: vale olhar o sono');
  if (feitos.filter(d => d.comeu === false).length >= 3) obs.push('se alimentou mal em alguns dias');
  if (conta('cansado') >= 3) obs.push('cansaço apareceu bastante');
  if (conta('ansioso') >= 3) obs.push('ansiedade apareceu bastante');
  if (conta('feliz') + conta('animado') >= 3) obs.push('muitos dias felizes 🖤');
  const fortes = feitos.filter(negativo).length;
  return `<div class="card"><h3>Sua semana</h3>
    <div class="graf" style="height:70px">${ds.map((d, i) => `<div class="col"><div class="par"><i class="${pessoa(S.eu).cor}" style="width:60%;height:${d ? termometro(d).nota : 0}%"></i></div><small>${DIAS_SEM[deIso(dias[i]).getDay()]}</small></div>`).join('')}</div>
    <p style="margin:8px 0 0;font-size:.9rem">Média: <b>${media}%</b> em ${feitos.length} check-ins.${obs.length ? ' ' + esc(obs.join('; ')) + '.' : ''}</p>
    ${fortes >= 5 ? `<div class="dica">Os últimos dias foram pesados. Você não precisa segurar tudo sozinho(a): conversar com alguém de confiança ou um profissional pode ajudar. Se precisar falar agora, o CVV atende de graça no 188, 24h.</div>` : ''}</div>`;
}

function cicloCard() {
  const meus = S.checkins.filter(c => c.pessoa === S.eu).map(c => [c.dia, dadosJa(c)]).filter(x => x[1]).sort((a, b) => a[0].localeCompare(b[0]));
  const mens = new Set(meus.filter(([, d]) => d.ciclo && d.ciclo.menstruada).map(x => x[0]));
  const inicios = Array.from(mens).sort().filter(d => !mens.has(somaDias(d, -1)));
  const manual = ls.get('cicloInicio', null);
  if (manual && !inicios.includes(manual)) { inicios.push(manual); inicios.sort(); }
  let media = ls.get('cicloDur', 28);
  if (inicios.length >= 2) { const gaps = inicios.slice(1).map((d, i) => Math.round((deIso(d) - deIso(inicios[i])) / 864e5)).filter(g => g > 18 && g < 45); if (gaps.length) media = Math.round(gaps.reduce((a, b) => a + b) / gaps.length); }
  const ult = inicios[inicios.length - 1];
  const prox = ult ? somaDias(ult, media) : null;
  const diaCiclo = ult ? Math.round((deIso(hoje()) - deIso(ult)) / 864e5) + 1 : null;
  return `<div class="card"><div class="entre"><h3>🌙 Meu ciclo</h3><small class="fraco">${NIVEIS[ls.get('nivel', 'privado')].split(' ')[0]} segue o nível do check-in</small></div>
    ${ult ? `<p style="margin:4px 0">Dia <b>${diaCiclo}</b> do ciclo · última menstruação começou ${br(ult)}<br>Próxima prevista: <b>${br(prox)}</b> (${diasAte(prox) >= 0 ? 'em ' + diasAte(prox) + ' dias' : 'atrasada ' + (-diasAte(prox)) + ' dias'}) · ciclo médio ${media} dias</p>
      ${diasAte(prox) <= 5 && diasAte(prox) >= 0 ? '<small class="cor-ouro">TPM pode aparecer nestes dias: se cuida ♥</small>' : ''}`
    : '<p class="fraco" style="margin:4px 0">Marque "Menstruada" no check-in (ou o dia que começou) e o app calcula a próxima.</p>'}
    <div class="linha" style="margin-top:8px"><button class="btn sec mini" data-acao="cicloInicio">Começou em…</button><button class="btn sec mini" data-acao="cicloDur">Duração do ciclo</button></div>
    <small class="fraco" style="display:block;margin-top:6px">Só uma estimativa para organização pessoal, não serve como método contraceptivo nem diagnóstico.</small></div>`;
}
ACOES.cicloInicio = () => abrirModal(`<h2>Começou em</h2><input type="date" id="ciIni" value="${hoje()}"><div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="cicloIniSalvar">Salvar</button></div>`);
ACOES.cicloIniSalvar = () => { ls.set('cicloInicio', $('#ciIni').value); fecharModal(); render(); };
ACOES.cicloDur = () => abrirModal(`<h2>Duração média do ciclo</h2><input id="ciDur" inputmode="numeric" value="${ls.get('cicloDur', 28)}"><div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="cicloDurSalvar">Salvar</button></div>`);
ACOES.cicloDurSalvar = () => { const n = Number($('#ciDur').value); if (n >= 20 && n <= 45) ls.set('cicloDur', n); fecharModal(); render(); };

function lembreteCheckin(naAbaEu) {
  if (!ls.get('lembrete', true) || ls.get('lembreteOff', '') === hoje()) return '';
  if (docCheckin(S.eu, hoje()) || new Date().getHours() < 10) return '';
  return `<div class="dica">🌙 Não esqueça do seu check-upzinho diário, mas só se quiser.
    <div style="margin-top:6px">${naAbaEu ? '' : '<button class="btn mini" data-acao="checkin">Fazer agora</button> '}<button class="btn sec mini" data-acao="lembreteHoje">Hoje não</button></div></div>`;
}
ACOES.lembreteHoje = () => { ls.set('lembreteOff', hoje()); render(); };
ACOES.toggleLembrete = () => { ls.set('lembrete', !ls.get('lembrete', true)); render(); };
ACOES.nivelPadrao = el => { ls.set('nivel', el.dataset.v); segToggle(el, false); };

ACOES.definirPin = () => abrirModal(`<h2>PIN do seu pessoal</h2>
  <p class="fraco">Com o PIN, o que você marcar como <b>privado</b> é cifrado no seu celular antes de ir para o banco. O PIN fica lembrado só neste aparelho.
  Se trocar de celular, digite o mesmo PIN para voltar a ver. <b>Esqueceu o PIN = os privados antigos não abrem mais.</b></p>
  <input id="pin" type="password" inputmode="numeric" placeholder="4 a 8 números" autofocus>
  <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarPin">Salvar</button></div>`);
ACOES.salvarPin = async () => {
  const p = $('#pin').value.trim();
  if (!/^\d{4,8}$/.test(p)) { toast('Use de 4 a 8 números'); return; }
  await cripto.definir(p);
  Object.keys(abertos).forEach(k => delete abertos[k]);
  fecharModal(); toast('🔐 PIN salvo'); render();
};

// ---------- formulário do check-in ----------
ACOES.checkin = async () => {
  const c = docCheckin(S.eu, hoje());
  const d = (await dadosDe(c)) || {};
  const nivel = c ? c.nivel : ls.get('nivel', 'privado');
  const seg = (id, ops, sel, multi) => `<div class="seg" id="${id}">${ops.map(([v, n]) => `<button data-acao="${multi ? 'segM' : 'seg'}" data-v="${v}" class="${(multi ? (sel || []).includes(v) : sel === v) ? 'sel' : ''}">${n}</button>`).join('')}</div>`;
  const ci = d.ciclo || {};
  abrirModal(`<h2>Check-in de hoje</h2>
    <div class="campo"><label>Como você está?</label>${seg('ckHumor', HUMORES.map(([v, e, n]) => [String(v), e + ' ' + n]), d.humor ? String(d.humor) : null)}</div>
    <div class="campo"><label>Como foi seu dia?</label>${seg('ckDia', [['bom', 'Bom'], ['normal', 'Normal'], ['dificil', 'Difícil']], d.diaFoi)}</div>
    <div class="duo"><div class="campo"><label>Acordou bem?</label>${seg('ckAc', [['1', 'Sim'], ['0', 'Não']], d.acordou == null ? null : d.acordou ? '1' : '0')}</div>
    <div class="campo"><label>Se alimentou bem?</label>${seg('ckCo', [['1', 'Sim'], ['0', 'Não']], d.comeu == null ? null : d.comeu ? '1' : '0')}</div></div>
    <div class="campo"><label>Está se sentindo…</label>${seg('ckSente', SENTE, d.sente, true)}</div>
    <div class="campo"><label>Precisa de algo?</label>${seg('ckPrecisa', PRECISA, d.precisa, true)}</div>
    <div class="campo"><label>Alguma dor?</label>${seg('ckDor', DORES, d.dor, true)}</div>
    ${!ele(S.eu) ? `<div class="campo"><label>Meu corpo hoje</label>${seg('ckCiclo', CICLO, CICLO.filter(([k]) => ci[k]).map(x => x[0]), true)}</div>` : ''}
    <div class="campo"><label>Ansiedade</label>${seg('ckAns', [['0', 'Nenhuma'], ['1', 'Leve'], ['2', 'Média'], ['3', 'Forte']], d.ansiedade != null ? String(d.ansiedade) : null)}</div>
    <label class="linha" style="font-size:.9rem;margin:6px 0"><input type="checkbox" id="ckSemConversa" style="width:auto" ${d.semConversa ? 'checked' : ''}> Hoje não estou a fim de conversar</label>
    <div class="campo"><label>Anotação (opcional)</label><input id="ckNota" value="${esc(d.nota || '')}"></div>
    <div class="campo"><label>Quem pode ver este check-in?</label><div class="seg ouro" id="ckNivel">${Object.entries(NIVEIS).map(([k, v]) => `<button data-acao="seg" data-v="${k}" class="${nivel === k ? 'sel' : ''}">${v}</button>`).join('')}</div>
      <small class="fraco">Privado: só você. Dica: ${esc(nomeP(outro()))} recebe só um aviso genérico, sem o motivo. Compartilhado: ${pron(outro(), 'ele', 'ela')} vê o que você marcou.</small></div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarCheckin">Salvar</button></div>`);
};
ACOES.salvarCheckin = async () => {
  const v = segValor;
  const d = {
    humor: v('#ckHumor') ? Number(v('#ckHumor')) : null, diaFoi: v('#ckDia'),
    acordou: v('#ckAc') == null ? null : v('#ckAc') === '1', comeu: v('#ckCo') == null ? null : v('#ckCo') === '1',
    sente: segValores('#ckSente'), precisa: segValores('#ckPrecisa'), dor: segValores('#ckDor'),
    ansiedade: v('#ckAns') == null ? null : Number(v('#ckAns')), semConversa: $('#ckSemConversa').checked, nota: $('#ckNota').value.trim(),
  };
  if (document.querySelector('#ckCiclo')) { d.ciclo = {}; segValores('#ckCiclo').forEach(k => d.ciclo[k] = true); }
  const nivel = v('#ckNivel') || 'privado';
  const doc = { pessoa: S.eu, dia: hoje(), nivel, sinais: nivel === 'privado' ? [] : sinaisDe(d), emMs: Date.now(), em: agora(),
    dados: FV().delete(), dadosPriv: FV().delete(), cifrado: FV().delete() };
  if (nivel === 'compart') doc.dados = d;
  else if (await cripto.carregar()) doc.cifrado = await cripto.fechar(d);
  else doc.dadosPriv = d; // sem PIN: o app esconde do parceiro, mas não é cifrado
  col('checkins').doc(S.eu + '_' + hoje()).set(doc, { merge: true }).catch(falhaEscrita);
  abertos[S.eu + '_' + hoje() + doc.emMs] = d;
  fecharModal(); toast('✔ Check-in salvo'); render();
};

// ---------- assistente do casal (regras, sem custo) ----------
function textosDica(p, d) {
  const n = esc(nomeP(p)), E = pron(p, 'ele', 'ela'), o = pron(p, 'o', 'a');
  const t = [];
  const ci = (d && d.ciclo) || {};
  const tem = k => d && (d.sente || []).includes(k);
  if (d) {
    if (ci.menstruada || ci.colica) t.push(['menstruada', `Hoje ${n} está menstruada e pode estar com cólica. Um chocolatezinho, uma bolsa de água quente ou só deixar ${E} descansar pode fazer o dia ${pron(p, 'dele', 'dela')}. Pergunta se ${E} precisa de alguma coisa da farmácia.`, `Como você está? Quer que eu traga alguma coisa? ♥`]);
    if (ci.tpm) t.push(['tpm', `${n} está de TPM e mais sensível hoje. Evita assunto pesado e brincadeira que pode pegar mal. Um elogio sincero e paciência valem ouro.`, `Você é incrível, sabia? ♥`]);
    if (ci.rinite) t.push(['rinite', `A rinite ${pron(p, 'dele', 'dela')} atacou hoje. Que tal deixar a casa arejada, tirar o pó do quarto e oferecer um chá quentinho?`, `Melhoras da rinite! Quer um chá?`]);
    if (d.semConversa) t.push(['espaco', `${n} pediu um tempinho hoje. Respeita o espaço, deixa um bilhetinho carinhoso no app e não fica cobrando resposta.`, `Tô aqui quando quiser. Sem pressa ♥`]);
    if (tem('chateado') || (d.humor && d.humor <= 2)) t.push(['chateado', `${n} está bem pra baixo hoje. Não tenta resolver tudo: senta do lado, ouve e pergunta "quer conversar ou quer só companhia quietinha?"`, `Tô do seu lado, viu? ♥`]);
    if (tem('ansioso') || (d.ansiedade || 0) >= 2) t.push(['ansioso', ele(p) ? `${n} está ansioso hoje. Pergunta o que está pesando, sem pressionar, e lembra que vocês resolvem juntos.` : `${n} está ansiosa. Ajuda mais com calma e previsibilidade: avisa seus planos, evita surpresa de última hora e oferece um chá ou uma volta curta.`, `Respira, a gente resolve junto ♥`]);
    if (tem('cansado')) t.push(['cansado', `${n} está ${pron(p, 'cansado', 'cansada')}. Uma comidinha gostosa, deixar ${E} descansar um pouco e não jogar problema logo na chegada ajuda muito.`, `Descansa, deixa que hoje eu cuido de umas coisas ♥`]);
    if (tem('irritado')) t.push(['irritado', `${n} está ${pron(p, 'irritado', 'irritada')}. Dá um tempo, evita discutir no calor do momento e retoma depois com calma.`, `Quando quiser, tô aqui.`]);
    if ((d.precisa || []).includes('carinho') || tem('carente')) t.push(['carinho', `${n} marcou que precisa de carinho hoje. Um abraço demorado e um elogio podem mudar o dia ${pron(p, 'dele', 'dela')}.`, `Te amo muito ♥ Vem cá ganhar um abraço.`]);
    if ((d.precisa || []).includes('ajuda')) t.push(['ajuda', `${n} precisa de uma ajuda em casa hoje. Que tal pegar uma tarefa da lista sem ${E} pedir?`, `Deixa que essa eu faço hoje ♥`]);
    if (!t.length && (tem('feliz') || tem('animado') || (d.humor || 0) >= 4)) t.push(['feliz', ele(p) ? `${n} está mais feliz hoje. Aproveita para terem um momento bom juntos e reconhece o esforço dele.` : `${n} está feliz hoje. Aproveita: elogia, chama para fazer algo junto e guarda esse momento. Dia bom também se comemora.`, `Amo te ver feliz assim ♥`]);
  }
  return t;
}
function dicasPara() {
  const p = outro();
  const c = docCheckin(p, hoje());
  let t = [];
  if (c && c.nivel === 'compart') t = textosDica(p, c.dados);
  else if (c && c.nivel === 'dica') {
    const s = c.sinais || [], n = esc(nomeP(p)), E = pron(p, 'ele', 'ela');
    if (s.includes('espaco')) t.push(['g_espaco', `${n} pediu um tempinho hoje. Respeita o espaço e, se quiser, deixa um bilhetinho sem cobrar resposta.`, `Tô aqui quando quiser ♥`]);
    if (s.includes('gentileza')) t.push(['g_gentil', `${n} não está muito ${pron(p, 'bem', 'bem')} hoje. Que tal dar uma ajudinha e ser gentil?`, `Pensando em você ♥`]);
    if (s.includes('carinho')) t.push(['g_carinho', `${n} está precisando de um carinho hoje.`, `Te amo ♥`]);
    if (s.includes('feliz')) t.push(['g_feliz', `${n} está num dia bom! Aproveitem para fazer algo juntos.`, `Bora fazer algo juntos hoje? ♥`]);
    void E;
  }
  // reconhecimento por tarefas
  const ptsHoje = ptsDe(p, hoje(), hoje());
  if (ptsHoje >= 25) t.push(['agradecer', `${esc(nomeP(p))} caprichou nas tarefas hoje (${ptsHoje} pts). Que tal agradecer? Reconhecimento importa.`, `Obrigado(a) por tudo que você fez hoje na casa ♥`]);
  // sofrimento forte e repetido (só com o que foi compartilhado)
  const ult = Array.from({ length: 7 }, (_, i) => docCheckin(p, somaDias(hoje(), -i))).filter(Boolean);
  const pesados = ult.filter(x => (x.nivel === 'compart' && negativo(x.dados)) || (x.nivel === 'dica' && (x.sinais || []).includes('gentileza'))).length;
  if (pesados >= 5) t.push(['apoio', `${esc(nomeP(p))} está passando por dias pesados. Com carinho, vale perguntar se ${pron(p, 'ele', 'ela')} quer conversar com alguém de confiança ou buscar apoio profissional, sem pressão.`, `Tô com você em tudo, viu? ♥`]);
  if (c && c.nivel !== 'privado' && (c.dados && c.dados.semConversa || (c.sinais || []).includes('espaco'))) t = t.filter(x => x[0] !== 'agradecer'); // respeita o espaço
  const peso = S.casa.dicasPeso || {};
  return t.filter(x => (peso[x[0]] || 0) > -4).sort((a, b) => (peso[b[0]] || 0) - (peso[a[0]] || 0));
}
function dicasCard(completo) {
  const t = dicasPara().slice(0, completo ? 3 : 1);
  if (!t.length) return completo ? `<div class="card"><h3>💡 Assistente do casal</h3><div class="vazio">Sem dicas agora. Elas aparecem conforme o que ${esc(nomeP(outro()))} escolher compartilhar e o que acontece na casa.</div></div>` : '';
  const votado = ls.get('votos', {});
  return `<div class="card ouro"><h3>💡 ${completo ? 'Assistente do casal' : 'Dica para hoje'}</h3>${t.map(([id, txt, bil]) => `<div class="dica">${txt}
    <div class="linha" style="margin-top:8px;flex-wrap:wrap"><button class="btn mini" data-acao="novoBilhete" data-t="${esc(bil)}">💌 Bilhete</button>
    ${votado[id + hoje()] ? '<small class="fraco">obrigado pelo retorno</small>' : `<button class="btn sec mini" data-acao="votoDica" data-id="${id}" data-v="1">👍 ajudou</button><button class="btn sec mini" data-acao="votoDica" data-id="${id}" data-v="-1">👎 não ajudou</button>`}</div></div>`).join('')}
    <small class="fraco">Sugestões carinhosas, nunca ordens. Nada é enviado sem você revisar.</small></div>`;
}
function dicaParceiro() { return lembreteCheckin(false) + dicasCard(false); }
ACOES.votoDica = el => {
  const v = ls.get('votos', {}); v[el.dataset.id + hoje()] = 1; ls.set('votos', v);
  mudaCasa({ ['dicasPeso.' + el.dataset.id]: inc(Number(el.dataset.v)) });
  toast('Valeu! O assistente aprende com isso.');
  render();
};
