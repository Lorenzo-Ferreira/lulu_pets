// Página /agendar: passo a passo para marcar um horário.
// Precisa estar logado: nome, WhatsApp e e-mail vêm da conta do cliente.
import { configurado, sessaoAtual, apiLogado, linkEntrar } from './sessao.js?v=20261222b';

(async function () {
  const $ = (s) => document.querySelector(s);
  const estado = { especie: null, servico: null, adicional: null, data: null, hora: null, pagamento: null };
  let cat, conta;

  const erroGeral = $('#erro-geral');
  const aqui = location.pathname + location.search;

  if (!configurado || !(await sessaoAtual())) {
    $('#link-entrar').href = linkEntrar(aqui);
    $('#link-criar').href = `${linkEntrar(aqui)}&modo=criar`;
    $('#tela-entrar').classList.remove('escondido');
    return;
  }

  try {
    [cat, conta] = await Promise.all([util.api('/api/catalogo'), apiLogado('/api/conta')]);
  } catch (e) {
    if (/sessão/.test(e.message)) { location.replace(linkEntrar(aqui)); return; }
    erroGeral.textContent = 'Não conseguimos carregar a agenda agora. Tente de novo em instantes ou chame no WhatsApp.';
    return;
  }
  // Primeiro acesso: completa o cadastro e volta para cá.
  if (!conta.perfil) { location.replace(`/conta/?volta=${encodeURIComponent(aqui)}`); return; }

  const tel = String(conta.perfil.telefone);
  $('#p-nome').textContent = conta.perfil.nome;
  $('#p-tel').textContent = `(${tel.slice(0, 2)}) ${tel.slice(2, -4)}-${tel.slice(-4)}`;
  $('#p-email').textContent = conta.email;
  $('#p-editar').href = `/conta/?editar=1&volta=${encodeURIComponent(aqui)}`;
  $('#pet').value = conta.perfil.nome_pet || '';
  $('#grade').classList.remove('escondido');

  const servicoAtual = () => cat.servicos.find((s) => s.id === estado.servico);
  const adicionalDisponivel = () => cat.adicionais.find((a) => a.especie === estado.especie);
  const adicionalAtual = () => cat.adicionais.find((a) => a.id === estado.adicional);
  // Etapas ainda não liberadas ficam "inertes": nem o mouse nem o Tab chegam nelas.
  const habilitar = (id, sim) => { $(id).inert = !sim; };

  // ---------- 1. Espécie ----------
  document.querySelectorAll('input[name="especie"]').forEach((r) =>
    r.addEventListener('change', () => {
      estado.especie = r.value;
      estado.servico = null; estado.adicional = null; estado.hora = null;
      desenharServicos();
      carregarHoras(); // sem serviço escolhido, limpa os horários da espécie anterior
      resumo();
    }));

  // ---------- 2. Serviço + adicional ----------
  function desenharServicos() {
    const lista = cat.servicos.filter((s) => s.especie === estado.especie);
    $('#lista-servicos').innerHTML = lista.length
      ? lista.map((s) => `
        <label class="chip"><input type="radio" name="servico" value="${s.id}">
          <span>${util.esc(s.nome)} · ${util.reais(s.preco)}
          <small>${util.esc(s.descricao || '')} Leva cerca de ${util.duracao(s.duracao_min)}.</small></span>
        </label>`).join('')
      : '<p class="vazio">Nenhum serviço disponível para esse pet no momento.</p>';
    habilitar('#etapa-servico', true);

    const extra = adicionalDisponivel();
    const caixa = $('#caixa-adicional');
    if (extra) {
      caixa.innerHTML = `
        <label class="caixa-check"><input type="checkbox" id="adicional" value="${extra.id}">
          <span><strong>${util.esc(extra.nome)} · + ${util.reais(extra.preco)}</strong><br>
          <span style="color:var(--texto-suave);font-size:.9375rem">${util.esc(extra.descricao)}</span></span>
        </label>`;
      caixa.classList.remove('escondido');
      $('#adicional').addEventListener('change', (e) => {
        estado.adicional = e.target.checked ? extra.id : null;
        estado.hora = null;
        carregarHoras();
        resumo();
      });
    } else {
      caixa.classList.add('escondido');
      caixa.innerHTML = '';
    }

    document.querySelectorAll('input[name="servico"]').forEach((r) =>
      r.addEventListener('change', () => {
        estado.servico = r.value;
        estado.hora = null;
        // O adicional só vale para alguns serviços (ex.: o "Banho e tosa"
        // de cão já inclui as unhas).
        const box = $('#adicional');
        if (box) {
          const extra = adicionalDisponivel();
          const vale = !extra.servicos || extra.servicos.includes(estado.servico);
          box.disabled = !vale;
          if (!vale) { box.checked = false; estado.adicional = null; }
          box.closest('label').style.opacity = vale ? '' : '.5';
        }
        habilitar('#etapa-dia', true);
        carregarHoras();
        resumo();
      }));
  }

  // Veio de um botão "Agendar" de um serviço? Já deixa escolhido.
  function preSelecionar() {
    const id = new URLSearchParams(location.search).get('servico');
    const s = cat.servicos.find((x) => x.id === id);
    if (!s) return;
    const r = document.querySelector(`input[name="especie"][value="${s.especie}"]`);
    r.checked = true; r.dispatchEvent(new Event('change'));
    const rs = document.querySelector(`input[name="servico"][value="${s.id}"]`);
    if (rs) { rs.checked = true; rs.dispatchEvent(new Event('change')); }
  }

  // ---------- 3. Dias ----------
  const abertos = new Set(cat.horario.filter((h) => h.aberto).map((h) => h.dia_semana));
  const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const hoje = util.hojeISO();
  const dias = [];
  for (let i = 0; i <= cat.dias_a_frente; i++) {
    const iso = util.somaDias(hoje, i);
    if (abertos.has(util.diaSemana(iso))) dias.push(iso);
  }
  $('#lista-dias').innerHTML = dias.map((iso) => {
    const [, m, d] = iso.split('-');
    const nome = iso === hoje ? 'hoje' : iso === util.somaDias(hoje, 1) ? 'amanhã' : SEM[util.diaSemana(iso)];
    return `<label class="chip"><input type="radio" name="dia" value="${iso}" aria-label="${util.dataLonga(iso)}">
      <span><small>${nome}</small><b>${Number(d)}</b><small>${MES[Number(m) - 1]}</small></span></label>`;
  }).join('') || '<p class="vazio">Sem dias abertos para agendamento no momento.</p>';


  document.querySelectorAll('input[name="dia"]').forEach((r) =>
    r.addEventListener('change', () => {
      estado.data = r.value;
      estado.hora = null;
      carregarHoras();
      resumo();
    }));

  // ---------- 4. Horários ----------
  let pedido = 0, enviando = false;
  function desenharHoras(html) {
    $('#lista-horas').innerHTML = html || '<p class="vazio">Escolha o serviço e o dia.</p>';
  }

  // manter = atualização automática: não pisca a lista nem perde a escolha.
  async function carregarHoras({ manter = false } = {}) {
    const meu = ++pedido;
    if (!manter) $('#erro-hora').textContent = '';
    if (!manter) habilitar('#etapa-dados', false);
    if (!manter) habilitar('#etapa-pagamento', false);
    if (!estado.servico || !estado.data) { habilitar('#etapa-hora', false); desenharHoras(); return; }
    habilitar('#etapa-hora', true);
    if (!manter) desenharHoras('<p class="carregando">Buscando horários livres...</p>');
    const q = new URLSearchParams({ servico: estado.servico, data: estado.data });
    if (estado.adicional) q.set('adicional', estado.adicional);
    try {
      const { horarios } = await util.api(`/api/horarios?${q}`);
      if (meu !== pedido) return; // chegou uma resposta antiga, ignora
      if (estado.hora && !horarios.includes(estado.hora)) {
        $('#erro-hora').textContent = `O horário das ${estado.hora} acabou de ser ocupado. Escolha outro.`;
        estado.hora = null;
        habilitar('#etapa-dados', false);
        habilitar('#etapa-pagamento', false);
        resumo();
      }
      if (!horarios.length) {
        desenharHoras(estado.data === hoje
          ? '<p class="vazio">Não há mais horários livres hoje. Que tal amanhã?</p>'
          : '<p class="vazio">Esse dia já está cheio. Que tal outro dia?</p>');
        return;
      }
      desenharHoras(horarios.map((h) =>
        `<label class="chip"><input type="radio" name="hora" value="${h}"${h === estado.hora ? ' checked' : ''}><span>${h}</span></label>`).join(''));
      document.querySelectorAll('input[name="hora"]').forEach((r) =>
        r.addEventListener('change', () => {
          estado.hora = r.value;
          $('#erro-hora').textContent = '';
          habilitar('#etapa-dados', true);
          habilitar('#etapa-pagamento', true);
          resumo();
        }));
    } catch (e) {
      if (meu === pedido && !manter) desenharHoras(`<p class="vazio">${util.esc(e.message)}</p>`);
    }
  }

  // Outra pessoa pode marcar enquanto esta página está aberta: a lista se
  // atualiza a cada 30 segundos e quando a pessoa volta para o app.
  const atualizarHoras = () => {
    const usando = !document.hidden && !enviando && !$('#tela-form').classList.contains('escondido');
    if (usando && estado.servico && estado.data) carregarHoras({ manter: true });
  };
  setInterval(atualizarHoras, 30_000);
  document.addEventListener('visibilitychange', atualizarHoras);

  // ---------- 6. Pagamento ----------
  const ICONES = { credito: 'cartao', debito: 'cartao', dinheiro: 'dinheiro', pix: 'qr' };
  $('#lista-pagamento').innerHTML = Object.entries(util.PAGAMENTOS).map(([id, nome]) =>
    `<label class="chip"><input type="radio" name="pagamento" value="${id}">
      <span><svg class="icone" aria-hidden="true"><use href="/img/icones.svg?v=2#${ICONES[id]}"/></svg>${nome}</span></label>`).join('');
  document.querySelectorAll('input[name="pagamento"]').forEach((r) =>
    r.addEventListener('change', () => {
      estado.pagamento = r.value;
      erroForm.textContent = '';
      resumo();
    }));

  // ---------- Resumo ----------
  function resumo() {
    const s = servicoAtual(), a = adicionalAtual();
    $('#r-servico').textContent = s
      ? `${estado.especie === 'cao' ? 'Cão' : 'Gato'} · ${s.nome}${a ? ' + ' + a.nome : ''}` : '—';
    $('#r-duracao').textContent = s ? `cerca de ${util.duracao(s.duracao_min + (a?.duracao_min || 0))}` : '—';
    $('#r-quando').textContent = estado.data
      ? `${util.dataLonga(estado.data)}${estado.hora ? ', às ' + estado.hora : ''}` : '—';
    $('#r-pagamento').textContent = util.PAGAMENTOS[estado.pagamento] || '—';
    const total = s ? Number(s.preco) + Number(a?.preco || 0) : 0;
    $('#r-total').textContent = s ? util.reais(total) : '—';
    // A chave já aparece antes da escolha; some para quem vai pagar de outro jeito.
    $('#caixa-pix').innerHTML = !estado.pagamento || estado.pagamento === 'pix' ? util.caixaPix(cat.chave_pix, total) : '';
  }

  // ---------- Enviar ----------
  const form = $('#form');
  const erroForm = $('#erro-form');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    erroForm.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));

    const pet = $('#pet');
    const falta = [];
    if (!estado.servico) falta.push('o serviço');
    if (!estado.data) falta.push('o dia');
    if (!estado.hora) falta.push('o horário');
    if (!pet.value.trim()) { falta.push('o nome do pet'); pet.setAttribute('aria-invalid', 'true'); }
    if (!estado.pagamento) falta.push('a forma de pagamento');
    if (falta.length) {
      erroForm.textContent = `Falta preencher: ${falta.join(', ')}.`;
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    const botao = $('#botao-enviar');
    botao.disabled = true;
    enviando = true;
    botao.textContent = 'Agendando...';
    try {
      const r = await apiLogado('/api/agendar', {
        method: 'POST',
        body: JSON.stringify({
          servico: estado.servico, adicional: estado.adicional,
          data: estado.data, hora: estado.hora,
          pet: pet.value, pagamento: estado.pagamento,
          observacao: $('#observacao').value, site: $('#site').value,
        }),
      });
      mostrarConfirmacao(r);
    } catch (e) {
      if (/Entre na sua conta/.test(e.message)) { location.replace(linkEntrar(aqui)); return; }
      erroForm.textContent = e.message;
      if (/ocupado/.test(e.message)) { estado.hora = null; carregarHoras(); resumo(); }
    } finally {
      botao.disabled = false;
      enviando = false;
      botao.textContent = 'Confirmar agendamento';
    }
  });

  function mostrarConfirmacao(r) {
    const quando = `${util.dataLonga(util.dataDe(r.inicio))}, às ${util.horaDe(r.inicio)}`;
    $('#ok-frase').textContent = `${r.nome_pet} está com horário marcado: ${quando}.`;
    $('#ok-dados').innerHTML = `
      <dt>Serviço</dt><dd>${util.esc(r.servico)}</dd>
      <dt>Quando</dt><dd>${util.esc(quando)}</dd>
      <dt>Valor</dt><dd>${util.reais(r.preco_total)}</dd>
      <dt>Pagamento</dt><dd>${util.PAGAMENTOS[r.pagamento]}</dd>
      <dt>Onde</dt><dd>${util.esc(window.LULU.endereco)}</dd>`;
    $('#ok-pix').innerHTML = r.pagamento === 'pix' ? util.caixaPix(cat.chave_pix, r.preco_total) : '';
    $('#ok-email').textContent = r.email;
    $('#ok-whats').href = util.linkWhats(
      `Olá! Agendei pelo site: ${r.servico} para o ${r.nome_pet}, ${quando}. Pagamento: ${util.PAGAMENTOS[r.pagamento]}.`);
    $('#tela-form').classList.add('escondido');
    const ok = $('#tela-ok');
    ok.classList.remove('escondido');
    ok.focus();
    window.scrollTo(0, 0);
  }
  resumo();
  preSelecionar();
})();
