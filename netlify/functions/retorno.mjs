// POST /api/retorno?t=CODIGO — a pessoa não quer mais o lembrete de 25 dias.
// O código vem no próprio e-mail. Usado pela página /parar-lembretes/ e pelo
// botão "Cancelar inscrição" do Gmail, por isso só aceita POST: robôs que
// abrem os links dos e-mails usam GET e não podem descadastrar ninguém.
import { supabase, json, erro } from '../lib/comum.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async (req) => {
  if (req.method !== 'POST') return erro('Use POST.', 405);
  const t = new URL(req.url).searchParams.get('t') || '';
  if (!UUID.test(t)) return erro('Link inválido.');
  try {
    const [ag] = await supabase(`agendamentos?select=email&token_cancelamento=eq.${t}`);
    if (!ag?.email) return erro('Link inválido ou antigo.', 404);
    await supabase('retorno_recusado?on_conflict=email', {
      method: 'POST', prefer: 'resolution=ignore-duplicates', body: { email: ag.email.toLowerCase() },
    });
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return erro('Não deu certo agora. Tente de novo em instantes.', 500);
  }
};

export const config = { path: '/api/retorno' };
