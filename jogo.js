document.addEventListener('DOMContentLoaded',()=>{
  const player=document.getElementById('game-player');
  const launch=document.getElementById('game-launch');
  const start=document.getElementById('game-start');
  const fullscreen=document.getElementById('game-fullscreen');
  const status=document.getElementById('game-status');
  start.addEventListener('click',()=>{
    if(player.querySelector('iframe'))return;
    const frame=document.createElement('iframe');
    frame.title='Rival Arena King — jogo no navegador';
    frame.src='https://itch.io/embed-upload/20999659?color=17111e';
    frame.allow='autoplay; fullscreen; gamepad; cross-origin-isolated';
    frame.allowFullscreen=true;
    frame.addEventListener('load',()=>{status.textContent='Clique na área do jogo para começar. Se precisar, use a opção de tela cheia.';frame.focus();});
    frame.addEventListener('error',()=>{status.textContent='Não foi possível carregar o jogo. Use o link abaixo para abrir no itch.io.';});
    launch.hidden=true;player.append(frame);fullscreen.disabled=false;
    status.textContent='Carregando o jogo. O primeiro acesso pode demorar um pouco.';
  });
  fullscreen.addEventListener('click',async()=>{
    try{if(!document.fullscreenElement)await player.requestFullscreen();else await document.exitFullscreen();}
    catch{status.textContent='Não foi possível abrir em tela cheia neste navegador. Você pode continuar na área do jogo.';}
  });
  document.addEventListener('fullscreenchange',()=>{fullscreen.textContent=document.fullscreenElement?'Sair da tela cheia':'Tela cheia';});
  if(!player.requestFullscreen)fullscreen.hidden=true;
});
