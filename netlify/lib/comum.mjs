// Funções de apoio usadas pelas funções do Netlify (a "API" do site).
// As chaves ficam nas variáveis de ambiente do Netlify, nunca no navegador.
import { env, supabase } from './banco.mjs';
import { enviarEmail, LOJA } from './email.mjs';
import { notificar, notificarDona } from './push.mjs';

export { supabase };

const FUSO = 'America/Sao_Paulo';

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

// Mantenha igual a util.PAGAMENTOS em site/js/comum.js.
export const PAGAMENTOS = { credito: 'Crédito', debito: 'Débito', dinheiro: 'Dinheiro', pix: 'Pix' };

// Chave Pix da loja (a dona troca no painel). Se o banco falhar, devolve
// vazio: um e-mail sem a chave é melhor do que nenhum e-mail.
export async function chavePix() {
  try {
    const [c] = await supabase('configuracoes?select=chave_pix&id=eq.1');
    return c?.chave_pix || '';
  } catch (e) {
    console.error('Falha ao buscar a chave Pix', e.message);
    return '';
  }
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const servicoDe = (ag) => (ag.adicional_nome ? `${ag.servico_nome} + ${ag.adicional_nome}` : ag.servico_nome);
const site = () => process.env.URL || '';
const diaDe = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO });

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
  const { data, hora } = dataHora(ag.inicio);
  const titulo = tipo === 'novo' ? 'Novo agendamento' : 'Agendamento cancelado';
  const [, email] = await Promise.all([
    notificarDona({
      titulo, texto: `${ag.nome_pet}, ${data} às ${hora}. ${servicoDe(ag)}.`,
      url: `/painel/?dia=${diaDe(ag.inicio)}`, tag: `dona-${ag.id}`,
    }),
    emailParaDona(tipo, titulo, ag, data, hora),
  ]);
  return email;
}

function emailParaDona(tipo, titulo, ag, data, hora) {
  const para = process.env.EMAIL_AVISOS;
  if (!para) { console.warn('Aviso por e-mail desligado: falta EMAIL_AVISOS'); return false; }
  const tel = String(ag.telefone);
  const wa = `https://wa.me/${tel.startsWith('55') ? tel : '55' + tel}`;

  const html = moldura(titulo, tipo === 'novo' ? '#1E7A4C' : '#B3261E', `
    <p style="margin:0 0 16px"><strong>${esc(data)}, às ${esc(hora)}</strong></p>
    ${linhas([
      ['Serviço', esc(servicoDe(ag))],
      ['Valor', esc(reais(ag.preco_total))],
      ['Pagamento', esc(PAGAMENTOS[ag.forma_pagamento])],
      ['Pet', esc(ag.nome_pet)],
      ['Tutor', esc(ag.nome_cliente)],
      ['WhatsApp', `<a href="${wa}">${esc(telefoneBonito(tel))}</a>`],
      ['E-mail', esc(ag.email)],
      ['Observação', esc(ag.observacao)],
    ])}
    <p style="margin:20px 0 0"><a href="${site()}/painel/" style="color:#5B2BD0">Abrir o painel</a></p>`);

  return enviarEmail({ para, assunto: `${titulo}: ${ag.nome_pet}, ${data} às ${hora}`, html });
}

// Avisa o cliente por e-mail e, se ele ativou, por notificação no celular.
//   'confirmacao' (logo ao agendar), 'lembrete' ou 'cancelado' (pela loja)
// Basta um dos dois chegar para contar como avisado: assim, se só o e-mail
// falhar, a tarefa automática não repete a notificação a cada 15 minutos.
const TEXTOS = {
  confirmacao: {
    titulo: () => 'Agendamento confirmado', cor: '#24104F',
    abertura: (ag, nome) => `Oi, ${nome}! O horário do ${ag.nome_pet} está confirmado.`,
  },
  lembrete: {
    titulo: (ag) => `Lembrete: ${ag.nome_pet} tem horário marcado`, cor: '#24104F',
    abertura: (ag, nome) => `Oi, ${nome}! Passando para lembrar do horário do ${ag.nome_pet}:`,
  },
  cancelado: {
    titulo: (ag) => `Horário do ${ag.nome_pet} foi cancelado`, cor: '#B3261E',
    abertura: (ag, nome) => `Oi, ${nome}. A LuLu Pets precisou cancelar o horário do ${ag.nome_pet}:`,
  },
};

export async function avisarCliente(tipo, ag) {
  const { data, hora } = dataHora(ag.inicio);
  const t = TEXTOS[tipo];
  const titulo = t.titulo(ag);
  const abertura = t.abertura(ag, String(ag.nome_cliente).split(' ')[0]);
  const cancelado = tipo === 'cancelado';
  const chave = !cancelado && ag.forma_pagamento === 'pix' ? await chavePix() : '';

  const html = moldura(esc(titulo), t.cor, `
    <p style="margin:0 0 16px">${esc(abertura)}</p>
    <p style="margin:0 0 16px;font-size:18px"><strong>${esc(data)}, às ${esc(hora)}</strong></p>
    ${linhas([
      ['Serviço', esc(servicoDe(ag))],
      ['Valor', cancelado ? '' : esc(reais(ag.preco_total))],
      ['Pagamento', cancelado ? '' : esc(PAGAMENTOS[ag.forma_pagamento])],
      ['Chave Pix', esc(chave)],
      ['Onde', cancelado ? '' : esc(LOJA.endereco)],
    ])}
    ${cancelado ? `
    <p style="margin:20px 0">Desculpe o transtorno. <a href="${site()}/agendar/" style="color:#5B2BD0">Escolha outro horário</a>, leva menos de um minuto.</p>` : `
    <p style="margin:20px 0 8px">Não vai conseguir ir? Desmarque para liberar o horário:</p>
    <p style="margin:0 0 20px"><a href="${site()}/cancelar/?t=${ag.token_cancelamento}" style="color:#5B2BD0">Cancelar este agendamento</a>
      &nbsp;·&nbsp; <a href="${site()}/conta/" style="color:#5B2BD0">Minha conta</a></p>`}
    <p style="margin:0;color:#5E4F80;font-size:14px">Dúvidas? Fale com a gente no
      <a href="https://wa.me/${LOJA.whatsapp}" style="color:#5B2BD0">WhatsApp</a>.</p>`);

  const [push, email] = await Promise.all([
    notificar(ag.cliente_id, {
      titulo, texto: `${data} às ${hora}. ${servicoDe(ag)}.`,
      url: cancelado ? '/agendar/' : '/conta/', tag: `cliente-${ag.id}`,
    }),
    ag.email ? enviarEmail({ para: ag.email, assunto: `${titulo}: ${data} às ${hora}`, html }) : false,
  ]);
  return push || email;
}

// A dona cancelou pelo painel: avisa o cliente uma única vez. Chamada pelo
// painel na hora e, por garantia, pela tarefa "lembretes".
// Sem id, procura todos os que ficaram pendentes.
export async function avisarCancelamentos(id) {
  const agora = new Date().toISOString();
  const pendentes = await supabase(
    `agendamentos?cancelado_pelo_painel=is.true&cancelamento_avisado_em=is.null&inicio=gt.${agora}` +
    `&or=(email.not.is.null,cliente_id.not.is.null)${id ? `&id=eq.${id}` : ''}`,
    { method: 'PATCH', body: { cancelamento_avisado_em: agora }, prefer: 'return=representation' },
  );
  let avisados = 0;
  for (const ag of pendentes) {
    if (await avisarCliente('cancelado', ag)) { avisados++; continue; }
    await supabase(`agendamentos?id=eq.${ag.id}`, { method: 'PATCH', body: { cancelamento_avisado_em: null } })
      .catch((e) => console.error('Falha ao liberar reenvio', e.message));
  }
  return { avisados, total: pendentes.length };
}

// ---------- Lembrete de 25 dias, com a cara do site ----------
// E-mail não aceita CSS moderno nem as letras do site, por isso é feito com
// tabelas, cores fixas e uma imagem pronta no topo (site/img/email/topo.png).
const DIAS_RETORNO = 25;

export async function avisarRetorno(ag) {
  const nome = String(ag.nome_cliente).split(' ')[0];
  const dias = DIAS_RETORNO * ag.retorno_avisos;
  const agendar = `${site()}/agendar/${ag.servico_id ? `?servico=${encodeURIComponent(ag.servico_id)}` : ''}`;
  const parar = `${site()}/parar-lembretes/?t=${ag.token_cancelamento}`;
  const titulo = `${ag.nome_pet} já está com saudade do banho`;
  const fonte = "font-family:Rubik,'Trebuchet MS',Verdana,Arial,sans-serif";
  const gorda = "font-family:'Arial Rounded MT Bold','Trebuchet MS',Verdana,Arial,sans-serif";

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(titulo)}</title></head>
<body style="margin:0;padding:0;background:#F3EDFF">
<div style="display:none;max-height:0;overflow:hidden">Já faz ${dias} dias desde a última visita. Bora marcar o próximo horário?</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F3EDFF"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="max-width:560px;border-radius:32px;overflow:hidden">
    <tr><td bgcolor="#5B2BD0" style="font-size:0;line-height:0"><img src="${site()}/img/email/topo.png" width="560" alt="LuLu Pets" style="display:block;width:100%;height:auto;border:0;color:#FFFFFF;${gorda};font-size:32px;line-height:80px;text-align:center"></td></tr>
    <tr><td align="center" style="padding:12px 28px 0;color:#24104F;${gorda};font-size:30px;line-height:1.15;font-weight:bold">${esc(titulo)}</td></tr>
    <tr><td align="center" style="padding:16px 28px 0;color:#24104F;${fonte};font-size:17px;line-height:1.55">
      Oi, ${esc(nome)}! Já faz <strong>${dias} dias</strong> desde a última visita à LuLu Pets. Que tal deixar ${esc(ag.nome_pet)} limpinho e cheiroso de novo?</td></tr>
    <tr><td style="padding:22px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#2AD3C5" style="border-radius:20px"><tr>
      <td align="center" style="padding:16px 18px;color:#24104F;${fonte};font-size:16px;line-height:1.45">Última visita: <strong>${esc(dataHora(ag.inicio).data)}</strong><br>${esc(servicoDe(ag))}</td></tr></table></td></tr>
    <tr><td align="center" style="padding:26px 28px 8px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td bgcolor="#FFC42E" style="border-radius:999px"><a href="${agendar}" style="display:inline-block;padding:17px 34px;color:#24104F;${fonte};font-size:18px;font-weight:bold;text-decoration:none">Escolher um horário</a></td></tr></table></td></tr>
    <tr><td align="center" style="padding:8px 28px 30px;${fonte};font-size:15px;line-height:1.5;color:#5E4F80">Prefere conversar? <a href="https://wa.me/${LOJA.whatsapp}" style="color:#5B2BD0;font-weight:bold">Chame no WhatsApp</a></td></tr>
    <tr><td align="center" bgcolor="#24104F" style="padding:20px 28px;${fonte};font-size:13px;line-height:1.6;color:#E3D8FF">LuLu Pets · ${esc(LOJA.endereco)}<br>
      Você recebe este lembrete porque já trouxe seu pet aqui. <a href="${parar}" style="color:#FFC42E">Não quero mais receber</a></td></tr>
  </table></td></tr></table></body></html>`;

  const texto = `Oi, ${nome}! Já faz ${dias} dias desde a última visita à LuLu Pets.\n\n` +
    `Marque o próximo horário do ${ag.nome_pet}: ${agendar}\n\nNão quer mais receber? ${parar}`;
  const [push, email] = await Promise.all([
    notificar(ag.cliente_id, {
      titulo, texto: `Já faz ${dias} dias desde a última visita. Bora marcar?`,
      url: agendar.replace(site(), ''), tag: 'retorno',
    }),
    enviarEmail({
      para: ag.email, assunto: titulo, html, texto,
      cabecalhos: {
        'List-Unsubscribe': `<${site()}/api/retorno?t=${ag.token_cancelamento}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }),
  ]);
  return push || email;
}
