// O aplicativo: instalar na tela do celular e receber notificações.
// Tudo aqui é opcional. Quem não instala usa o site inteiro do mesmo jeito.
(function () {
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  // Navegador de dentro do Instagram/Facebook: não deixa instalar nada.
  const dentroDeRede = /Instagram|FBAN|FBAV|FB_IAB/.test(ua);
  let pedido = null; // o Chrome entrega aqui a janela pronta de instalação

  util.noIphone = iphone;
  util.instalado = instalado;
  util.registroApp = 'serviceWorker' in navigator
    ? navigator.serviceWorker.register('/sw.js').catch((e) => { console.warn('App indisponível', e); return null; })
    : Promise.resolve(null);

  // ---------- Passo a passo ----------
  const GUIAS = {
    android: {
      nome: 'Android', video: 'android',
      passos: [
        ['Abra o site no Chrome', 'Se você veio do Instagram, toque nos três pontinhos e em "Abrir no navegador".'],
        ['Toque nos três pontinhos', 'Eles ficam no canto de cima, à direita. No navegador da Samsung, são três risquinhos embaixo.'],
        ['Toque em "Adicionar à tela inicial"', 'Em alguns celulares aparece "Instalar aplicativo". É a mesma coisa.'],
        ['Confirme em "Instalar"', 'Em alguns segundos o ícone da LuLu Pets aparece junto dos seus aplicativos.'],
        ['Abra pelo ícone e entre na sua conta', 'É a mesma conta do site. Depois, toque em "Ativar avisos" para receber os lembretes.'],
      ],
    },
    iphone: {
      nome: 'iPhone', video: 'iphone',
      passos: [
        ['Abra o site no Safari', 'É o navegador com o ícone de bússola. Se você veio do Instagram, abra lulupets.netlify.app no Safari.'],
        ['Toque em Compartilhar', 'É o quadrado com uma seta para cima. Se ele não aparecer, toque primeiro nos três pontinhos ao lado do endereço.'],
        ['Role e toque em "Adicionar à Tela de Início"', 'Se não encontrar, toque em "Ver mais" ou role a lista até o fim.'],
        ['Toque em "Adicionar"', 'Se aparecer a opção "Abrir como App da Web", deixe ligada.'],
        ['Abra pelo ícone e entre na sua conta', 'O iPhone pede o login de novo na primeira vez. Use o mesmo e-mail e a mesma senha do site e toque em "Ativar avisos".'],
      ],
    },
    computador: {
      nome: 'Computador',
      passos: [
        ['Abra o site no Chrome ou no Edge', 'No Safari do Mac, use o menu Arquivo e "Adicionar ao Dock".'],
        ['Clique no ícone de instalar', 'Ele aparece no fim da barra de endereço: um monitor com uma seta.'],
        ['Confirme em "Instalar"', 'A LuLu Pets abre em uma janela própria e ganha um ícone no computador.'],
      ],
    },
  };
  const meuGuia = () => (iphone ? 'iphone' : android ? 'android' : 'computador');

  function desenharGuia(caixa, qual) {
    const g = GUIAS[qual];
    const pronto = pedido && qual === meuGuia();
    caixa.innerHTML = `
      <div class="guia__abas" role="group" aria-label="Qual é o seu aparelho?">
        ${Object.entries(GUIAS).map(([id, x]) => `<button type="button" data-guia-aba="${id}" aria-pressed="${id === qual}">${x.nome}</button>`).join('')}
      </div>
      ${dentroDeRede ? '<p class="mensagem mensagem--info">Você está no navegador do Instagram ou do Facebook, que não deixa instalar. Abra <strong>lulupets.netlify.app</strong> no navegador do celular.</p>' : ''}
      ${pronto ? `<div class="guia__direto">
        <button class="botao botao--primario" type="button" data-guia-instalar>Instalar agora</button>
        <p>Neste aparelho dá para instalar com um toque. Se preferir, siga os passos abaixo.</p></div>` : ''}
      <div class="guia__corpo${g.video ? '' : ' guia__corpo--sem-video'}">
        ${g.video ? `<div class="guia__video">
          <video src="/video/instalar-${g.video}.mp4" poster="/video/instalar-${g.video}.jpg" width="720" height="960" muted loop playsinline controls preload="metadata" aria-label="Vídeo sem som mostrando como instalar no ${g.nome}. Os passos estão escritos ao lado."></video>
          <button class="botao botao--discreto" type="button" data-guia-flutuar hidden>Deixar o vídeo flutuando na tela</button>
        </div>` : ''}
        <ol class="guia__passos">${g.passos.map(([t, d]) => `<li><strong>${t}</strong><span>${d}</span></li>`).join('')}</ol>
      </div>
      <p class="guia__nota">Não quer instalar? Sem problema: o site faz tudo o que o aplicativo faz, com a mesma conta e os mesmos horários.</p>`;

    const v = caixa.querySelector('video');
    if (v) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play?.().catch(() => { /* toca no botão */ });
      // Vídeo flutuante: continua na tela enquanto a pessoa segue os passos.
      const b = caixa.querySelector('[data-guia-flutuar]');
      b.hidden = !(document.pictureInPictureEnabled && v.requestPictureInPicture);
      b.addEventListener('click', () => v.requestPictureInPicture().catch(() => { b.hidden = true; }));
    }
  }

  document.addEventListener('click', async (e) => {
    const aba = e.target.closest('[data-guia-aba]');
    if (aba) {
      const caixa = aba.closest('[data-guia]');
      desenharGuia(caixa, aba.dataset.guiaAba);
      caixa.querySelector(`[data-guia-aba="${aba.dataset.guiaAba}"]`).focus();
      return;
    }
    if (e.target.closest('[data-guia-instalar]') && pedido) {
      const p = pedido;
      pedido = null; // o navegador só deixa usar uma vez
      p.prompt();
      await p.userChoice;
      document.querySelectorAll('[data-guia]').forEach((c) => c.innerHTML && desenharGuia(c, meuGuia()));
      return;
    }
    const abrir = e.target.closest('[data-instalar]');
    if (abrir) { e.preventDefault(); util.abrirInstalacao(); }
  });

  // ---------- Janelinha ----------
  let janela;
  util.abrirInstalacao = () => {
    if (!janela) {
      janela = document.createElement('dialog');
      janela.className = 'janela janela--guia';
      janela.setAttribute('aria-labelledby', 't-guia');
      janela.innerHTML = `
        <div class="janela__topo"><h2 id="t-guia">Instale o aplicativo</h2>
          <button class="botao-icone" type="button" data-fechar aria-label="Fechar"><svg class="icone" aria-hidden="true"><use href="/img/icones-app.svg#fechar"/></svg></button></div>
        <div data-guia></div>`;
      document.body.append(janela);
      janela.addEventListener('click', (e) => { if (e.target === janela || e.target.closest('[data-fechar]')) janela.close(); });
      janela.addEventListener('close', () => { janela.querySelector('[data-guia]').innerHTML = ''; });
    }
    desenharGuia(janela.querySelector('[data-guia]'), meuGuia());
    janela.showModal();
  };

  // Mostra ou esconde os convites conforme o aparelho já tenha o app.
  function convites() {
    const ja = instalado();
    document.documentElement.classList.toggle('no-app', ja);
    // Dentro do app, "Ver o site" e afins abrem na mesma janela.
    if (ja) document.querySelectorAll('a[target="_blank"][href^="/"]').forEach((a) => a.removeAttribute('target'));
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); pedido = e;
    document.querySelectorAll('[data-guia]').forEach((c) => c.innerHTML && desenharGuia(c, meuGuia()));
  });
  window.addEventListener('appinstalled', () => { pedido = null; if (janela?.open) janela.close(); });
  document.addEventListener('DOMContentLoaded', () => {
    convites();
    const pagina = document.querySelector('main [data-guia]');
    if (pagina) desenharGuia(pagina, meuGuia());
  });

  // Ficou meia hora em segundo plano? Busca preços, serviços e horários de novo.
  let saiu = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saiu = Date.now(); return; }
    const parado = saiu && Date.now() - saiu > 30 * 60_000;
    const confirmado = document.querySelector('#tela-ok:not(.escondido)');
    if (parado && !confirmado && /^\/(agendar\/)?$/.test(location.pathname)) location.reload();
  });

  // ---------- Notificações deste aparelho ----------
  // Chamado ao sair da conta: a próxima pessoa não pode receber avisos da anterior.
  util.desligarAparelho = async () => {
    try {
      localStorage.removeItem('lulu-avisos');
      const reg = await util.registroApp;
      const inscricao = await reg?.pushManager?.getSubscription();
      if (!inscricao) return;
      await util.api('/api/aparelhos', { method: 'DELETE', body: JSON.stringify({ endpoint: inscricao.endpoint }) }).catch(() => {});
      await inscricao.unsubscribe(); // sem isto o endereço continuaria valendo
    } catch (e) { console.warn('Avisos', e); }
  };
})();
