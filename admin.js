document.addEventListener('DOMContentLoaded',async()=>{
  const definitions={
    jogadores:{label:'Jogadores',id:'id_jogador',fields:{nome:'Nome',username:'Usuário',bio:'Biografia'}},
    times:{label:'Times',id:'id_time',fields:{nome:'Nome',logo_url:'Link da imagem'}},
    campeonatos:{label:'Campeonatos',id:'id_campeonato',fields:{nome:'Nome',descricao:'Descrição'}},
    comunidades:{label:'Comunidades',id:'id_comunidade',fields:{nome:'Nome',descricao:'Descrição',imagem_url:'Link da imagem'}},
    publicacoes:{label:'Publicações',id:'id_publicacao',fields:{}}
  };
  const message=document.getElementById('admin-message'),list=document.getElementById('admin-list'),panel=document.getElementById('admin-panel');
  const previous=document.getElementById('admin-prev'),next=document.getElementById('admin-next'),dialog=document.getElementById('admin-dialog'),form=document.getElementById('admin-form');
  let resource='jogadores',page=1,revision=0,editing=null;
  const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  async function load(targetPage=1){
    page=targetPage;const current=++revision;previous.disabled=next.disabled=true;list.replaceChildren();
    document.getElementById('admin-title').textContent=definitions[resource].label;
    document.getElementById('admin-page').textContent='Página '+page;message.textContent='Carregando...';
    document.querySelectorAll('#admin-tabs button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.resource===resource)));
    try{
      const data=await window.rivalsAuth.request('/api/admin/'+resource+'?page='+page);
      if(current!==revision)return;
      for(const item of data){
        const row=node('article'),copy=node('div');row.className='admin-row';copy.className='admin-copy';
        copy.append(node('h3',item.nome||item.jogadores?.nome||'Publicação'));
        copy.append(node('p',item.username?'@'+item.username:item.conteudo||item.descricao||item.status||''));
        if(resource==='publicacoes'){
          const remove=node('button','Remover publicação');remove.type='button';
          remove.addEventListener('click',async()=>{
            if(!confirm('Remover esta publicação da comunidade?'))return;
            remove.disabled=true;
            try{await window.rivalsAuth.request('/api/admin/publicacoes/'+item.id_publicacao,{method:'DELETE'});await load(page);message.textContent='Publicação removida.';}
            catch(error){message.textContent=error.message;remove.disabled=false;}
          });row.append(copy,remove);
        }else{
          const edit=node('button','Editar');edit.type='button';edit.addEventListener('click',()=>openEditor(item));row.append(copy,edit);
        }
        list.append(row);
      }
      message.textContent=data.length?'Selecione um registro para gerenciar.':'Nenhum registro nesta página.';
      previous.disabled=page===1;next.disabled=data.length<(resource==='comunidades'||resource==='publicacoes'?24:100);
    }catch(error){if(current===revision){message.textContent=error.message;previous.disabled=page===1;}}
  }
  function openEditor(item){
    editing={resource,id:item[definitions[resource].id]};const fields=document.getElementById('admin-fields');fields.replaceChildren();
    document.getElementById('admin-error').textContent='';
    for(const [key,title] of Object.entries(definitions[resource].fields)){
      const label=node('label',title),input=node(['bio','descricao'].includes(key)?'textarea':'input');
      input.name=key;input.value=item[key]||'';input.maxLength=key==='nome'?100:key==='username'?50:2000;
      if(['nome','username'].includes(key))input.required=true;
      label.append(input);fields.append(label);
    }
    dialog.showModal();
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;
    try{
      const body=Object.fromEntries(new FormData(form));
      await window.rivalsAuth.request('/api/admin/'+editing.resource+'/'+editing.id,{method:'PATCH',body});
      dialog.close();await load(page);message.textContent='Alterações salvas.';
    }catch(error){document.getElementById('admin-error').textContent=error.message;}
    finally{submit.disabled=false;}
  });
  document.getElementById('admin-cancel').addEventListener('click',()=>dialog.close());
  previous.addEventListener('click',()=>load(page-1));next.addEventListener('click',()=>load(page+1));
  try{
    const status=await window.rivalsAuth.request('/api/admin/sessao');
    if(!status.administrador){message.textContent='Esta área é exclusiva da administração do site.';return;}
    for(const [key,definition] of Object.entries(definitions)){
      const button=node('button',definition.label);button.type='button';button.dataset.resource=key;
      button.addEventListener('click',()=>{resource=key;load();});document.getElementById('admin-tabs').append(button);
    }
    panel.hidden=false;await load();
  }catch(error){message.textContent=error.message;}
});
