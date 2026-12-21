// Funções de apoio usadas pelas funções do Netlify (a "API" do site).
// As chaves ficam nas variáveis de ambiente do Netlify, nunca no navegador.
import { enviarEmail, LOJA } from './email.mjs';

const FUSO = 'America/Sao_Paulo';

function env(nome) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ${nome} não configurada no Netlify`);
  return valor;
}

// Chama o banco (Supabase) com a chave secreta.
// prefer: 'return=representation' faz o PATCH devolver as linhas alteradas.
export async function supabase(caminho, { method = 'GET', body, prefer } = {}) {
  const chave = env('SUPABASE_SERVICE_KEY');
  const headers = { apikey: chave, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  // Chaves antigas (JWT) também precisam ir no Authorization.
  if (chave.startsWith('eyJ')) headers.Authorization = `Bearer ${chave}`;

  const resp = await fetch(`${env('SUPABASE_URL')}/rest/v1/${caminho}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const texto = await resp.text();
  const dados = texto ? JSON.parse(texto) : null;
  if (!resp.ok) {
    const erro = new Error(dados?.message || `Erro ${resp.status} no banco`);
    erro.codigo = dados?.message;
    throw erro;
  }
  return dados;
}

export function json(dados, status = 200, extras = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extras },
  });
}

export function erro(mensagem, status = 400) {
  return json({ erro: mensagem }, status);
}

export const reais = (v) =>
  Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function dataHora(iso) {
  const d = new Date(iso);
  const data = d.toLocaleDateString('pt-BR', {
    timeZone: FUSO, weekday: 'long', day: '2-digit', month: '2-digit',
  });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
  return { data, hora };
}

export function telefoneBonito(t) {
  const n = String(t).replace(/^55(?=\d{10,11}$)/, '');
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return t;
}

// Quem está logado? Confere o token da sessão com o próprio Supabase.
// Devolve { id, email } ou null.
export async function usuarioLogado(req) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token || token.length > 4096) return null;
  try {
    const resp = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, {
      headers: { apikey: env('SUPABASE_SERVICE_KEY'), Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) return null;
    const u = await resp.json();
    return u?.id && u?.email ? { id: u.id, email: u.email } : null;
  } catch (e) {
    console.error('Falha ao conferir login', e.message);
    return null;
  }
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const servicoDe = (ag) => (ag.adicional_nome ? `${ag.servico_nome} + ${ag.adicional_nome}` : ag.servico_nome);
const site = () => process.env.URL || '';

function linhas(pares) {
  return `<table style="border-collapse:collapse">${pares
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#5E4F80;vertical-align:top">${k}</td><td>${v}</td></tr>`)
    .join('')}</table>`;
}

function moldura(titulo, cor, corpo) {
  return `
  <div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#24104F;max-width:520px">
    <p style="margin:0 0 4px;font-weight:bold;color:#5B2BD0">${LOJA.nome}</p>
    <h2 style="margin:0 0 12px;color:${cor}">${titulo}</h2>
    ${corpo}
  </div>`;
}

// Aviso para a dona (novo agendamento ou cancelamento). Se falhar, o
// agendamento continua valendo: o aviso também aparece no painel.
export async function avisarDona(tipo, ag) {
  const para = process.env.EMAIL_AVISOS;
  if (!para) { console.warn('Aviso por e-mail desligado: falta EMAIL_AVISOS'); return false; }
  const { data, hora } = dataHora(ag.inicio);
  const titulo = tipo === 'novo' ? 'Novo agendamento' : 'Agendamento cancelado';
  const tel = String(ag.telefone);
  const wa = `https://wa.me/${tel.startsWith('55') ? tel : '55' + tel}`;

  const html = moldura(titulo, tipo === 'novo' ? '#1E7A4C' : '#B3261E', `
    <p style="margin:0 0 16px"><strong>${esc(data)}, às ${esc(hora)}</strong></p>
    ${linhas([
      ['Serviço', esc(servicoDe(ag))],
      ['Valor', esc(reais(ag.preco_total))],
      ['Pet', esc(ag.nome_pet)],
      ['Tutor', esc(ag.nome_cliente)],
      ['WhatsApp', `<a href="${wa}">${esc(telefoneBonito(tel))}</a>`],
      ['E-mail', esc(ag.email)],
      ['Observação', esc(ag.observacao)],
    ])}
    <p style="margin:20px 0 0"><a href="${site()}/painel/" style="color:#5B2BD0">Abrir o painel</a></p>`);

  return enviarEmail({ para, assunto: `${titulo}: ${ag.nome_pet}, ${data} às ${hora}`, html });
}

// E-mail para o cliente: 'confirmacao' (logo ao agendar) ou 'lembrete'.
export async function avisarCliente(tipo, ag) {
  if (!ag.email) return false;
  const { data, hora } = dataHora(ag.inicio);
  const primeiroNome = String(ag.nome_cliente).split(' ')[0];
  const lembrete = tipo === 'lembrete';
  const titulo = lembrete ? `Lembrete: ${ag.nome_pet} tem horário marcado` : 'Agendamento confirmado';
  const abertura = lembrete
    ? `Oi, ${esc(primeiroNome)}! Passando para lembrar do horário do ${esc(ag.nome_pet)}:`
    : `Oi, ${esc(primeiroNome)}! O horário do ${esc(ag.nome_pet)} está confirmado.`;

  const html = moldura(titulo, '#24104F', `
    <p style="margin:0 0 16px">${abertura}</p>
    <p style="margin:0 0 16px;font-size:18px"><strong>${esc(data)}, às ${esc(hora)}</strong></p>
    ${linhas([
      ['Serviço', esc(servicoDe(ag))],
      ['Valor', esc(reais(ag.preco_total))],
      ['Onde', esc(LOJA.endereco)],
    ])}
    <p style="margin:20px 0 8px">Não vai conseguir ir? Desmarque para liberar o horário:</p>
    <p style="margin:0 0 20px"><a href="${site()}/cancelar/?t=${ag.token_cancelamento}" style="color:#5B2BD0">Cancelar este agendamento</a>
      &nbsp;·&nbsp; <a href="${site()}/conta/" style="color:#5B2BD0">Minha conta</a></p>
    <p style="margin:0;color:#5E4F80;font-size:14px">Dúvidas? Fale com a gente no
      <a href="https://wa.me/${LOJA.whatsapp}" style="color:#5B2BD0">WhatsApp</a>.</p>`);

  return enviarEmail({ para: ag.email, assunto: `${titulo}: ${data} às ${hora}`, html });
}
