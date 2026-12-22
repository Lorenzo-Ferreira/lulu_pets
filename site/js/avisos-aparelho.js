// Cartão "Avisos no celular", na conta do cliente e no painel da dona.
import { apiLogado } from './sessao.js?v=20261222b';

const CHAVE = 'lulu-avisos'; // lembra que a pessoa ligou os avisos neste aparelho
const lembrar = (sim) => { try { if (sim) localStorage.setItem(CHAVE, '1'); else localStorage.removeItem(CHAVE); } catch { /* sem localStorage */ } };
const ligouAntes = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };

function bytes(base64) {
  const b = atob(base64.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function inscrever(reg, chave) {
  let i = await reg.pushManager.getSubscription();
  // Se as chaves do site mudaram, a inscrição antiga não serve mais.
  const antiga = i?.options?.applicationServerKey;
  if (antiga && String(new Uint8Array(antiga)) !== String(bytes(chave))) { await i.unsubscribe(); i = null; }
  i ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
  await apiLogado('/api/aparelhos', { method: 'POST', body: JSON.stringify(i.toJSON()) });
  lembrar(true);
}

// aoMudar(ligado): opcional, chamado sempre que o cartão muda
export async function montarAvisos(caixa, { aoMudar } = {}) {
  const pintar = (titulo, texto, botao, acao) => {
    caixa.innerHTML = `
      <span class="avisos__sino"><svg class="icone" aria-hidden="true"><use href="/img/icones.svg#sino"/></svg></span>
      <div class="avisos__texto"><strong>${titulo}</strong>${texto ? `<p>${texto}</p>` : ''}<p class="avisos__erro" role="alert"></p></div>
      ${botao ? `<button class="botao botao--secundario botao--pequeno" type="button">${botao}</button>` : ''}`;
    if (acao) {
      caixa.querySelector('button').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        const b = e.currentTarget;
        try { await acao(); } catch (err) {
          b.disabled = false;
          caixa.querySelector('.avisos__erro').textContent = /permission|denied/i.test(err.message) ? 'O navegador não liberou os avisos.' : 'Não deu certo agora. Tente de novo em instantes.';
          console.warn(err);
        }
      });
    }
    caixa.classList.remove('escondido');
  };

  const temSuporte = 'PushManager' in window && 'Notification' in window;
  if (!temSuporte) {
    if (util.noIphone && !util.instalado()) {
      pintar('Avisos no celular', 'No iPhone, os avisos funcionam depois que você instala o aplicativo.', 'Como instalar', async () => {
        util.abrirInstalacao(); caixa.querySelector('button').disabled = false;
      });
    }
    return; // navegador sem notificações: os e-mails continuam chegando
  }

  const reg = await util.registroApp;
  const { chave } = await util.api('/api/aparelhos').catch(() => ({}));
  if (!reg || !chave) return;
  await navigator.serviceWorker.ready;

  const desenhar = () => {
    aoMudar?.(Notification.permission === 'granted' && ligouAntes());
    if (Notification.permission === 'denied') {
      pintar('Avisos bloqueados neste aparelho', 'Para receber, libere as notificações da LuLu Pets nos ajustes do celular ou do navegador.');
    } else if (Notification.permission === 'granted' && ligouAntes()) {
      pintar('Avisos ligados neste aparelho', '', 'Desligar', async () => { await util.desligarAparelho(); desenhar(); });
    } else {
      pintar('Avisos no celular', '', 'Ativar avisos', async () => {
        if (await Notification.requestPermission() === 'granted') await inscrever(reg, chave);
        desenhar();
      });
    }
  };
  desenhar();
  // O navegador pode trocar o endereço do aparelho sozinho: confirma a cada visita.
  if (Notification.permission === 'granted' && ligouAntes()) inscrever(reg, chave).catch((e) => console.warn('Avisos', e));
}
