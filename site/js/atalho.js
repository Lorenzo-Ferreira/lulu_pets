// Convite para colocar o painel na tela inicial do celular.
const $ = (s) => document.querySelector(s);
const CHAVE = 'lulu-atalho-dispensado';
let pedido = null; // o Chrome/Android entrega aqui a janela pronta de instalação

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; });
window.addEventListener('appinstalled', () => fechar());

function fechar() {
  try { localStorage.setItem(CHAVE, '1'); } catch { /* sem localStorage */ }
  $('#atalho').classList.add('escondido');
}

export function oferecerAtalho() {
  let dispensado = false;
  try { dispensado = localStorage.getItem(CHAVE) === '1'; } catch { /* sem localStorage */ }
  const jaInstalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const celular = matchMedia('(pointer: coarse)').matches;
  if (!dispensado && !jaInstalado && celular) $('#atalho').classList.remove('escondido');
}

$('#atalho-fechar').addEventListener('click', fechar);
$('#atalho-criar').addEventListener('click', async () => {
  if (pedido) {
    pedido.prompt();
    const { outcome } = await pedido.userChoice;
    pedido = null;
    if (outcome === 'accepted') fechar();
    return;
  }
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  $('#atalho-texto').textContent = iphone
    ? 'No Safari, toque em Compartilhar (o quadrado com a seta para cima) e depois em "Adicionar à Tela de Início".'
    : 'Abra o menu do navegador (os três pontinhos) e toque em "Adicionar à tela inicial".';
  $('#atalho-criar').classList.add('escondido');
  $('#atalho-fechar').textContent = 'Pronto';
});
