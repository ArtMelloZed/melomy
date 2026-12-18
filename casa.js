'use strict';
/* ===== Aba CASA: tarefas com sub-opções, pontos, desfazer, histórico ===== */

const feitosDe = (p, de, ate = '9999') => S.feitos.filter(f => f.quem === p && f.dia >= de && f.dia <= ate);
const ptsDe = (p, de, ate) => feitosDe(p, de, ate).reduce((s, f) => s + (f.pts || 0), 0);
const ptsMes = (p, mk = mesAtual()) => ptsDe(p, mk + '-01', mk + '-31');
const ptsSemana = p => ptsDe(p, inicioSemana());

function sequenciaCasal() {
  const dias = new Set(S.feitos.map(f => f.dia));
  let d = hoje(), n = 0;
  if (!dias.has(d)) d = somaDias(d, -1); // hoje ainda pode entrar
  while (dias.has(d)) { n++; d = somaDias(d, -1); }
  return n;
}

TELAS.casa = () => {
  const hj = hoje();
  const feitosHoje = S.feitos.filter(f => f.dia === hj).sort((a, b) => quandoMs(b) - quandoMs(a));
  const fezHoje = new Set(feitosHoje.map(f => f.tarefa));
  const sA = ptsSemana('arthur'), sB = ptsSemana('andressa');
  const seq = sequenciaCasal();
  const lider = sA === sB ? null : (sA > sB ? 'arthur' : 'andressa');
  let h = `<div class="card destaque">
    <div class="entre"><h2>Esta semana</h2><span class="fraco">🔥 ${seq} dia${seq === 1 ? '' : 's'} seguidos</span></div>
    ${barraDupla(sA, sB)}
    <p class="fraco" style="margin:8px 0 0;font-size:.85rem">${lider ? `⭐ ${esc(nomeP(lider))} está ${pron(lider, 'empenhado', 'empenhada')} nesta semana.` : (sA ? 'Empatados: time perfeito.' : 'Bora começar a semana juntos.')}</p>
  </div>`;
  h += dicaParceiro();
  h += `<div class="grade">` + S.tarefas.map(t => `<button class="tarefa" data-acao="abrirTarefa" data-id="${t.id}">
      ${fezHoje.has(t.id) ? '<span class="feito">✔ hoje</span>' : ''}<span class="ic">${esc(t.ic || '✦')}</span><span class="nm">${esc(t.nome)}</span></button>`).join('')
    + `<button class="tarefa" data-acao="novaTarefa"><span class="ic">＋</span><span class="nm">Tarefa nova</span></button></div>`;
  h += `<div class="card" style="margin-top:12px"><div class="entre"><h3>Hoje na casa</h3><span class="fraco">${ptsDe('arthur', hj)} · ${ptsDe('andressa', hj)} pts</span></div>
    <div class="lista hist">${feitosHoje.length ? feitosHoje.map(linhaFeito).join('') : '<div class="vazio">Nada marcado ainda hoje.</div>'}</div>
    <div style="margin-top:8px"><button class="btn sec mini" data-acao="historico">Ver dias anteriores</button> <button class="btn sec mini" data-acao="editarTarefas">✎ Editar tarefas e pontos</button></div></div>`;
  return h;
};

function barraDupla(a, b) {
  const t = Math.max(1, a + b);
  return `<div class="entre" style="font-size:.9rem;margin:6px 0 4px"><span class="cor-a">${esc(nomeP('arthur'))} <b>${a}</b></span><span class="cor-b"><b>${b}</b> ${esc(nomeP('andressa'))}</span></div>
    <div style="display:flex;height:12px;border-radius:99px;overflow:hidden;background:#2a1418">
      <i style="width:${a / t * 100}%;background:var(--a);box-shadow:0 0 8px var(--a)"></i><i style="width:${b / t * 100}%;background:var(--b);box-shadow:0 0 8px var(--b)"></i></div>`;
}

function linhaFeito(f) {
  const meu = f.quem === S.eu;
  return `<div class="item"><span style="font-size:1.3rem">${esc(f.ic || '✦')}</span><div class="meio"><b>${esc(f.nome)}: ${esc((f.opsNomes || []).join(', '))}</b>
    <small>${tagP(f.quem)} ${f.dia === hoje() ? hora(f.em || f.emMs) : br(f.dia)} · <span class="cor-ouro">+${f.pts}</span></small></div>
    ${meu ? `<button class="icone-btn" data-acao="desfazer" data-id="${f.id}" title="Desfazer">↶</button>` : ''}</div>`;
}

let selOps = [];
ACOES.abrirTarefa = el => {
  const t = S.tarefas.find(x => x.id === el.dataset.id); if (!t) return;
  selOps = t.ops.length === 1 ? [t.ops[0].id] : [];
  const corpo = () => `<h2>${esc(t.ic)} ${esc(t.nome)}</h2><p class="fraco" style="margin:0">${t.unica ? 'O que você fez?' : 'Marca tudo o que você fez:'}</p>
    <div class="opcoes">${t.ops.map(o => `<button class="opcao ${selOps.includes(o.id) ? 'sel' : ''}" data-acao="marcaOp" data-t="${t.id}" data-o="${o.id}"><span>${selOps.includes(o.id) ? '◉' : '○'} ${esc(o.nome)}</span><span class="pts">+${o.pts}</span></button>`).join('')}</div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="confirmaTarefa" data-t="${t.id}" ${selOps.length ? '' : 'disabled'}>Confirmar ${selOps.length ? '+' + t.ops.filter(o => selOps.includes(o.id)).reduce((s, o) => s + o.pts, 0) : ''}</button></div>`;
  ACOES.marcaOp = b => {
    const o = b.dataset.o;
    if (t.unica) selOps = selOps.includes(o) ? [] : [o];
    else selOps = selOps.includes(o) ? selOps.filter(x => x !== o) : [...selOps, o];
    $('#modal .folha').innerHTML = corpo();
  };
  abrirModal(corpo());
};
ACOES.confirmaTarefa = el => {
  const t = S.tarefas.find(x => x.id === el.dataset.t);
  const ops = t.ops.filter(o => selOps.includes(o.id));
  if (!ops.length) return;
  const pts = ops.reduce((s, o) => s + o.pts, 0);
  const id = novo('feitos', { tarefa: t.id, nome: t.nome, ic: t.ic, ops: ops.map(o => o.id), opsNomes: ops.map(o => o.nome), pts, dia: hoje() });
  mudaCasa({ [`tot.${S.eu}.pts`]: inc(pts), [`tot.${S.eu}.n`]: inc(1) });
  fecharModal();
  if (navigator.vibrate) navigator.vibrate(18);
  toast(`✔ ${esc(t.nome)} · <b class="cor-ouro">+${pts}</b>`, 'Desfazer', () => desfazerFeito(id, pts), 6000);
};
function desfazerFeito(id, pts, quem = S.eu) {
  apaga('feitos', id);
  mudaCasa({ [`tot.${quem}.pts`]: inc(-pts), [`tot.${quem}.n`]: inc(-1) });
  toast('Desfeito');
}
ACOES.desfazer = el => {
  const f = S.feitos.find(x => x.id === el.dataset.id); if (!f || f.quem !== S.eu) return;
  abrirModal(`<h3>Desfazer "${esc(f.nome)}: ${esc((f.opsNomes || []).join(', '))}"?</h3><p class="fraco">Tira ${f.pts} pontos.</p>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Não</button><button class="btn" data-acao="desfazerSim" data-id="${f.id}">Desfazer</button></div>`);
};
ACOES.desfazerSim = el => { const f = S.feitos.find(x => x.id === el.dataset.id); fecharModal(); if (f) desfazerFeito(f.id, f.pts, f.quem); };

ACOES.historico = () => {
  const dias = {};
  S.feitos.forEach(f => (dias[f.dia] ||= []).push(f));
  const ks = Object.keys(dias).sort().reverse().filter(d => d !== hoje()).slice(0, 30);
  abrirModal(`<h2>Histórico</h2>${ks.length ? ks.map(d => `<h3 style="margin-top:12px">${DIAS_SEM[deIso(d).getDay()]} ${br(d)} <small class="fraco">· ${dias[d].reduce((s, f) => s + f.pts, 0)} pts</small></h3>
      <div class="lista hist">${dias[d].sort((a, b) => quandoMs(b) - quandoMs(a)).map(linhaFeito).join('')}</div>`).join('') : '<div class="vazio">Ainda não tem dias anteriores.</div>'}
    <div class="acoes"><button class="btn sec" data-acao="fechar">Fechar</button></div>`);
};

// ---------- tarefas personalizadas / edição ----------
function formTarefa(t) {
  const ops = t ? t.ops.map(o => `${o.nome} = ${o.pts}`).join('\n') : 'Fiz = 5';
  return `<h2>${t ? 'Editar tarefa' : 'Tarefa nova'}</h2>
    <div class="duo"><div class="campo"><label>Nome</label><input id="tfNome" value="${esc(t ? t.nome : '')}" placeholder="Ex.: Passar roupa"></div>
    <div class="campo"><label>Ícone (emoji)</label><input id="tfIc" value="${esc(t ? t.ic : '✦')}" maxlength="4"></div></div>
    <div class="campo"><label>Sub-opções, uma por linha: <b>nome = pontos</b> (leve 3–5, média 6–10, pesada 12–15)</label><textarea id="tfOps" rows="5">${esc(ops)}</textarea></div>
    <label class="linha" style="font-size:.9rem"><input type="checkbox" id="tfUnica" style="width:auto" ${t && t.unica ? 'checked' : ''}> Escolher só UMA opção (ex.: só limpei / lavei)</label>
    <div class="acoes">${t ? `<button class="btn sec" data-acao="apagarTarefa" data-id="${t.id}">Apagar</button>` : ''}<button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarTarefa" data-id="${t ? t.id : ''}">Salvar</button></div>`;
}
ACOES.novaTarefa = () => abrirModal(formTarefa(null));
ACOES.editarTarefas = () => abrirModal(`<h2>Tarefas e pontos</h2><div class="lista">${S.tarefas.map(t => `<button class="item" style="border:0;text-align:left" data-acao="editarTarefa" data-id="${t.id}">
    <span style="font-size:1.3rem">${esc(t.ic)}</span><div class="meio"><b>${esc(t.nome)}</b><small>${t.ops.map(o => `${esc(o.nome)} ${o.pts}`).join(' · ')}</small></div>✎</button>`).join('')}</div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Fechar</button><button class="btn" data-acao="novaTarefa">＋ Nova</button></div>`);
ACOES.editarTarefa = el => abrirModal(formTarefa(S.tarefas.find(t => t.id === el.dataset.id)));
ACOES.salvarTarefa = el => {
  const nome = $('#tfNome').value.trim();
  if (!nome) { toast('Dá um nome para a tarefa'); return; }
  const ops = $('#tfOps').value.split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => {
    const m = l.match(/^(.*?)\s*[=:-]\s*(\d+)\s*$/);
    return { id: 'o' + i, nome: (m ? m[1] : l).trim(), pts: m ? Number(m[2]) : 5 };
  });
  if (!ops.length) { toast('Coloca pelo menos uma opção'); return; }
  const dados = { nome, ic: $('#tfIc').value.trim() || '✦', ops, unica: $('#tfUnica').checked };
  const id = el.dataset.id;
  if (id) {
    const velho = S.tarefas.find(t => t.id === id);
    // mantém os ids das opções que já existiam (pelo nome) para o histórico continuar certo
    dados.ops = ops.map(o => { const v = velho.ops.find(x => x.nome === o.nome); return v ? { ...o, id: v.id } : { ...o, id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }; });
    muda('tarefas', id, dados);
  } else {
    col('tarefas').doc().set({ ...dados, ordem: S.tarefas.length + 1, criadaPor: S.eu }).catch(falhaEscrita);
  }
  fecharModal(); toast('Tarefa salva ✔');
};
ACOES.apagarTarefa = el => { if (confirm('Apagar esta tarefa? O histórico continua.')) { apaga('tarefas', el.dataset.id); fecharModal(); } };
