document.addEventListener('DOMContentLoaded', () => {
  const currentPage=location.pathname.split('/').pop() || 'apresentacao.html';
  const navigation=[
    ['homepage.html','Início'],['perfil.html','Perfil'],['comunidade.html','Comunidade'],
    ['campeonatos.html','Campeonatos'],['partidas.html','Partidas'],['jogo.html','Nosso jogo'],
    ['ranking.html','Ranking'],['jogadores.html','Encontrar jogadores'],
    ['apresentacao.html','Sobre o Rivals Arena'],['times.html','Meus times']
  ];
  document.querySelectorAll('.mobile-menu').forEach(menu=>{
    const links=navigation.map(([href,label])=>{
      const link=document.createElement('a');link.href=href;link.textContent=label;
      if(href===currentPage)link.setAttribute('aria-current','page');
      return link;
    });
    menu.replaceChildren(...links);
  });
  (async () => {
    try {
      const auth=window.rivalsAuth;
      if (!auth?.client) return;
      const {data,error}=await auth.client.auth.getSession();
      if(error || !data.session) return;
      const status=await auth.request('/api/admin/sessao');
      if(!status.administrador) return;
      document.querySelectorAll('.mobile-menu').forEach(menu=>{
        if(menu.querySelector('a[href="admin.html"]'))return;
        const link=document.createElement('a');link.href='admin.html';link.textContent='Administração';
        if(currentPage==='admin.html')link.setAttribute('aria-current','page');
        menu.appendChild(link);
      });
    } catch { /* A navegação comum continua disponível sem o painel. */ }
  })();
  const menuButtons = document.querySelectorAll('.menu-toggle, .menu-icon');

  menuButtons.forEach((button) => {
    let current = button;
    let menu = null;

    while (current && current !== document.body) {
      menu = current.querySelector?.('.mobile-menu');
      if (menu) break;
      current = current.parentElement;
    }

    if (!menu) return;

    if (!button.hasAttribute('aria-expanded')) {
      button.setAttribute('aria-expanded', 'false');
    }

    const toggleMenu = (event) => {
      if (event) event.stopPropagation();
      const isOpen = menu.classList.toggle('open');
      button.setAttribute('aria-expanded', String(isOpen));
    };

    button.addEventListener('click', toggleMenu);
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleMenu();
      }
    });

    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menu.classList.remove('open');
        button.setAttribute('aria-expanded', 'false');
      });
    });
  });

  document.addEventListener('click', (event) => {
    document.querySelectorAll('.mobile-menu.open').forEach((menu) => {
      const header = menu.closest('header');
      const toggle = header?.querySelector('.menu-toggle, .menu-icon');
      const clickedInsideMenu = menu.contains(event.target);
      const clickedToggle = toggle && toggle.contains(event.target);

      if (!clickedInsideMenu && !clickedToggle) {
        menu.classList.remove('open');
        if (toggle) {
          toggle.setAttribute('aria-expanded', 'false');
        }
      }
    });
  });
});
