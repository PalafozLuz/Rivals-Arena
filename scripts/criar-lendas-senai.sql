-- Antes: node scripts/criar-contas-demonstracao.js --senai --confirmar
-- Time solicitado com Kaka como capitã e Joice, Edivaldo e PG como integrantes.
BEGIN;
SET LOCAL ROLE authenticated;
DO $senai$
DECLARE captain uuid; team_id bigint; member_id uuid; nick text; current_owner uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('rivals-arena-lendas-senai'));
  SELECT id_jogador INTO STRICT captain FROM public.jogadores WHERE username='kaka';
  PERFORM set_config('request.jwt.claim.sub',captain::text,true);
  SELECT id_time,id_capitao INTO team_id,current_owner FROM public.times WHERE nome='Lendas do SENAI';
  IF team_id IS NULL THEN
    INSERT INTO public.times(nome,id_capitao) VALUES('Lendas do SENAI',captain) RETURNING id_time INTO team_id;
  ELSIF current_owner<>captain THEN RAISE EXCEPTION 'Já existe um time com este nome e outro capitão.';
  END IF;
  FOREACH nick IN ARRAY ARRAY['joice','edivaldo','pg_senai'] LOOP
    SELECT id_jogador INTO STRICT member_id FROM public.jogadores WHERE username=nick;
    PERFORM set_config('request.jwt.claim.sub',member_id::text,true);
    IF nick<>'joice' THEN
      UPDATE public.jogadores SET bio='Conta fictícia de demonstração do Rivals Arena, integrante do time Lendas do SENAI.' WHERE id_jogador=member_id;
    END IF;
    IF NOT EXISTS(SELECT 1 FROM public.contratos WHERE id_jogador=member_id AND id_time=team_id AND status='ativo') THEN
      PERFORM set_config('request.jwt.claim.sub',captain::text,true);
      PERFORM public.gerenciar_membro(team_id,'convidar',nick);
      PERFORM set_config('request.jwt.claim.sub',member_id::text,true);
      PERFORM public.gerenciar_membro(team_id,'aceitar');
    END IF;
  END LOOP;
END;
$senai$;
COMMIT;
