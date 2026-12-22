// Painel da dona: agenda, avisos, horários e preços.
// Fala direto com o Supabase usando o login dela; as regras de quem pode
// ver e mudar o quê estão no banco (supabase/schema.sql).
import { iniciarFinanceiro } from './financeiro.js?v=20261222b';
import { sb, apiLogado } from './sessao.js?v=20261222b';
import { montarAvisos } from './avisos-aparelho.js?v=20261222b';

const L = window.LULU;
const $ = (s) => document.querySelector(s);
const mostrar = (el, sim = true) => el.classList.toggle('escondido', !sim);
// Brasil não tem horário de verão desde 2019: Contagem é sempre -03:00.
const inicioDoDia = (iso) => `${iso}T00:00:00-03:00`;
const ERROS = {
  horario_indisponivel: 'Esse horário bate com outro agendamento ou bloqueio.',
  sem_permissao: 'Sua conta não tem acesso ao painel.',
  nao_cancelavel: 'Esse agendamento já estava cancelado.',
  servico_invalido: 'Serviço inválido.',
  adicional_invalido: 'Esse adicional não vale para esse serviço.',
};
const traduz = (e) => ERROS[e?.message]
  || (/telefone/.test(e?.message || '') ? 'WhatsApp inválido: use DDD + número.'
  : /email/.test(e?.message || '') ? 'E-mail inválido.' : e?.message || 'Algo deu errado.');

if (L.supabaseUrl.includes('SEU-PROJETO')) {
  mostrar($('#tela-carregando'), false);
  const el = $('#erro-config');
  el.textContent = 'O painel ainda não foi ligado ao banco. Preencha supabaseUrl e supabaseChavePublica em site/js/config.js (veja o README).';
  mostrar(el);
  throw new Error('config');
}

let catalogo = { servicos: [], adicionais: [] };
// O link da notificação abre direto no dia do agendamento: /painel/?dia=2026-12-24
const diaDoLink = new URLSearchParams(location.search).get('dia');
let diaAtual = /^\d{4}-\d{2}-\d{2}$/.test(diaDoLink || '') ? diaDoLink : util.hojeISO();
const financeiro = iniciarFinanceiro(sb, traduz);

// =================== Login ===================
async function iniciar() {
  const { data: { session } } = await sb.auth.getSession();
  mostrar($('#tela-carregando'), false);
  if (!session) { mostrar($('#tela-login')); $('#email').focus(); return; }

  const { data: adm } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (!adm) {
    mostrar($('#tela-login'));
    $('#erro-login').textContent = 'Este login não tem acesso ao painel. Fale com o Lorenzo.';
    await sb.auth.signOut({ scope: 'local' });
    util.desenharConta();
    return;
  }
  mostrar($('#tela-login'), false);
  mostrar($('#tela-painel'));
  util.lembrarDona(true); // o menu do site passa a mostrar "Painel"
  util.desenharConta();
  montarAvisos($('#avisos-aparelho'), {
    // Depois de ligado, o cartão sai da frente da agenda e vai para a aba Avisos.
    aoMudar: (ligado) => $(ligado ? '#p-avisos .barra' : '#p-agenda .barra')[ligado ? 'after' : 'before']($('#avisos-aparelho')),
  });
  await carregarCatalogo();
  abrirDia(diaAtual);
  carregarAvisos();
  setInterval(() => { carregarAvisos(); if (diaAtual === util.hojeISO()) abrirDia(diaAtual, true); }, 60_000);
  // Voltou para o app ou para a aba: busca na hora o que mudou no site.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || document.querySelector('[data-certeza]')) return;
    carregarCatalogo(); carregarAvisos(); abrirDia(diaAtual, true);
  });
}

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#erro-login').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#senha').value });
  if (error) { $('#erro-login').textContent = 'E-mail ou senha incorretos.'; return; }
  iniciar();
});

// =================== Abas ===================
const abas = [...document.querySelectorAll('[role="tab"]')];
function trocarAba(aba) {
  abas.forEach((a) => {
    const sel = a === aba;
    a.setAttribute('aria-selected', sel);
    a.tabIndex = sel ? 0 : -1;
    mostrar(document.getElementById(a.getAttribute('aria-controls')), sel);
  });
  aba.focus();
  if (aba.id === 'aba-financeiro') financeiro.abrir();
  if (aba.id === 'aba-horarios') carregarHorarios();
  if (aba.id === 'aba-precos') { desenharPrecos(); carregarPix(); }
  if (aba.id === 'aba-avisos') carregarAvisos();
}
abas.forEach((a, i) => {
  a.addEventListener('click', () => trocarAba(a));
  a.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') trocarAba(abas[(i + 1) % abas.length]);
    if (e.key === 'ArrowLeft') trocarAba(abas[(i - 1 + abas.length) % abas.length]);
  });
});

// =================== Agenda ===================
async function abrirDia(iso, silencioso = false) {
  diaAtual = iso;
  $('#escolher-dia').value = iso;
  const hoje = util.hojeISO();
  const rotulo = iso === hoje ? 'Hoje' : iso === util.somaDias(hoje, 1) ? 'Amanhã' : iso === util.somaDias(hoje, -1) ? 'Ontem' : '';
  const longa = util.dataLonga(iso);
  $('#titulo-dia').textContent = rotulo ? `${rotulo}, ${longa.split(', ')[1] || longa}` : longa;
  if (!silencioso) $('#lista-agenda').innerHTML = '<li class="carregando">Carregando...</li>';

  const { data, error } = await sb.from('agendamentos')
    .select('*')
    .gte('inicio', inicioDoDia(iso))
    .lt('inicio', inicioDoDia(util.somaDias(iso, 1)))
    .order('inicio');
  $('#erro-agenda').textContent = error ? traduz(error) : '';
  if (error) return;

  const verCancelados = $('#mostrar-cancelados').checked;
  const lista = data.filter((a) => verCancelados || a.status === 'confirmado');
  const confirmados = data.filter((a) => a.status === 'confirmado' && !a.faltou);

  $('#lista-agenda').innerHTML = lista.length ? lista.map((a) => {
    const cancelado = a.status === 'cancelado';
    const passou = new Date(a.fim) <= new Date();
    const tel = a.telefone.startsWith('55') ? a.telefone : '55' + a.telefone;
    return `
      <li class="ag${cancelado ? ' ag--cancelado' : ''}">
        <div class="ag__hora">${util.horaDe(a.inicio)}<small>até ${util.horaDe(a.fim)}</small></div>
        <div>
          <div class="ag__pet">${util.esc(a.nome_pet)}</div>
          <p class="ag__info">${util.esc(a.servico_nome)}${a.adicional_nome ? ' + ' + util.esc(a.adicional_nome) : ''}</p>
          <p class="ag__info">${util.esc(a.nome_cliente)} · <a href="https://wa.me/${tel}" target="_blank" rel="noopener">${util.esc(formatarTel(a.telefone))}</a></p>
          ${a.forma_pagamento ? `<p class="ag__info">Pagamento: <strong>${util.PAGAMENTOS[a.forma_pagamento]}</strong></p>` : ''}
          ${a.observacao ? `<div class="ag__obs">${util.esc(a.observacao)}</div>` : ''}
        </div>
        <div class="ag__lado">
          <span class="ag__valor">${util.reais(a.preco_total)}</span>
          ${cancelado ? '<span class="etiqueta etiqueta--erro">Cancelado</span>'
            : `${a.faltou ? '<span class="etiqueta etiqueta--erro">Não veio</span>'
                : `<span class="etiqueta">${a.origem === 'site' ? 'Pelo site' : 'Pelo painel'}</span>`}
               ${passou ? `<button class="botao botao--discreto" type="button" data-faltou="${a.id}" data-valor="${!a.faltou}">${a.faltou ? 'Veio, sim' : 'Não veio'}</button>`
                : `<button class="botao botao--discreto" type="button" data-cancelar="${a.id}">Cancelar</button>`}`}
        </div>
      </li>`;
  }).join('') : '<li class="vazio">Nenhum agendamento neste dia.</li>';

  const total = confirmados.reduce((s, a) => s + Number(a.preco_total), 0);
  $('#total-dia').textContent = confirmados.length
    ? `${confirmados.length} ${confirmados.length === 1 ? 'atendimento' : 'atendimentos'} · ${util.reais(total)}` : '';
}

function formatarTel(t) {
  const n = t.replace(/^55(?=\d{10,11}$)/, '');
  return n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`
    : n.length === 10 ? `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}` : t;
}

// Marcar (ou desmarcar) que o cliente não apareceu: sai da conta do financeiro.
$('#lista-agenda').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-faltou]');
  if (!b) return;
  b.disabled = true;
  const { error } = await sb.from('agendamentos').update({ faltou: b.dataset.valor === 'true' }).eq('id', b.dataset.faltou);
  await abrirDia(diaAtual, true);
  if (error) $('#erro-agenda').textContent = traduz(error);
});

// Cancelar: o primeiro clique pede confirmação, o segundo cancela.
$('#lista-agenda').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cancelar]');
  if (!b) return;
  if (!b.dataset.certeza) {
    b.dataset.certeza = '1';
    b.textContent = 'Confirmar cancelamento?';
    b.style.color = 'var(--erro)';
    setTimeout(() => { if (b.isConnected) { delete b.dataset.certeza; b.textContent = 'Cancelar'; b.style.color = ''; } }, 5000);
    return;
  }
  b.disabled = true;
  const { error } = await sb.rpc('cancelar_pelo_painel', { p_id: b.dataset.cancelar });
  await abrirDia(diaAtual);
  if (error) { $('#erro-agenda').textContent = traduz(error); return; }
  // Avisa o cliente na hora. Se falhar, a tarefa automática avisa depois.
  const ok = $('#ok-agenda');
  try {
    const { avisados } = await apiLogado('/api/avisar-cancelamento', { method: 'POST', body: JSON.stringify({ id: b.dataset.cancelar }) });
    ok.textContent = avisados ? 'Cancelado. O cliente já foi avisado.'
      : 'Cancelado. Este cliente não recebe aviso automático: fale com ele pelo WhatsApp.';
  } catch { ok.textContent = 'Cancelado. O aviso para o cliente sai sozinho em até 15 minutos.'; }
  setTimeout(() => { ok.textContent = ''; }, 12_000);
});

$('#dia-anterior').addEventListener('click', () => abrirDia(util.somaDias(diaAtual, -1)));
$('#dia-seguinte').addEventListener('click', () => abrirDia(util.somaDias(diaAtual, 1)));
$('#ir-hoje').addEventListener('click', () => abrirDia(util.hojeISO()));
$('#escolher-dia').addEventListener('change', (e) => e.target.value && abrirDia(e.target.value));
$('#mostrar-cancelados').addEventListener('change', () => abrirDia(diaAtual));

// =================== Novo agendamento (pelo painel) ===================
const janela = $('#janela-novo');
async function carregarCatalogo() {
  const [s, a] = await Promise.all([
    sb.from('servicos').select('*').order('ordem'),
    sb.from('adicionais').select('*').order('especie'),
  ]);
  catalogo = { servicos: s.data || [], adicionais: a.data || [] };
}

function adicionalDoServico(servicoId) {
  const s = catalogo.servicos.find((x) => x.id === servicoId);
  return catalogo.adicionais.find((a) => a.ativo && s && a.especie === s.especie
    && (!a.servicos || a.servicos.includes(s.id)));
}

$('#novo').addEventListener('click', () => {
  $('#n-servico').innerHTML = catalogo.servicos.filter((s) => s.ativo).map((s) =>
    `<option value="${s.id}">${s.especie === 'cao' ? 'Cão' : 'Gato'} · ${util.esc(s.nome)} (${util.reais(s.preco)})</option>`).join('');
  $('#n-data').value = diaAtual;
  $('#n-erro').textContent = '';
  $('#form-novo').reset();
  $('#n-data').value = diaAtual;
  atualizarAdicionalNovo();
  janela.showModal();
});
$('#n-fechar').addEventListener('click', () => janela.close());

function atualizarAdicionalNovo() {
  const extra = adicionalDoServico($('#n-servico').value);
  mostrar($('#n-adicional-caixa'), !!extra);
  $('#n-adicional').checked = false;
  if (extra) $('#n-adicional-nome').textContent = `${extra.nome} (+ ${util.reais(extra.preco)})`;
  sugerirLivres();
}
$('#n-servico').addEventListener('change', atualizarAdicionalNovo);
$('#n-adicional').addEventListener('change', sugerirLivres);
$('#n-data').addEventListener('change', sugerirLivres);

let pedidoLivres = 0;
async function sugerirLivres() {
  const servico = $('#n-servico').value, data = $('#n-data').value;
  if (!servico || !data) return;
  const extra = $('#n-adicional').checked ? adicionalDoServico(servico)?.id : null;
  const pedido = ++pedidoLivres;
  const { data: livres } = await sb.rpc('horarios_livres', { p_servico: servico, p_data: data, p_adicional: extra });
  if (pedido !== pedidoLivres) return; // já trocaram o serviço ou o dia
  const horas = (livres || []).map((l) => l.hora.slice(0, 5));
  $('#n-livres').innerHTML = horas.map((h) => `<button type="button" data-hora="${h}">${h}</button>`).join('')
    || '<span class="vazio">Nenhum neste dia.</span>';
  marcarHora();
}
// Tocar em um horário livre preenche a hora. Dá para digitar outra, para encaixe.
const marcarHora = () => document.querySelectorAll('#n-livres [data-hora]').forEach((b) =>
  b.setAttribute('aria-pressed', b.dataset.hora === $('#n-hora').value));
$('#n-hora').addEventListener('input', marcarHora);
$('#n-livres').addEventListener('click', (e) => {
  const b = e.target.closest('[data-hora]');
  if (b) { $('#n-hora').value = b.dataset.hora; marcarHora(); }
});

$('#form-novo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const servico = $('#n-servico').value;
  const extra = $('#n-adicional').checked ? adicionalDoServico(servico)?.id : null;
  $('#n-salvar').disabled = true;
  const { error } = await sb.rpc('criar_agendamento', {
    p_servico: servico, p_data: $('#n-data').value, p_hora: $('#n-hora').value,
    p_nome: $('#n-nome').value, p_pet: $('#n-pet').value,
    p_telefone: $('#n-tel').value.replace(/\D/g, ''),
    p_adicional: extra, p_observacao: $('#n-obs').value, p_origem: 'painel',
    p_email: $('#n-email').value.trim() || null,
    p_pagamento: $('#n-pagamento').value || null,
  });
  $('#n-salvar').disabled = false;
  if (error) { $('#n-erro').textContent = traduz(error); return; }
  janela.close();
  abrirDia($('#n-data').value);
  carregarAvisos();
});

// =================== Avisos ===================
async function carregarAvisos() {
  const { data, error } = await sb.from('avisos')
    .select('id,tipo,criado_em,lido,agendamentos(nome_pet,nome_cliente,servico_nome,inicio,origem)')
    .order('criado_em', { ascending: false }).limit(50);
  if (error) return;
  const naoLidos = data.filter((a) => !a.lido).length;
  $('#contador-avisos').textContent = naoLidos || '';
  document.title = naoLidos ? `(${naoLidos}) Painel · LuLu Pets` : 'Painel · LuLu Pets';

  $('#lista-avisos').innerHTML = data.length ? data.map((a) => {
    const ag = a.agendamentos || {};
    const novo = a.tipo === 'novo';
    const quando = ag.inicio ? `${util.dataLonga(util.dataDe(ag.inicio))}, às ${util.horaDe(ag.inicio)}` : '';
    const em = new Date(a.criado_em).toLocaleString('pt-BR', { timeZone: util.FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `
      <div class="aviso-item${a.lido ? '' : ' aviso-item--novo'}">
        <svg class="icone" aria-hidden="true" style="color:${novo ? 'var(--sucesso)' : 'var(--erro)'}"><use href="/img/icones.svg#${novo ? 'check' : 'calendario'}"/></svg>
        <div>
          <strong>${novo ? 'Novo agendamento' : 'Cancelado pelo cliente'}${a.lido ? '' : ' <span class="etiqueta">novo</span>'}</strong><br>
          ${util.esc(ag.nome_pet)} (${util.esc(ag.nome_cliente)}) · ${util.esc(ag.servico_nome)} · ${util.esc(quando)}
          <time>${em}${ag.origem === 'painel' ? ' · feito por você' : ''}</time>
        </div>
      </div>`;
  }).join('') : '<p class="vazio" style="padding:var(--e5)">Nenhum aviso ainda.</p>';
}

$('#marcar-lidos').addEventListener('click', async () => {
  await sb.from('avisos').update({ lido: true }).eq('lido', false);
  carregarAvisos();
});

// =================== Horários ===================
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
async function carregarHorarios() {
  const [{ data: hs }, { data: cfg }] = await Promise.all([
    sb.from('horario_funcionamento').select('*').order('dia_semana'),
    sb.from('configuracoes').select('*').eq('id', 1).single(),
  ]);
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  $('#linhas-horario').innerHTML = ordem.map((d) => {
    const h = hs.find((x) => x.dia_semana === d);
    return `<tr data-dia="${d}">
      <th scope="row">${DIAS[d]}</th>
      <td data-rotulo="Atende?"><label class="caixa-check"><input type="checkbox" class="h-aberto" ${h.aberto ? 'checked' : ''}><span class="visualmente-oculto">Atende ${DIAS[d]}</span></label></td>
      <td data-rotulo="Abre"><input type="time" class="h-abre" value="${h.abre.slice(0, 5)}" step="300" aria-label="${DIAS[d]}: abre"></td>
      <td data-rotulo="Fecha"><input type="time" class="h-fecha" value="${h.fecha.slice(0, 5)}" step="300" aria-label="${DIAS[d]}: fecha"></td>
    </tr>`;
  }).join('');
  $('#cfg-intervalo').value = cfg.intervalo_min;
  $('#cfg-antecedencia').value = cfg.antecedencia_min;
  $('#cfg-dias').value = cfg.dias_a_frente;
  carregarBloqueios();
}

function avisar(el, texto, ok) {
  el.className = `mensagem mensagem--${ok ? 'sucesso' : 'erro'}`;
  el.textContent = texto;
  if (ok) setTimeout(() => { el.textContent = ''; }, 4000);
}

$('#form-horario').addEventListener('submit', async (e) => {
  e.preventDefault();
  const linhas = [...document.querySelectorAll('#linhas-horario tr')].map((tr) => ({
    dia_semana: Number(tr.dataset.dia),
    aberto: tr.querySelector('.h-aberto').checked,
    abre: tr.querySelector('.h-abre').value,
    fecha: tr.querySelector('.h-fecha').value,
  }));
  const ruim = linhas.find((l) => l.aberto && (!l.abre || !l.fecha || l.fecha <= l.abre));
  if (ruim) return avisar($('#msg-horario'), `${DIAS[ruim.dia_semana]}: a hora de fechar precisa ser depois da de abrir.`, false);

  const r1 = await sb.from('horario_funcionamento').upsert(linhas);
  const r2 = await sb.from('configuracoes').update({
    intervalo_min: Number($('#cfg-intervalo').value),
    antecedencia_min: Number($('#cfg-antecedencia').value),
    dias_a_frente: Number($('#cfg-dias').value),
  }).eq('id', 1);
  const erro = r1.error || r2.error;
  avisar($('#msg-horario'), erro ? traduz(erro) : 'Horários salvos.', !erro);
});

async function carregarBloqueios() {
  const { data } = await sb.from('bloqueios').select('*').gte('data', util.hojeISO()).order('data').order('inicio');
  $('#lista-bloqueios').innerHTML = (data || []).map((b) => `
    <li class="ag" style="grid-template-columns:1fr auto;border-left-color:var(--destaque)">
      <div><strong>${util.esc(util.dataLonga(b.data))}</strong>
        <p class="ag__info">${b.inicio ? `Das ${b.inicio.slice(0, 5)} às ${b.fim.slice(0, 5)}` : 'O dia todo'}${b.motivo ? ' · ' + util.esc(b.motivo) : ''}</p></div>
      <button class="botao botao--discreto" type="button" data-remover="${b.id}">Remover</button>
    </li>`).join('');
}

// Quantos agendamentos confirmados caem dentro de um bloqueio novo.
async function marcadosNoBloqueio(b) {
  const de = b.inicio ? `${b.data}T${b.inicio}:00-03:00` : inicioDoDia(b.data);
  const ate = b.fim ? `${b.data}T${b.fim}:00-03:00` : inicioDoDia(util.somaDias(b.data, 1));
  const { data } = await sb.from('agendamentos').select('id').eq('status', 'confirmado').lt('inicio', ate).gt('fim', de);
  return data?.length || 0;
}

$('#bl-dia-todo').addEventListener('change', (e) => mostrar($('#bl-horas'), !e.target.checked));
$('#form-bloqueio').addEventListener('submit', async (e) => {
  e.preventDefault();
  const diaTodo = $('#bl-dia-todo').checked;
  const novo = {
    data: $('#bl-data').value,
    motivo: $('#bl-motivo').value.trim(),
    inicio: diaTodo ? null : $('#bl-inicio').value,
    fim: diaTodo ? null : $('#bl-fim').value,
  };
  if (!novo.data) return avisar($('#msg-bloqueio'), 'Escolha o dia.', false);
  if (!diaTodo && (!novo.inicio || !novo.fim || novo.fim <= novo.inicio)) {
    return avisar($('#msg-bloqueio'), 'Confira as horas: o fim precisa ser depois do início.', false);
  }
  const { error } = await sb.from('bloqueios').insert(novo);
  const jaMarcados = error ? 0 : await marcadosNoBloqueio(novo);
  avisar($('#msg-bloqueio'), error ? traduz(error)
    : jaMarcados ? `Bloqueado, mas ${jaMarcados === 1 ? 'há 1 horário já marcado' : `há ${jaMarcados} horários já marcados`} nesse período. Veja na Agenda se precisa cancelar.`
    : 'Bloqueado.', !error && !jaMarcados);
  if (!error) { e.target.reset(); mostrar($('#bl-horas'), false); carregarBloqueios(); }
});
$('#lista-bloqueios').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-remover]');
  if (!b) return;
  await sb.from('bloqueios').delete().eq('id', b.dataset.remover);
  carregarBloqueios();
});

// =================== Serviços e preços ===================
function desenharPrecos() {
  const linha = (x, tabela) => `
    <tr data-id="${x.id}" data-tabela="${tabela}">
      <th scope="row">${x.especie === 'cao' ? 'Cão' : 'Gato'} · <input type="text" class="p-nome" value="${util.esc(x.nome)}" aria-label="Nome"></th>
      <td data-rotulo="Descrição"><input type="text" class="p-desc" value="${util.esc(x.descricao)}" aria-label="Descrição" style="min-width:16rem"></td>
      <td data-rotulo="Preço (R$)"><input type="number" class="p-preco" value="${Number(x.preco).toFixed(2)}" min="0" step="0.01" aria-label="Preço"></td>
      <td data-rotulo="Duração (min)"><input type="number" class="p-dur" value="${x.duracao_min}" min="${tabela === 'servicos' ? 15 : 0}" step="5" aria-label="Duração em minutos"></td>
      <td data-rotulo="No site?"><label class="caixa-check"><input type="checkbox" class="p-ativo" ${x.ativo ? 'checked' : ''}><span class="visualmente-oculto">Aparece no site</span></label></td>
      <td class="td-acao"><button class="botao botao--secundario botao--pequeno" type="button" data-salvar>Salvar</button></td>
    </tr>`;
  $('#linhas-precos').innerHTML =
    catalogo.servicos.map((s) => linha(s, 'servicos')).join('') +
    catalogo.adicionais.map((a) => linha(a, 'adicionais')).join('');
}

$('#linhas-precos').addEventListener('click', async (e) => {
  if (!e.target.matches('[data-salvar]')) return;
  const tr = e.target.closest('tr');
  const dados = {
    nome: tr.querySelector('.p-nome').value.trim(),
    descricao: tr.querySelector('.p-desc').value.trim(),
    preco: Number(tr.querySelector('.p-preco').value),
    duracao_min: Number(tr.querySelector('.p-dur').value),
    ativo: tr.querySelector('.p-ativo').checked,
  };
  if (!dados.nome) return avisar($('#msg-precos'), 'O nome não pode ficar vazio.', false);
  const { error } = await sb.from(tr.dataset.tabela).update(dados).eq('id', tr.dataset.id);
  avisar($('#msg-precos'), error ? traduz(error) : `${dados.nome}: salvo.`, !error);
  if (!error) await carregarCatalogo();
});

// Chave Pix que o cliente vê ao escolher pagar com Pix.
async function carregarPix() {
  const { data } = await sb.from('configuracoes').select('chave_pix').eq('id', 1).single();
  if (data) $('#pix-chave').value = data.chave_pix;
}
// Telefone digitado sem parênteses vira (31) 91234-5678, para o botão de copiar
// mandar a chave como os bancos esperam. CPF tem os mesmos 11 números, mas os
// dois últimos seguem uma conta: se ela fecha, fica como está.
function arrumarChave(chave) {
  const n = chave.replace(/^\+55/, '').replace(/\D/g, '');
  if (!/^[\d\s()+-]+$/.test(chave) || !/^[1-9]\d9\d{8}$/.test(n)) return chave;
  const digito = (t) => { let s = 0; for (let i = 0; i < t; i++) s += n[i] * (t + 1 - i); return String(((s * 10) % 11) % 10); };
  const ehCpf = digito(9) === n[9] && digito(10) === n[10];
  return ehCpf && !/[(+]/.test(chave) ? chave : `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
}
$('#form-pix').addEventListener('submit', async (e) => {
  e.preventDefault();
  const campo = $('#pix-chave');
  campo.value = arrumarChave(campo.value.trim());
  const { error } = await sb.from('configuracoes').update({ chave_pix: campo.value }).eq('id', 1);
  avisar($('#msg-pix'), error ? traduz(error) : 'Chave Pix salva. Já aparece no site (pode levar até 1 minuto).', !error);
});

// Novo serviço: o código (id) é criado a partir da espécie e do nome,
// ex.: "cao_hidratacao". Só letras e "_", como o resto do site espera.
function novoId(especie, nome) {
  const base = `${especie}_${nome}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 34);
  const usados = new Set([...catalogo.servicos, ...catalogo.adicionais].map((x) => x.id));
  let id = base;
  for (const letra of 'bcdefghijklmnopqrstuvwxyz') { if (!usados.has(id)) break; id = `${base}_${letra}`; }
  return id;
}

$('#form-servico').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#msg-servico');
  const especie = $('#s-especie').value;
  const nome = $('#s-nome').value.trim();
  const preco = Number($('#s-preco').value);
  const dur = Number($('#s-dur').value);
  if (nome.length < 2) return avisar(msg, 'Dê um nome para o serviço.', false);
  if ($('#s-preco').value === '' || !(preco >= 0)) return avisar(msg, 'Informe o preço.', false);
  if (!(dur >= 15 && dur <= 480)) return avisar(msg, 'A duração precisa ficar entre 15 e 480 minutos.', false);
  const repetido = catalogo.servicos.find((s) => s.especie === especie && s.nome.toLowerCase() === nome.toLowerCase());
  if (repetido) return avisar(msg, 'Já existe um serviço com esse nome. Edite o preço ou o tempo na tabela acima.', false);

  $('#s-salvar').disabled = true;
  const ordem = Math.max(0, ...catalogo.servicos.map((s) => s.ordem || 0)) + 1;
  const { error } = await sb.from('servicos').insert({
    id: novoId(especie, nome), especie, nome, descricao: $('#s-desc').value.trim(),
    preco, duracao_min: Math.round(dur), ordem, ativo: true,
  });
  $('#s-salvar').disabled = false;
  if (error) return avisar(msg, traduz(error), false);
  e.target.reset();
  await carregarCatalogo();
  desenharPrecos();
  avisar(msg, `${nome} adicionado. Já aparece no site (pode levar até 1 minuto).`, true);
});

iniciar();
