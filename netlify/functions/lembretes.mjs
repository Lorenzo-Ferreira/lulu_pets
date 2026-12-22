// Tarefa automática: roda sozinha a cada 15 minutos no Netlify.
// 1) Manda a confirmação que ainda não saiu (ex.: horário marcado pela dona
//    no painel com e-mail do cliente, ou um envio que falhou).
// 2) Manda o lembrete 5 horas antes (ou às 20h da véspera, se cair de
//    madrugada). O horário de cada lembrete é calculado no banco.
// 3) Avisa o cliente de um cancelamento feito no painel, se o aviso na hora falhou.
// No computador, rode com:  netlify functions:invoke lembretes
import { supabase, avisarCliente, avisarCancelamentos } from '../lib/comum.mjs';

const ENVIOS = [
  { tipo: 'confirmacao', coluna: 'confirmacao_enviada_em', filtro: '' },
  { tipo: 'lembrete', coluna: 'lembrete_enviado_em', filtro: (agora) => `&lembrete_em=lte.${agora}` },
];

export default async () => {
  const agora = new Date().toISOString();
  const resultado = {};

  for (const { tipo, coluna, filtro } of ENVIOS) {
    // "Reserva" os agendamentos marcando a hora do envio antes de mandar,
    // assim duas execuções seguidas nunca mandam o mesmo e-mail duas vezes.
    let pendentes = [];
    try {
      pendentes = await supabase(
        `agendamentos?status=eq.confirmado&email=not.is.null&${coluna}=is.null` +
        `&inicio=gt.${agora}${typeof filtro === 'function' ? filtro(agora) : filtro}`,
        { method: 'PATCH', body: { [coluna]: agora }, prefer: 'return=representation' },
      );
    } catch (e) {
      console.error(`Falha ao buscar ${tipo}`, e.message);
      continue;
    }

    let enviados = 0;
    for (const ag of pendentes) {
      if (await avisarCliente(tipo, ag)) { enviados++; continue; }
      // Não foi: libera para tentar de novo na próxima rodada.
      await supabase(`agendamentos?id=eq.${ag.id}`, { method: 'PATCH', body: { [coluna]: null } })
        .catch((e) => console.error('Falha ao liberar reenvio', e.message));
    }
    resultado[tipo] = `${enviados}/${pendentes.length}`;
  }

  try {
    const c = await avisarCancelamentos();
    resultado.cancelamentos = `${c.avisados}/${c.total}`;
  } catch (e) { console.error('Falha nos avisos de cancelamento', e.message); }

  console.log('Lembretes:', JSON.stringify(resultado));
  return new Response(JSON.stringify(resultado));
};

export const config = { schedule: '*/15 * * * *' };
