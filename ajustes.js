'use strict';
/* ===== Ajustes: quem sou, convite, metas, frases, notificações, instalar ===== */

let pedidoInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; });

TELAS.ajustes = () => {
  const m = S.casa.metas;
  const notif = 'Notification' in window ? Notification.permission : 'indisponivel';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<div class="card"><h3>Quem usa este celular</h3>
    <div class="quem" style="margin-top:6px">${PESSOAS.map(p => `<button class="${pessoa(p).cor}" data-acao="trocarPessoa" data-p="${p}" style="${S.eu === p ? 'box-shadow:var(--brilho)' : 'opacity:.5'}">${esc(nomeP(p))}<small>${S.eu === p ? 'você ✔' : 'trocar'}</small></button>`).join('')}</div></div>
  <div class="card"><h3>Convidar / outro celular</h3><button class="btn larga" data-acao="convite">Mostrar link e código da casa</button></div>
  <div class="card"><h3>Metas</h3>
    <div class="duo"><div class="campo"><label>Meta da feira (R$)</label><input id="mFeira" inputmode="decimal" value="${m.feira}"></div><div></div>
    <div class="campo"><label>Parte ${esc(nomeP('arthur'))} (R$)</label><input id="mCA" inputmode="decimal" value="${m.cota.arthur}"></div>
    <div class="campo"><label>Parte ${esc(nomeP('andressa'))} (R$)</label><input id="mCB" inputmode="decimal" value="${m.cota.andressa}"></div>
    <div class="campo"><label>Pontos/mês ${esc(nomeP('arthur'))}</label><input id="mPA" inputmode="numeric" value="${m.pontosMes.arthur}"></div>
    <div class="campo"><label>Pontos/mês ${esc(nomeP('andressa'))}</label><input id="mPB" inputmode="numeric" value="${m.pontosMes.andressa}"></div></div>
    <button class="btn" data-acao="salvarMetas">Salvar metas</button></div>
  <div class="card"><h3>Nomes</h3>
    <div class="campo"><label>Nome da casa</label><input id="nCasa" value="${esc(S.casa.nome || '')}"></div>
    <div class="duo"><div class="campo"><label>Nome 1</label><input id="nA" value="${esc(nomeP('arthur'))}"></div><div class="campo"><label>Nome 2</label><input id="nB" value="${esc(nomeP('andressa'))}"></div></div>
    <button class="btn sec" data-acao="salvarNomes">Salvar nomes</button></div>
  <div class="card"><h3>Frases prontas de parabéns</h3><textarea id="frases" rows="5">${esc((S.casa.frases || []).join('\n'))}</textarea>
    <div style="margin-top:8px"><button class="btn sec" data-acao="salvarFrases">Salvar frases</button></div></div>
  <div class="card"><h3>Avisos</h3>
    <p class="fraco" style="font-size:.85rem;margin:0 0 8px">Só o importante: feira amanhã, essencial acabou, bilhete novo, conquista e feira estourando. Nunca cada tarefa.</p>
    ${notif === 'granted' ? `<label class="linha"><input type="checkbox" style="width:auto" ${ls.get('notif', true) ? 'checked' : ''} data-acao="toggleNotif"> Avisos ligados neste celular</label>`
      : notif === 'indisponivel' ? `<p class="fraco">${ios && !instalado ? 'No iPhone, instale o app na tela inicial para receber avisos.' : 'Este navegador não suporta avisos.'}</p>`
      : `<button class="btn sec" data-acao="pedirNotif">Ativar avisos</button>`}</div>
  <div class="card"><h3>Instalar no celular</h3>${instalado ? '<p style="color:var(--ok);margin:0">✔ Já está instalado.</p>'
    : ios ? '<p style="margin:0">No Safari: toque em <b>Compartilhar</b> (quadrado com seta) → <b>Adicionar à Tela de Início</b>.</p>'
    : `<button class="btn sec" data-acao="instalar">Instalar o MeloMy</button><p class="fraco" style="font-size:.8rem">Se não aparecer: menu ⋮ do Chrome → "Instalar app" / "Adicionar à tela inicial".</p>`}</div>
  <div class="card"><h3>Mais</h3><div class="linha" style="flex-wrap:wrap">
    <button class="btn sec mini" data-ir="exportar">🧾 Check-up do app</button>
    <button class="btn sec mini" data-acao="sairCasa">Sair da casa neste celular</button></div>
    <p class="fraco" style="font-size:.78rem;margin-top:10px">MeloMy v1 · sincroniza em tempo real e funciona offline (envia quando a internet voltar). Cada ação é um registro separado: um nunca apaga o que o outro fez.</p></div>`;
};
ACOES.trocarPessoa = el => { if (el.dataset.p === S.eu) return; if (confirm(`Este celular passa a ser de ${nomeP(el.dataset.p)}?`)) { S.eu = el.dataset.p; ls.set('eu', S.eu); cripto.chave = null; render(); } };
ACOES.convite = () => mostrarConvite(false);
ACOES.salvarMetas = () => {
  mudaCasa({ 'metas.feira': numDec($('#mFeira').value), 'metas.cota.arthur': numDec($('#mCA').value), 'metas.cota.andressa': numDec($('#mCB').value),
    'metas.pontosMes.arthur': Math.max(1, num($('#mPA').value)), 'metas.pontosMes.andressa': Math.max(1, num($('#mPB').value)) });
  toast('✔ Metas salvas');
};
ACOES.salvarNomes = () => {
  mudaCasa({ nome: $('#nCasa').value.trim() || 'Nossa casa', 'pessoas.arthur.nome': $('#nA').value.trim() || 'Arthur', 'pessoas.andressa.nome': $('#nB').value.trim() || 'Andressa' });
  toast('✔ Nomes salvos');
};
ACOES.salvarFrases = () => { mudaCasa({ frases: $('#frases').value.split('\n').map(s => s.trim()).filter(Boolean) }); toast('✔ Frases salvas'); };
ACOES.pedirNotif = async () => { try { await Notification.requestPermission(); } catch (e) { /* ignorado */ } render(); };
ACOES.toggleNotif = el => { ls.set('notif', !ls.get('notif', true)); setTimeout(render, 50); void el; };
ACOES.instalar = async () => { if (pedidoInstalar) { pedidoInstalar.prompt(); pedidoInstalar = null; } else toast('Use o menu ⋮ → Instalar app'); };
ACOES.sairCasa = () => {
  if (!confirm('Sair da casa neste celular? Os dados continuam no banco; para voltar, use o link/código.')) return;
  ls.del('casa'); location.reload();
};
