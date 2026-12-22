// Notificações no celular (Web Push). Grátis, sem empresa no meio: o aviso
// vai direto para o serviço do navegador (Google, Apple, Mozilla, Microsoft).
//   VAPID_PUBLICA e VAPID_PRIVADA = par de chaves do site (veja o README)
// Sem essas chaves as notificações ficam desligadas e o resto funciona igual.
import { sendNotification } from 'web-push';
import { supabase } from './banco.mjs';

export const chavePublica = () => process.env.VAPID_PUBLICA || '';
const ligado = () => !!(process.env.VAPID_PUBLICA && process.env.VAPID_PRIVADA);

// Só aceitamos endereços dos serviços de notificação conhecidos. Sem isso,
// alguém poderia cadastrar um endereço qualquer e usar o servidor para acessá-lo.
const SERVICOS = [
  /^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.apple\.com$/,
  /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*notify\.windows\.com$/,
];
export function enderecoValido(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.port && endpoint.length <= 1000
      && SERVICOS.some((r) => r.test(u.hostname));
  } catch { return false; }
}

// Manda para todos os aparelhos dessas pessoas. Devolve true se ao menos um
// recebeu. Nunca lança erro. Aparelhos que saíram do ar são apagados.
//   aviso = { titulo, texto, url, tag }  (avisos com a mesma tag se substituem)
export async function notificar(pessoas, aviso) {
  const ids = [].concat(pessoas).filter(Boolean);
  if (!ids.length || !ligado()) return false;
  try {
    const aparelhos = await supabase(`aparelhos?select=id,endpoint,p256dh,auth&user_id=in.(${ids.join(',')})`);
    const url = process.env.URL || '';
    const site = url.startsWith('https://') ? url : 'https://lulupets.netlify.app'; // no computador é http
    const envios = await Promise.all(aparelhos.map(async (a) => {
      try {
        await sendNotification(
          { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
          JSON.stringify(aviso),
          {
            TTL: 12 * 60 * 60, urgency: 'high', timeout: 8000,
            vapidDetails: { subject: site, publicKey: process.env.VAPID_PUBLICA, privateKey: process.env.VAPID_PRIVADA },
          },
        );
        return true;
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) {
          await supabase(`aparelhos?id=eq.${a.id}`, { method: 'DELETE' }).catch(() => {});
        } else console.error('Notificação recusada', e.statusCode || e.message);
        return false;
      }
    }));
    return envios.some(Boolean);
  } catch (e) {
    console.error('Falha nas notificações', e.message);
    return false;
  }
}

export async function notificarDona(aviso) {
  try {
    const donas = await supabase('admins?select=user_id');
    return await notificar(donas.map((d) => d.user_id), aviso);
  } catch (e) {
    console.error('Falha ao notificar a dona', e.message);
    return false;
  }
}
