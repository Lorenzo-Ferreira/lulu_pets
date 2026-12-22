// Tarefa automática: lembrete de 25 dias desde a última visita.
// Roda às 10h, 11h, 12h e 13h (horário de Contagem), 15 pessoas por vez, para
// não estourar o tempo da função nem o limite do Gmail. O banco escolhe quem
// recebe (função reservar_retornos, em supabase/schema.sql) e já marca.
// No computador, rode com:  netlify functions:invoke retornos
import { supabase, avisarRetorno } from '../lib/comum.mjs';

export default async () => {
  const lista = await supabase('rpc/reservar_retornos', { method: 'POST', body: { p_limite: 15 } });
  let enviados = 0;
  for (const ag of lista) {
    if (await avisarRetorno(ag)) { enviados++; continue; }
    // Não foi: desfaz a marca para tentar de novo na próxima rodada.
    await supabase(`agendamentos?id=eq.${ag.id}`, {
      method: 'PATCH', body: { retorno_avisos: ag.retorno_avisos - 1, retorno_avisado_em: null },
    }).catch((e) => console.error('Falha ao liberar reenvio', e.message));
  }
  console.log(`Lembretes de 25 dias: ${enviados}/${lista.length}`);
  return new Response(`${enviados}/${lista.length}`);
};

export const config = { schedule: '0 13-16 * * *' };
