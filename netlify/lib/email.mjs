// Envio de e-mails: avisos para a dona, confirmação e lembrete para o cliente.
//
// Caminho principal: o Gmail da loja (grátis, até ~500 e-mails por dia).
//   GMAIL_USUARIO   = o endereço do Gmail, ex.: lulupets@gmail.com
//   GMAIL_SENHA_APP = a "senha de app" de 16 letras gerada na conta Google
// Se o Gmail ainda não estiver configurado, usa o Resend (RESEND_API_KEY),
// que sem domínio próprio só entrega para o e-mail da conta do Resend.

// Dados da loja que aparecem nos e-mails. Mantenha igual a site/js/config.js.
export const LOJA = {
  nome: 'LuLu Pets',
  endereco: 'Barreiro, Contagem (MG)',
  whatsapp: '5531920077134',
};

let transporte;
// O nodemailer só é carregado quando o Gmail está configurado. Assim, se ele
// não estiver instalado (falta rodar "npm install"), só o e-mail falha, e não
// o site inteiro.
async function gmail() {
  const user = process.env.GMAIL_USUARIO;
  const pass = (process.env.GMAIL_SENHA_APP || '').replace(/\s/g, '');
  if (!user || !pass) return null;
  const { default: nodemailer } = await import('nodemailer');
  transporte ||= nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass },
  });
  return transporte;
}

// Manda um e-mail. Devolve true se o provedor aceitou. Nunca lança erro:
// quem chama decide o que fazer quando falha.
export async function enviarEmail({ para, assunto, html, texto, cabecalhos }) {
  const lista = [].concat(para).flatMap((s) => String(s).split(',')).map((s) => s.trim()).filter(Boolean);
  if (!lista.length) return false;

  try {
    const g = await gmail();
    if (g) {
      await g.sendMail({
        from: { name: LOJA.nome, address: process.env.GMAIL_USUARIO },
        to: lista, subject: assunto, html, text: texto, headers: cabecalhos,
      });
      return true;
    }

    const chave = process.env.RESEND_API_KEY;
    if (!chave) {
      console.warn('E-mail desligado: configure GMAIL_USUARIO e GMAIL_SENHA_APP');
      return false;
    }
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_REMETENTE || `${LOJA.nome} <onboarding@resend.dev>`,
        to: lista, subject: assunto, html, text: texto, headers: cabecalhos,
      }),
    });
    if (!resp.ok) console.error('Resend recusou o e-mail', resp.status, await resp.text());
    return resp.ok;
  } catch (e) {
    console.error('Falha ao enviar e-mail', e.message);
    return false;
  }
}
