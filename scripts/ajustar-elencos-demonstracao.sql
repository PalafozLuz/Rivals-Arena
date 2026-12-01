-- Antes: criar-contas-demonstracao.js --elencos --confirmar.
-- Requer palafozluz e cardoso cadastrados e o conjunto inicial de demonstração.
-- Preserva pontuações e vínculos encerrados; não concede pontos retroativos.
BEGIN;
SET LOCAL ROLE authenticated;
DO $rosters$
DECLARE cup_id bigint; organizer uuid; game record; target record; old_team bigint;
  target_team bigint; captain uuid; player uuid; nick text; actual_nick text; count_members integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('rivals-arena-elencos-cinco-v1'));
  SELECT id_campeonato,id_criador INTO STRICT cup_id,organizer FROM public.campeonatos
    WHERE nome='Demo Arena - Liga League of Legends';
  IF (SELECT username FROM public.jogadores WHERE id_jogador=organizer)<>'mrliodas' THEN RAISE EXCEPTION 'Organizador inesperado.'; END IF;
  PERFORM set_config('request.jwt.claim.sub',organizer::text,true);
  FOR game IN SELECT id_partida FROM public.partidas WHERE id_campeonato=cup_id AND NOT resultado_processado ORDER BY rodada,numero_partida LOOP
    PERFORM public.registrar_resultado(game.id_partida,2,1);
  END LOOP;
  -- Murilo transfere a capitania dos Sentinels para Thalles antes de sair.
  SELECT id_time,id_capitao INTO STRICT target_team,captain FROM public.times WHERE nome='Sentinels';
  SELECT id_jogador INTO STRICT player FROM public.jogadores WHERE username='tperdeprojon';
  IF captain<>player THEN
    IF (SELECT username FROM public.jogadores WHERE id_jogador=captain)<>'murilogameplays' THEN RAISE EXCEPTION 'Capitão inesperado nos Sentinels.'; END IF;
    PERFORM set_config('request.jwt.claim.sub',captain::text,true);
    PERFORM public.gerenciar_membro(target_team,'transferir',NULL,player);
  END IF;
  SELECT id_jogador INTO STRICT player FROM public.jogadores WHERE username='murilogameplays';
  IF EXISTS(SELECT 1 FROM public.contratos WHERE id_time=target_team AND id_jogador=player AND status='ativo') THEN
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    PERFORM public.gerenciar_membro(target_team,'sair');
  END IF;
  FOR target IN SELECT * FROM (VALUES
    ('Loud',ARRAY['emolgaex19','palafozluz','cardoso','murilogameplays','lipaoBr']),
    ('Furia',ARRAY['angelo_cheese','veelamour','rafa_arena','bruno_arena','ana_arena']),
    ('Mines',ARRAY['isaquegnking','fidalgo_lara','vini_arena','bia_arena','gui_arena']),
    ('Sentinels',ARRAY['tperdeprojon','duda_arena','enzo_arena','nina_arena','caio_arena'])
  ) AS lineups(team_name,usernames) LOOP
    SELECT id_time,id_capitao INTO STRICT target_team,captain FROM public.times WHERE nome=target.team_name;
    FOREACH nick IN ARRAY target.usernames LOOP
      SELECT id_jogador,username INTO STRICT player,actual_nick FROM public.jogadores WHERE lower(username)=lower(nick);
      IF NOT EXISTS(SELECT 1 FROM public.contratos WHERE id_time=target_team AND id_jogador=player AND status='ativo') THEN
        IF EXISTS(SELECT 1 FROM public.contratos WHERE id_time<>target_team AND id_jogador=player AND status='ativo') THEN RAISE EXCEPTION 'Jogador % já está em outro time.',nick; END IF;
        PERFORM set_config('request.jwt.claim.sub',captain::text,true);
        IF NOT EXISTS(SELECT 1 FROM public.contratos WHERE id_time=target_team AND id_jogador=player AND status='pendente') THEN
          PERFORM public.gerenciar_membro(target_team,'convidar',actual_nick);
        END IF;
        PERFORM set_config('request.jwt.claim.sub',player::text,true);
        PERFORM public.gerenciar_membro(target_team,'aceitar');
      END IF;
    END LOOP;
    SELECT count(*) INTO count_members FROM public.contratos WHERE id_time=target_team AND status='ativo';
    IF count_members<>5 THEN RAISE EXCEPTION 'O time % não ficou com cinco jogadores.',target.team_name; END IF;
    -- Times com cinco integrantes não disputam a copa de Fortnite com limite de quatro.
    PERFORM set_config('request.jwt.claim.sub',captain::text,true);
    UPDATE public.inscricoes SET status='cancelada'
      WHERE id_time=target_team AND status IN ('pendente','aprovada') AND id_campeonato IN (
        SELECT id_campeonato FROM public.campeonatos WHERE nome='Demo Arena - Copa Fortnite' AND status='aberto');
  END LOOP;
  FOR nick IN SELECT unnest(ARRAY['rafa_arena','bruno_arena','ana_arena','vini_arena','bia_arena','gui_arena','duda_arena','enzo_arena','nina_arena','caio_arena']) LOOP
    SELECT id_jogador INTO STRICT player FROM public.jogadores WHERE username=nick;
    PERFORM set_config('request.jwt.claim.sub',player::text,true);
    UPDATE public.jogadores SET bio='Conta fictícia de demonstração do Rivals Arena, usada para completar os elencos de cinco jogadores.' WHERE id_jogador=player;
  END LOOP;
END;
$rosters$;
COMMIT;
