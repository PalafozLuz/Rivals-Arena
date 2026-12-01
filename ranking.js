document.addEventListener('DOMContentLoaded',()=>{
  const list=document.getElementById('ranking-list'),message=document.getElementById('ranking-message');
  const previous=document.getElementById('ranking-prev'),next=document.getElementById('ranking-next');
  const rules=document.getElementById('ranking-rules');
  let type='jogadores',page=1,revision=0;
  const node=(tag,text,className)=>{const element=document.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;};
  async function load(targetPage=1){
    page=targetPage;const current=++revision;previous.disabled=true;next.disabled=true;list.replaceChildren();
    message.textContent='Carregando ranking...';document.getElementById('ranking-page').textContent='Página '+page;
    rules.textContent=type==='jogadores'?'Jogadores: vitória +10, empate +5, derrota +2. Pontos atribuídos ao elenco ativo quando o organizador finaliza a partida. Desempate por vitórias e, depois, nome de usuário.':'Times: vitória +3, empate +1, derrota +0. Soma das classificações de todos os campeonatos. Desempate por vitórias e saldo de placar. Times desativados mantêm seu histórico.';
    try{
      const {data,hasMore}=await window.rivalsAuth.request('/api/ranking?'+new URLSearchParams({tipo:type,page}),{envelope:true});
      if(current!==revision)return;
      for(const [index,item] of data.entries()){
        const row=node('li',undefined,'ranking-row'),position=node('span',String((page-1)*24+index+1),'ranking-position');
        const image=document.createElement('img');image.alt='';image.width=44;image.height=44;
        const source=type==='jogadores'?item.avatar_url:item.logo_url;
        const fallback=()=>{image.onerror=null;image.src=type==='jogadores'?'imagens/avatar-padrao.svg':'imagens/logo-menu.png';image.classList.add('ranking-default-image');};
        image.onerror=fallback;if(/^https?:\/\//i.test(source||''))image.src=source;else fallback();
        const copy=node('div',undefined,'ranking-copy');
        if(type==='jogadores'){
          const link=node('a','@'+item.username);link.href='jogador.html?'+new URLSearchParams({jogador:item.id_jogador});copy.append(link,node('small',item.nome||''));
        }else copy.append(node('strong',item.nome),node('small',item.status==='inativo'?'Time desativado':`${item.jogos} partidas`));
        const numbers=node('div',undefined,'ranking-numbers');numbers.append(node('strong',`${type==='jogadores'?item.pontuacao_ranking:item.pontos} pontos`),node('small',`${item.vitorias} vitórias · ${item.derrotas} derrotas`));
        row.append(position,image,copy,numbers);list.append(row);
      }
      previous.disabled=page===1;next.disabled=!hasMore;message.textContent=data.length?'Classificação atualizada.':'Nenhum resultado nesta página.';
      list.start=(page-1)*24+1;
    }catch(error){if(current===revision){message.textContent=error.message;previous.disabled=page===1;}}
  }
  document.querySelectorAll('[data-ranking-type]').forEach(button=>button.addEventListener('click',()=>{
    type=button.dataset.rankingType;document.querySelectorAll('[data-ranking-type]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));load();
  }));
  previous.addEventListener('click',()=>load(page-1));next.addEventListener('click',()=>load(page+1));
  document.getElementById('ranking-refresh').addEventListener('click',()=>load(page));load();
});
