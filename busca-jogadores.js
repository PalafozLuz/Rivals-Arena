(() => {
  let sequence = 0;
  window.arenaPlayerSearch = (input, {onSelect, exclude = []} = {}) => {
    const root = document.createElement('div'); root.className = 'player-search';
    const list = document.createElement('div'); list.className = 'player-search-list'; list.id = `player-search-${++sequence}`;
    list.setAttribute('role','listbox'); list.setAttribute('aria-label','Jogadores encontrados'); list.hidden = true;
    const status = document.createElement('p'); status.className = 'player-search-status'; status.setAttribute('role','status');
    input.after(root); root.append(list,status);
    input.autocomplete = 'off'; input.maxLength = 80;
    input.setAttribute('role','combobox'); input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-controls',list.id); input.setAttribute('aria-expanded','false');
    let timer, revision = 0, active = -1, results = [];
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); active = -1; };
    const select = player => { input.value = player.username; revision++; clearTimeout(timer); close(); status.textContent = ''; onSelect?.(player); };
    const search = async () => {
      const current = ++revision; clearTimeout(timer); close(); list.replaceChildren();
      const term = input.value.trim().replace(/^@/,'');
      status.textContent = term.length<2 ? 'Digite pelo menos 2 letras para encontrar jogadores.' : 'Buscando jogadores...';
      if(term.length<2)return;
      timer = setTimeout(async () => {
        try {
          const data = await window.rivalsAuth.request('/api/jogadores?'+new URLSearchParams({q:term}));
          if(current!==revision || !input.isConnected)return;
          results = data.filter(player=>!exclude.includes(player.id_jogador)).slice(0,8);
          for (const [index,player] of results.entries()) {
            const option = document.createElement('button'); option.type='button'; option.className='player-search-option';
            option.id=`${list.id}-${index}`; option.setAttribute('role','option'); option.setAttribute('aria-selected','false'); option.tabIndex=-1;
            const image=document.createElement('img'); image.alt=''; image.width=36;image.height=36;
            const fallback=()=>{image.onerror=null;image.src='imagens/avatar-padrao.svg';image.classList.add('is-default-avatar');};
            image.onerror=fallback;if(/^https?:\/\//i.test(player.avatar_url||''))image.src=player.avatar_url;else fallback();
            const copy=document.createElement('span'),nick=document.createElement('strong'),name=document.createElement('small');
            nick.textContent='@'+player.username;name.textContent=player.nome||'';copy.append(nick,name);option.append(image,copy);
            option.addEventListener('mousedown',event=>event.preventDefault());option.addEventListener('click',()=>select(player));list.append(option);
          }
          list.hidden=!results.length;input.setAttribute('aria-expanded',String(Boolean(results.length)));
          status.textContent=results.length ? `${results.length} jogadores encontrados. Use as setas e Enter ou clique para selecionar.` : 'Nenhum jogador encontrado.';
        } catch { if(current===revision)status.textContent='Não foi possível buscar jogadores. Tente novamente.'; }
      },250);
    };
    input.addEventListener('input',search);
    input.addEventListener('focus',()=>{if(input.value.trim().length>=2)search();});
    input.addEventListener('blur',()=>{revision++;clearTimeout(timer);close();});
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'){revision++;clearTimeout(timer);close();return;}
      if(list.hidden)return;
      if(['ArrowDown','ArrowUp'].includes(event.key)){
        event.preventDefault();active=(active+(event.key==='ArrowDown'?1:-1)+results.length)%results.length;
        [...list.children].forEach((option,index)=>option.setAttribute('aria-selected',String(index===active)));
        input.setAttribute('aria-activedescendant',list.children[active].id);list.children[active].scrollIntoView({block:'nearest'});
      } else if(event.key==='Enter' && active>=0){event.preventDefault();select(results[active]);}
    });
    return {close};
  };
  document.addEventListener('DOMContentLoaded',()=>{
    const input=document.querySelector('[data-player-search]');
    if(input)window.arenaPlayerSearch(input,{onSelect:player=>{location.href='jogador.html?'+new URLSearchParams({jogador:player.id_jogador});}});
  });
})();
