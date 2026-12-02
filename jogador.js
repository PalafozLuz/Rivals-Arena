document.addEventListener('DOMContentLoaded', async () => {
  const name = document.querySelector('[data-profile-name]');
  const message = document.querySelector('[data-auth-message]');
  const fail = text => {
    name.textContent = 'Perfil indisponível';
    document.querySelector('[data-profile-bio]').textContent = 'Não foi possível exibir este jogador.';
    message.textContent = text; message.hidden = false;
  };
  const id = new URLSearchParams(location.search).get('jogador');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '')) {
    fail('Selecione um jogador para ver o perfil.'); return;
  }
  try {
    const profile = await window.rivalsAuth.request('/api/jogadores/' + encodeURIComponent(id));
    if (!profile) { fail('Jogador não encontrado.'); return; }
    name.textContent = profile.nome || profile.username || 'Jogador';
    document.title = `${profile.username || 'Jogador'} — Rivals Arena`;
    document.querySelector('[data-profile-username]').textContent = '@' + (profile.username || 'jogador');
    document.querySelector('[data-profile-bio]').textContent = profile.bio || 'Este jogador ainda não adicionou uma bio.';
    document.querySelector('[data-profile-wins]').textContent = profile.vitorias ?? 0;
    document.querySelector('[data-profile-ranking]').textContent = profile.pontuacao_ranking ?? 0;
    const avatar = document.querySelector('[data-profile-avatar]');
    avatar.onerror = () => { avatar.onerror = null; avatar.src = 'imagens/avatar-padrao.svg'; };
    if (/^https?:\/\//i.test(profile.avatar_url || '')) avatar.src = profile.avatar_url;
    const banner = document.querySelector('[data-profile-banner]');
    const cover = banner.closest('.profile-cover');
    banner.onload = () => { banner.hidden = false; cover.classList.add('has-custom-banner'); };
    banner.onerror = () => { banner.hidden = true; cover.classList.remove('has-custom-banner'); };
    if (/^https?:\/\//i.test(profile.banner_url || '')) banner.src = profile.banner_url;
    const invites=document.querySelector('[data-profile-invites]');
    try {
      const available=await window.rivalsAuth.request('/api/jogadores/'+encodeURIComponent(id)+'/convite');
      for(const team of available.times || []){
        const button=document.createElement('button');button.type='button';button.className='profile-primary';
        const label=available.times.length>1?'Convidar para '+team.nome:'Convidar para o time';
        button.textContent=team.pendente?'Convite enviado':label;button.disabled=team.pendente;
        button.addEventListener('click',async()=>{
          button.disabled=true;
          try {
            await window.rivalsAuth.request('/api/times/'+team.id_time+'/membros',{method:'POST',body:{acao:'convidar',username:profile.username}});
            button.textContent='Convite enviado';message.textContent='Convite enviado para '+team.nome+'. O jogador pode aceitar em Meus times.';message.hidden=false;
          }catch(error){message.textContent=error.message;message.hidden=false;button.disabled=false;}
        });
        invites.append(button);
      }
      invites.hidden=!invites.childElementCount;
    }catch(error){message.textContent=error.message;message.hidden=false;}
  } catch (error) { fail(error.message || 'Não foi possível carregar o perfil. Tente novamente.'); }
});
