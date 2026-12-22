// POST /api/agendar — cria um agendamento vindo do site.
// Precisa estar logado: nome e WhatsApp vêm do cadastro do cliente e a
// confirmação vai para o e-mail da conta.
import { supabase, json, erro, avisarDona, avisarCliente, usuarioLogado, PAGAMENTOS } from '../lib/comum.mjs';

const MENSAGENS = {
  horario_indisponivel: 'Esse horário acabou de ser ocupado. Escolha outro, por favor.',
  servico_invalido: 'Serviço não encontrado. Atualize a página e tente de novo.',
  adicional_invalido: 'Esse adicional não vale para o serviço escolhido.',
};

export default async (req) => {
  if (req.method !== 'POST') return erro('Use POST.', 405);

  let d;
  try { d = await req.json(); } catch { return erro('Dados inválidos.'); }

  // Campo invisível: pessoas não preenchem, robôs de spam sim.
  if (d.site) return json({ ok: true });

  const usuario = await usuarioLogado(req);
  if (!usuario) return erro('Entre na sua conta para agendar.', 401);

  const pet = String(d.pet || '').trim();
  const observacao = String(d.observacao || '').trim().slice(0, 500);

  if (!/^[a-z_]{2,40}$/.test(d.servico || '')) return erro('Escolha um serviço.');
  if (d.adicional && !/^[a-z_]{2,40}$/.test(d.adicional)) return erro('Adicional inválido.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data || '')) return erro('Escolha um dia.');
  if (!/^\d{2}:\d{2}$/.test(d.hora || '')) return erro('Escolha um horário.');
  // Página aberta desde antes desta opção existir não manda o pagamento.
  if (!Object.hasOwn(PAGAMENTOS, String(d.pagamento))) {
    return erro('Escolha a forma de pagamento. Se a opção não aparecer, atualize a página.');
  }
  if (pet.length < 1 || pet.length > 60) return erro('Informe o nome do pet.');

  try {
    const [perfil] = await supabase(`clientes?select=nome,telefone,nome_pet&user_id=eq.${usuario.id}`);
    if (!perfil) return erro('Complete seu cadastro antes de agendar.', 428);

    const ag = await supabase('rpc/criar_agendamento', {
      method: 'POST',
      body: {
        p_servico: d.servico,
        p_data: d.data,
        p_hora: d.hora,
        p_nome: perfil.nome,
        p_pet: pet,
        p_telefone: perfil.telefone,
        p_adicional: d.adicional || null,
        p_observacao: observacao,
        p_origem: 'site',
        p_email: usuario.email,
        p_cliente: usuario.id,
        p_pagamento: d.pagamento,
      },
    });

    // Guarda o nome do pet para já vir preenchido na próxima vez.
    if (perfil.nome_pet !== pet) {
      await supabase(`clientes?user_id=eq.${usuario.id}`, { method: 'PATCH', body: { nome_pet: pet } })
        .catch((e) => console.error('Não salvou o nome do pet', e.message));
    }

    await Promise.all([avisarDona('novo', ag), confirmarParaCliente(ag)]);

    return json({
      ok: true,
      inicio: ag.inicio,
      servico: ag.adicional_nome ? `${ag.servico_nome} + ${ag.adicional_nome}` : ag.servico_nome,
      preco_total: ag.preco_total,
      pagamento: ag.forma_pagamento,
      nome_pet: ag.nome_pet,
      email: ag.email,
      token: ag.token_cancelamento,
    }, 201);
  } catch (e) {
    if (MENSAGENS[e.codigo]) return erro(MENSAGENS[e.codigo], 409);
    console.error(e);
    return erro('Não foi possível agendar agora. Tente de novo ou chame no WhatsApp.', 500);
  }
};

// Marca a confirmação como enviada ANTES de mandar, para a tarefa de
// lembretes não mandar repetido. Se o e-mail falhar, desmarca e a tarefa
// tenta de novo em até 15 minutos.
async function confirmarParaCliente(ag) {
  try {
    const marcados = await supabase(
      `agendamentos?id=eq.${ag.id}&confirmacao_enviada_em=is.null`,
      { method: 'PATCH', body: { confirmacao_enviada_em: new Date().toISOString() }, prefer: 'return=representation' },
    );
    if (!marcados.length) return;
    if (!(await avisarCliente('confirmacao', ag))) {
      await supabase(`agendamentos?id=eq.${ag.id}`, { method: 'PATCH', body: { confirmacao_enviada_em: null } });
    }
  } catch (e) {
    console.error('Falha na confirmação por e-mail', e.message);
  }
}

export const config = { path: '/api/agendar' };
