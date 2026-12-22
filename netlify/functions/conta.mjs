// /api/conta — a área do cliente logado.
// GET           e-mail, cadastro (ou null) e agendamentos
// PUT  {nome, telefone, pet}   salva o cadastro
// POST {cancelar: id}          cancela um agendamento da própria pessoa
// POST {lembrar: true|false}   liga ou desliga o lembrete de 25 dias
// DELETE {confirmar: 'EXCLUIR'}  apaga a conta e os dados pessoais
import { supabase, json, erro, avisarDona, usuarioLogado, chavePix } from '../lib/comum.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEM_CACHE = { 'Cache-Control': 'no-store' };

export default async (req) => {
  const usuario = await usuarioLogado(req);
  if (!usuario) return erro('Sua sessão expirou. Entre de novo.', 401);
  const eu = usuario.id;
  const email = usuario.email.toLowerCase();

  try {
    if (req.method === 'GET') {
      const [perfil] = await supabase(`clientes?select=nome,telefone,nome_pet&user_id=eq.${eu}`);
      const agendamentos = await supabase(
        `agendamentos?select=id,servico_nome,adicional_nome,preco_total,nome_pet,inicio,status,forma_pagamento` +
        `&cliente_id=eq.${eu}&order=inicio.desc&limit=30`,
      );
      const recusou = await supabase(`retorno_recusado?select=email&email=eq.${encodeURIComponent(email)}`);
      return json({ email: usuario.email, lembrar: !recusou.length, perfil: perfil || null, agendamentos, chave_pix: await chavePix() }, 200, SEM_CACHE);
    }

    let d;
    try { d = await req.json(); } catch { return erro('Dados inválidos.'); }

    if (req.method === 'PUT') {
      const nome = String(d.nome || '').trim().replace(/\s+/g, ' ');
      const telefone = String(d.telefone || '').replace(/\D/g, '');
      const pet = String(d.pet || '').trim();
      if (nome.length < 2 || nome.length > 80) return erro('Informe seu nome.');
      if (telefone.length < 10 || telefone.length > 13) return erro('Informe um WhatsApp com DDD.');
      if (pet.length > 60) return erro('O nome do pet está muito comprido.');
      await supabase('clientes?on_conflict=user_id', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: { user_id: eu, nome, telefone, nome_pet: pet, atualizado_em: new Date().toISOString() },
      });
      return json({ ok: true });
    }

    if (req.method === 'POST' && typeof d.lembrar === 'boolean') {
      if (d.lembrar) await supabase(`retorno_recusado?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
      else await supabase('retorno_recusado?on_conflict=email', { method: 'POST', prefer: 'resolution=ignore-duplicates', body: { email } });
      return json({ ok: true });
    }

    if (req.method === 'DELETE') {
      if (d.confirmar !== 'EXCLUIR') return erro('Confirme a exclusão da conta.');
      const liberados = await supabase('rpc/excluir_conta', { method: 'POST', body: { p_user: eu } });
      // Já sem nome, telefone ou e-mail: a dona só precisa saber que a vaga abriu.
      for (const ag of liberados) await avisarDona('cancelado', ag);
      return json({ ok: true });
    }

    if (req.method === 'POST' && d.cancelar) {
      if (!UUID.test(d.cancelar)) return erro('Agendamento inválido.');
      const [ag] = await supabase(
        `agendamentos?select=token_cancelamento&id=eq.${d.cancelar}&cliente_id=eq.${eu}`,
      );
      if (!ag) return erro('Agendamento não encontrado.', 404);
      const cancelado = await supabase('rpc/cancelar_por_token', {
        method: 'POST', body: { p_token: ag.token_cancelamento },
      });
      await avisarDona('cancelado', cancelado);
      return json({ ok: true });
    }

    return erro('Método não permitido.', 405);
  } catch (e) {
    if (e.codigo === 'nao_cancelavel') {
      return erro('Esse agendamento já foi cancelado ou já passou. Fale com a LuLu Pets pelo WhatsApp.', 409);
    }
    if (e.codigo === 'conta_da_loja') return erro('Esta é a conta da loja e não pode ser excluída por aqui.', 403);
    console.error(e);
    return erro('Algo deu errado agora. Tente de novo em instantes.', 500);
  }
};

export const config = { path: '/api/conta' };
