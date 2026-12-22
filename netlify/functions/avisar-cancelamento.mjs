// POST /api/avisar-cancelamento {id} — o painel chama logo depois que a dona
// cancela, para o cliente saber na hora. Quem cancela é o banco; aqui só sai
// o aviso, uma única vez, e só para agendamento que ela realmente cancelou.
import { supabase, json, erro, usuarioLogado, avisarCancelamentos } from '../lib/comum.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async (req) => {
  if (req.method !== 'POST') return erro('Use POST.', 405);
  const usuario = await usuarioLogado(req);
  if (!usuario) return erro('Entre de novo no painel.', 401);
  let d;
  try { d = await req.json(); } catch { return erro('Dados inválidos.'); }
  if (!UUID.test(d.id || '')) return erro('Agendamento inválido.');
  try {
    const [dona] = await supabase(`admins?select=user_id&user_id=eq.${usuario.id}`);
    if (!dona) return erro('Sua conta não tem acesso ao painel.', 403);
    return json(await avisarCancelamentos(d.id));
  } catch (e) {
    console.error(e);
    return erro('O aviso sai sozinho em até 15 minutos.', 500);
  }
};

export const config = { path: '/api/avisar-cancelamento' };
