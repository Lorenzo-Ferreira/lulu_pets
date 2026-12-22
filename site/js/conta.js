// Página /conta: cadastro do cliente e seus agendamentos.
import { sb, configurado, sessaoAtual, apiLogado, destino, linkEntrar } from './sessao.js?v=20261222a';
import { montarAvisos } from './avisos-aparelho.js?v=20261222a';

const $ = (s) => document.querySelector(s);
const mostrar = (el, sim = true) => el.classList.toggle('escondido', !sim);
const params = new URLSearchParams(location.search);
let conta, avisosProntos = false;

function telBonito(t) {
  const n = String(t || '');
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return n;
}

// Máscara simples do WhatsApp.
const tel = $('#p-tel');
tel.addEventListener('input', () => {
  const n = tel.value.replace(/\D/g, '').slice(0, 11);
  tel.value = n.length > 6 ? `(${n.slice(0, 2)}) ${n.slice(2, n.length - 4)}-${n.slice(-4)}`
    : n.length > 2 ? `(${n.slice(0, 2)}) ${n.slice(2)}` : n;
});

async function iniciar() {
  if (!configurado) {
    mostrar($('#carregando'), false);
    $('#erro-geral').textContent = 'O login ainda não foi ligado ao banco (veja o README).';
    return;
  }
  if (!(await sessaoAtual())) { location.replace(linkEntrar()); return; }

  try {
    conta = await apiLogado('/api/conta');
  } catch (e) {
    mostrar($('#carregando'), false);
    if (/sessão/.test(e.message)) { await util.sairDaConta(linkEntrar()); return; }
    $('#erro-geral').textContent = e.message;
    return;
  }
  mostrar($('#carregando'), false);

  if (!conta.perfil || params.has('editar')) abrirPerfil();
  else desenharConta();
}

// ---------- Cadastro ----------
function abrirPerfil() {
  const p = conta.perfil;
  $('#t-perfil').textContent = p ? 'Seus dados' : 'Complete seu cadastro';
  $('#perfil-intro').textContent = p
    ? 'Mude o que precisar e salve.'
    : 'Só na primeira vez. Depois, é só escolher o horário.';
  $('#p-nome').value = p?.nome || '';
  tel.value = telBonito(p?.telefone);
  $('#p-pet').value = p?.nome_pet || '';
  $('#p-email').textContent = conta.email;
  mostrar($('#p-cancelar-caixa'), !!p);
  mostrar($('#tela-conta'), false);
  mostrar($('#tela-perfil'));
  $('#p-nome').focus();
}

$('#p-cancelar').addEventListener('click', () => { mostrar($('#tela-perfil'), false); desenharConta(); });

$('#form-perfil').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const erro = $('#p-erro'); erro.textContent = '';
  ev.target.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  const nome = $('#p-nome').value.trim(), telefone = tel.value.replace(/\D/g, ''), pet = $('#p-pet').value.trim();
  const falta = [];
  if (nome.length < 2) { falta.push('seu nome'); $('#p-nome').setAttribute('aria-invalid', 'true'); }
  if (telefone.length < 10) { falta.push('o WhatsApp com DDD'); tel.setAttribute('aria-invalid', 'true'); }
  if (falta.length) {
    erro.textContent = `Falta preencher: ${falta.join(', ')}.`;
    ev.target.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  const botao = $('#p-salvar');
  botao.disabled = true; botao.textContent = 'Salvando...';
  try {
    await apiLogado('/api/conta', { method: 'PUT', body: JSON.stringify({ nome, telefone, pet }) });
    // Veio do agendamento? Volta para lá.
    if (params.has('volta')) { location.replace(destino()); return; }
    conta.perfil = { nome, telefone, nome_pet: pet };
    util.lembrarNome(conta.email, nome);
    mostrar($('#tela-perfil'), false);
    desenharConta();
  } catch (e) {
    erro.textContent = e.message;
  } finally {
    botao.disabled = false; botao.textContent = 'Salvar';
  }
});

// ---------- Área do cliente ----------
function itemAgendamento(a, futuro) {
  const quando = `${util.dataLonga(util.dataDe(a.inicio))}, às ${util.horaDe(a.inicio)}`;
  const servico = a.adicional_nome ? `${a.servico_nome} + ${a.adicional_nome}` : a.servico_nome;
  const status = a.status === 'cancelado' ? ' <span class="etiqueta etiqueta--erro">cancelado</span>' : '';
  return `<li class="${futuro ? '' : 'passado'}">
    <div>
      <p class="quando">${util.esc(quando)}${status}</p>
      <p class="det">${util.esc(a.nome_pet)} · ${util.esc(servico)} · ${util.reais(a.preco_total)}${a.forma_pagamento ? ` · ${util.PAGAMENTOS[a.forma_pagamento]}` : ''}</p>
      ${futuro && a.forma_pagamento === 'pix' ? util.caixaPix(conta.chave_pix) : ''}
    </div>
    ${futuro ? `<button class="botao botao--secundario botao--pequeno botao--perigo" type="button" data-cancelar="${a.id}">Cancelar</button>` : ''}
  </li>`;
}

function desenharConta() {
  const p = conta.perfil;
  $('#ola').textContent = `Olá, ${p.nome.split(' ')[0]}!`;
  $('#d-nome').textContent = p.nome;
  $('#d-tel').textContent = telBonito(p.telefone);
  $('#d-email').textContent = conta.email;

  const agora = Date.now();
  const proximos = conta.agendamentos
    .filter((a) => a.status === 'confirmado' && new Date(a.inicio) > agora)
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
  const resto = conta.agendamentos.filter((a) => !proximos.includes(a));

  $('#proximos').innerHTML = proximos.length
    ? proximos.map((a) => itemAgendamento(a, true)).join('')
    : '<li class="passado"><p class="vazio">Nenhum horário marcado. <a href="/agendar/">Agendar agora</a></p></li>';
  $('#historico').innerHTML = resto.map((a) => itemAgendamento(a, false)).join('');
  mostrar($('#caixa-historico'), resto.length > 0);
  $('#lembrar').checked = conta.lembrar !== false;
  mostrar($('#tela-conta'));
  if (!avisosProntos) {
    avisosProntos = true;
    montarAvisos($('#avisos-aparelho'), {
      convite: 'Receba a confirmação e o lembrete de cada horário como notificação, além do e-mail.',
      ligado: 'Ligados neste aparelho. Você recebe a confirmação, o lembrete e qualquer mudança no seu horário.',
    });
  }
}

// Voltou para o app ou para a aba? Mostra o que mudou enquanto isso
// (ex.: um horário cancelado pela loja ou marcado em outro aparelho).
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || $('#tela-conta').classList.contains('escondido')) return;
  if (document.querySelector('[data-confirmar], dialog[open]')) return;
  try {
    conta = await apiLogado('/api/conta');
    if (!$('#tela-conta').classList.contains('escondido')) desenharConta();
  } catch { /* sem internet: fica como está */ }
});

// ---------- Lembrete de 25 dias ----------
$('#lembrar').addEventListener('change', async (ev) => {
  const c = ev.target;
  $('#lembrar-erro').textContent = '';
  c.disabled = true;
  try {
    await apiLogado('/api/conta', { method: 'POST', body: JSON.stringify({ lembrar: c.checked }) });
    conta.lembrar = c.checked;
  } catch (e) {
    c.checked = !c.checked;
    $('#lembrar-erro').textContent = e.message;
  } finally { c.disabled = false; }
});

// ---------- Excluir conta ----------
const janelaExcluir = $('#janela-excluir');
$('#excluir').addEventListener('click', () => { $('#ex-erro').textContent = ''; janelaExcluir.showModal(); });
$('#ex-nao').addEventListener('click', () => janelaExcluir.close());
$('#ex-sim').addEventListener('click', async (ev) => {
  const b = ev.target;
  b.disabled = true; b.textContent = 'Excluindo...';
  try {
    await apiLogado('/api/conta', { method: 'DELETE', body: JSON.stringify({ confirmar: 'EXCLUIR' }) });
    await util.sairDaConta('/privacidade/?excluida=1');
  } catch (e) {
    $('#ex-erro').textContent = e.message;
    b.disabled = false; b.textContent = 'Excluir para sempre';
  }
});

// Cancelar pede um segundo toque para confirmar.
$('#proximos').addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-cancelar]');
  if (!b) return;
  if (!b.dataset.confirmar) {
    b.dataset.confirmar = '1';
    b.textContent = 'Toque de novo para cancelar';
    setTimeout(() => { if (b.isConnected) { delete b.dataset.confirmar; b.textContent = 'Cancelar'; } }, 5000);
    return;
  }
  const erro = $('#ag-erro'); erro.textContent = '';
  b.disabled = true; b.textContent = 'Cancelando...';
  try {
    await apiLogado('/api/conta', { method: 'POST', body: JSON.stringify({ cancelar: b.dataset.cancelar }) });
    const ag = conta.agendamentos.find((a) => a.id === b.dataset.cancelar);
    if (ag) ag.status = 'cancelado';
    desenharConta();
  } catch (e) {
    erro.textContent = e.message;
    b.disabled = false; b.textContent = 'Cancelar'; delete b.dataset.confirmar;
  }
});

$('#editar').addEventListener('click', abrirPerfil);
$('#sair').addEventListener('click', () => util.sairDaConta('/'));

iniciar();
