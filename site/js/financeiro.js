// Aba Financeiro do painel: atendimentos feitos, quanto entrou, quanto saiu.
// As contas são feitas no banco (resumo_financeiro e financeiro_por_mes, em
// supabase/schema.sql); aqui só se mostra o resultado e se anotam os gastos.
const $ = (s) => document.querySelector(s);

const CATEGORIAS = {
  shampoo: 'Shampoo',
  condicionador: 'Condicionador',
  perfume: 'Perfume',
  escovas: 'Escovas',
  secador: 'Secador',
  maquinas: 'Máquinas de tosa',
  cortador_unhas: 'Cortador de unhas',
  outro_equipamento: 'Outro equipamento',
  outros: 'Outros gastos',
};

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const atendimentos = (n) => plural(n, 'atendimento', 'atendimentos');
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const formatar = (iso, opcoes) => new Date(iso + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', ...opcoes });

// ---------- Períodos ----------
function intervalo(tipo, dia) {
  if (tipo === 'dia') return { de: dia, ate: dia };
  if (tipo === 'semana') {
    const de = util.somaDias(dia, -((util.diaSemana(dia) + 6) % 7)); // segunda-feira
    return { de, ate: util.somaDias(de, 6) };
  }
  const de = dia.slice(0, 8) + '01';
  return { de, ate: util.somaDias(proximoMes(de), -1) };
}
const proximoMes = (primeiro) => util.somaDias(primeiro, 31).slice(0, 8) + '01';

function titulo(tipo, { de, ate }) {
  if (tipo === 'dia') return maiuscula(formatar(de, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  if (tipo === 'mes') return maiuscula(formatar(de, { month: 'long', year: 'numeric' }));
  return `${formatar(de, { day: '2-digit', month: '2-digit' })} a ${formatar(ate, { day: '2-digit', month: '2-digit' })}`;
}

// Aceita "35", "35,90", "35.90" e "1.234,56".
export function lerValor(texto) {
  let t = String(texto).replace(/[R$\s]/g, '');
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

// Máscara de dinheiro: os números entram pelos centavos, como em app de banco.
// Digitar 5500 mostra 55,00; 123456 mostra 1.234,56.
export function mascaraDinheiro(texto) {
  const n = String(texto).replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);
  return n ? (Number(n) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
}

// Barra deitada com nome e valor escritos (a cor nunca é a única pista).
const barra = (nome, valorTexto, parte, cor, detalhe = '') => `
  <li class="barra-h">
    <span class="barra-h__nome">${util.esc(nome)}${detalhe ? ` <small>${util.esc(detalhe)}</small>` : ''}</span>
    <strong>${util.esc(valorTexto)}</strong>
    <span class="barra-h__trilho"><span style="width:${parte > 0 ? Math.max(parte * 100, 1.5) : 0}%;background:var(--${cor})"></span></span>
  </li>`;

export function iniciarFinanceiro(sb, traduz) {
  let tipo = 'mes';
  let dia = util.hojeISO();
  let pedidoAtual = 0;
  let gastos = [];
  let editando = null;

  const resumo = async ({ de, ate }) => {
    const { data, error } = await sb.rpc('resumo_financeiro', { p_de: de, p_ate: ate });
    if (error) throw error;
    return data;
  };
  const falhou = (e) => { $('#erro-financeiro').textContent = `Não deu para carregar agora. ${traduz(e)}`; };

  // ---------- Hoje, esta semana, este mês ----------
  async function desenharPlacar() {
    const hoje = util.hojeISO();
    const dados = await Promise.all(['dia', 'semana', 'mes'].map((t) => resumo(intervalo(t, hoje))));
    $('#placar').innerHTML = ['Hoje', 'Esta semana', 'Este mês'].map((nome, i) => {
      const d = dados[i];
      return `<div class="placar__item">
        <dt>${nome}</dt>
        <dd class="placar__qtd">${d.atendimentos}<span> ${d.atendimentos === 1 ? 'atendimento' : 'atendimentos'}</span></dd>
        <dd class="placar__valor">${util.reais(d.entrou)}</dd>
        <dd class="placar__resto">${d.marcados ? `Ainda ${d.marcados === 1 ? 'falta' : 'faltam'} ${d.marcados} (${util.reais(d.marcados_valor)})` : 'Nada mais marcado'}</dd>
      </div>`;
    }).join('');
  }

  // ---------- Período escolhido ----------
  async function desenharPeriodo() {
    const pedido = ++pedidoAtual;
    const per = intervalo(tipo, dia);
    $('#per-titulo').textContent = titulo(tipo, per);
    $('#per-seguinte').disabled = per.ate >= util.hojeISO();
    const [r, lista] = await Promise.all([
      resumo(per),
      sb.from('gastos').select('*').gte('data', per.de).lte('data', per.ate).order('data', { ascending: false }).order('id', { ascending: false }),
    ]);
    if (pedido !== pedidoAtual) return; // já trocaram de período
    if (lista.error) throw lista.error;
    gastos = lista.data;
    desenharSaldo(r);
    desenharRanking(r);
    desenharGastos(r);
  }

  function desenharSaldo(r) {
    const entrou = Number(r.entrou), gastou = Number(r.gastou), sobra = entrou - gastou;
    const maior = Math.max(entrou, gastou, 1);
    const extras = [
      r.marcados ? `Ainda marcado neste período: ${atendimentos(r.marcados)} (${util.reais(r.marcados_valor)}).` : '',
      r.faltas ? `${plural(r.faltas, 'cliente não veio', 'clientes não vieram')}.` : '',
    ].filter(Boolean).join(' ');
    $('#saldo').innerHTML = `
      <p class="saldo"><span>${sobra < 0 ? 'Gastou a mais' : 'Sobrou'}</span><strong>${util.reais(Math.abs(sobra))}</strong></p>
      <ul class="barras-h">
        ${barra('Entrou', util.reais(entrou), entrou / maior, 'roxo', atendimentos(r.atendimentos))}
        ${barra('Gastou', util.reais(gastou), gastou / maior, 'laranja')}
      </ul>
      ${extras ? `<p class="dica-painel">${extras}</p>` : ''}`;
  }

  function desenharRanking(r) {
    const maior = r.servicos[0]?.qtd || 1;
    $('#ranking').innerHTML = r.servicos.length
      ? `<ul class="barras-h">${r.servicos.map((s) => barra(s.nome, `${s.qtd}`, s.qtd / maior, 'turquesa', util.reais(s.valor))).join('')}</ul>`
      : '<p class="vazio">Nenhum atendimento feito neste período.</p>';
  }

  function desenharGastos(r) {
    const total = Number(r.gastou);
    $('#gastos-categorias').innerHTML = r.categorias.length > 1
      ? `<ul class="barras-h barras-h--gastos">${r.categorias.map((c) =>
        barra(CATEGORIAS[c.categoria] || c.categoria, util.reais(c.valor), c.valor / total, 'laranja')).join('')}</ul>` : '';
    $('#lista-gastos').innerHTML = gastos.length ? gastos.map((g) => `
      <li>
        <div><strong>${util.esc(CATEGORIAS[g.categoria] || g.categoria)}</strong>
          <p>${formatar(g.data, { day: '2-digit', month: '2-digit' })}${g.descricao ? ' · ' + util.esc(g.descricao) : ''}</p></div>
        <strong class="gastos__valor">${util.reais(g.valor)}</strong>
        <div class="gastos__acoes">
          <button class="botao botao--discreto" type="button" data-editar="${g.id}">Editar</button>
          <button class="botao botao--discreto" type="button" data-apagar="${g.id}">Apagar</button>
        </div>
      </li>`).join('') : '<li class="vazio">Nenhum gasto anotado neste período.</li>';
  }

  // ---------- Mês a mês ----------
  async function desenharMeses() {
    const { data, error } = await sb.rpc('financeiro_por_mes', { p_ate: util.hojeISO(), p_meses: 6 });
    if (error) throw error;
    const meses = data.map((m) => ({ ...m, entrou: Number(m.entrou), gastou: Number(m.gastou) }));
    const nomeMes = (m, curto) => maiuscula(formatar(m.mes, { month: curto ? 'short' : 'long' }).replace('.', ''));
    const teto = arredondarTeto(Math.max(...meses.map((m) => Math.max(m.entrou, m.gastou))));
    const eixo = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

    $('#meses').innerHTML = `
      <p class="legenda"><span><i style="background:var(--roxo)"></i>Entrou</span><span><i style="background:var(--laranja)"></i>Gastou</span></p>
      <div class="colunas">
        <div class="colunas__eixo" aria-hidden="true"><span>R$ ${eixo(teto)}</span><span>${eixo(teto / 2)}</span><span>0</span></div>
        <div class="colunas__meses">
          ${meses.map((m, i) => `
            <button type="button" data-mes="${i}" aria-label="${nomeMes(m)}: entrou ${util.reais(m.entrou)}, gastou ${util.reais(m.gastou)}">
              <span class="colunas__par"><i style="height:${(m.entrou / teto) * 100}%;background:var(--roxo)"></i><i style="height:${(m.gastou / teto) * 100}%;background:var(--laranja)"></i></span>
              <span class="colunas__nome">${nomeMes(m, true)}</span>
            </button>`).join('')}
        </div>
      </div>
      <p class="colunas__leitura" id="mes-leitura" aria-live="polite"></p>
      <details class="fin-tabela"><summary>Ver em tabela</summary>
        <table><thead><tr><th>Mês</th><th>Feitos</th><th>Entrou</th><th>Gastou</th></tr></thead>
        <tbody>${meses.map((m) => `<tr><th scope="row">${nomeMes(m, true)}</th><td>${m.atendimentos}</td><td>${util.reais(m.entrou)}</td><td>${util.reais(m.gastou)}</td></tr>`).join('')}</tbody></table>
      </details>`;

    const botoes = [...document.querySelectorAll('[data-mes]')];
    const ler = (i) => {
      const m = meses[i], sobra = m.entrou - m.gastou;
      botoes.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
      $('#mes-leitura').innerHTML = `<strong>${nomeMes(m)}</strong>: ${atendimentos(m.atendimentos)}, entrou ${util.reais(m.entrou)}, gastou ${util.reais(m.gastou)}. ${sobra < 0 ? 'Gastou a mais' : 'Sobrou'} <strong>${util.reais(Math.abs(sobra))}</strong>.`;
    };
    botoes.forEach((b, i) => {
      b.addEventListener('click', () => ler(i));
      b.addEventListener('mouseenter', () => ler(i));
    });
    ler(meses.length - 1);
  }

  // ---------- Tela inteira ----------
  async function abrir() {
    $('#erro-financeiro').textContent = '';
    try { await Promise.all([desenharPlacar(), desenharPeriodo(), desenharMeses()]); } catch (e) { falhou(e); }
  }
  const trocarPeriodo = () => { $('#erro-financeiro').textContent = ''; desenharPeriodo().catch(falhou); };

  document.querySelectorAll('[name="periodo"]').forEach((r) => r.addEventListener('change', () => {
    tipo = r.value; dia = util.hojeISO(); trocarPeriodo();
  }));
  $('#per-anterior').addEventListener('click', () => { dia = util.somaDias(intervalo(tipo, dia).de, -1); trocarPeriodo(); });
  $('#per-seguinte').addEventListener('click', () => { dia = util.somaDias(intervalo(tipo, dia).ate, 1); trocarPeriodo(); });

  // ---------- Anotar, editar e apagar gastos ----------
  const janela = $('#janela-gasto');
  $('#g-categoria').innerHTML = Object.entries(CATEGORIAS).map(([id, nome]) => `<option value="${id}">${nome}</option>`).join('');

  function abrirGasto(g = null) {
    editando = g?.id ?? null;
    $('#t-gasto').textContent = g ? 'Editar gasto' : 'Anotar gasto';
    $('#g-categoria').value = g?.categoria || 'shampoo';
    $('#g-valor').value = g ? mascaraDinheiro(Number(g.valor).toFixed(2)) : '';
    $('#g-data').value = g?.data || util.hojeISO();
    $('#g-descricao').value = g?.descricao || '';
    $('#g-erro').textContent = '';
    janela.showModal();
  }
  $('#g-valor').addEventListener('input', (e) => { e.target.value = mascaraDinheiro(e.target.value); $('#g-erro').textContent = ''; });
  $('#g-novo').addEventListener('click', () => abrirGasto());
  $('#g-fechar').addEventListener('click', () => janela.close());

  $('#form-gasto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const valor = lerValor($('#g-valor').value);
    if (!(valor > 0)) { $('#g-erro').textContent = 'Escreva quanto custou. Ex.: 35,90'; $('#g-valor').focus(); return; }
    if (!$('#g-data').value) { $('#g-erro').textContent = 'Escolha o dia da compra.'; return; }
    const gasto = { categoria: $('#g-categoria').value, valor, data: $('#g-data').value, descricao: $('#g-descricao').value.trim() };
    $('#g-salvar').disabled = true;
    const { error } = editando
      ? await sb.from('gastos').update(gasto).eq('id', editando)
      : await sb.from('gastos').insert(gasto);
    $('#g-salvar').disabled = false;
    if (error) { $('#g-erro').textContent = traduz(error); return; }
    janela.close();
    // Gasto de outro período? Mostra o período dele, para ela ver que entrou.
    const per = intervalo(tipo, dia);
    if (gasto.data < per.de || gasto.data > per.ate) dia = gasto.data;
    abrir();
  });

  // Apagar pede um segundo toque para confirmar.
  $('#lista-gastos').addEventListener('click', async (e) => {
    const editar = e.target.closest('[data-editar]');
    if (editar) return abrirGasto(gastos.find((g) => String(g.id) === editar.dataset.editar));
    const b = e.target.closest('[data-apagar]');
    if (!b) return;
    if (!b.dataset.certeza) {
      b.dataset.certeza = '1';
      b.textContent = 'Apagar mesmo?';
      b.style.color = 'var(--erro)';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.certeza; b.textContent = 'Apagar'; b.style.color = ''; } }, 5000);
      return;
    }
    b.disabled = true;
    const { error } = await sb.from('gastos').delete().eq('id', b.dataset.apagar);
    await abrir();
    if (error) $('#erro-financeiro').textContent = traduz(error);
  });

  return { abrir };
}

// Topo do gráfico em número redondo: 1, 2, 4, 5 ou 10 vezes uma potência de 10.
function arredondarTeto(v) {
  if (v <= 100) return 100;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 10].map((x) => x * p).find((x) => x >= v);
}
