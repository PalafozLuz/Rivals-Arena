-- Executar uma vez no SQL Editor administrativo, após a migração de administração.
-- A permissão fica vinculada ao ID da conta, mesmo se o nome de usuário mudar.
-- Esta correção se aplica ao banco original do Rivals Arena.
BEGIN;
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.jogadores WHERE id_jogador='223b79be-bcbf-425f-b8d9-b31d90f27af5' AND lower(username)='palafozluz') THEN
  RAISE EXCEPTION 'Conta palafozluz original não encontrada; nenhuma alteração aplicada';
 END IF;
END;
$$;
INSERT INTO arena_privado.administradores(id_jogador)
VALUES('223b79be-bcbf-425f-b8d9-b31d90f27af5') ON CONFLICT DO NOTHING;
SET LOCAL ROLE authenticated;
DO $$
DECLARE captain uuid; team bigint; cup record;
BEGIN
 SELECT id_time,id_capitao INTO STRICT team,captain FROM public.times WHERE id_time=18 AND nome='Loud';
 IF captain<>'223b79be-bcbf-425f-b8d9-b31d90f27af5' THEN
  IF captain<>'24bb475c-f010-410f-8ee9-0927f2b0623b' THEN RAISE EXCEPTION 'Capitão da Loud inesperado'; END IF;
  PERFORM set_config('request.jwt.claim.sub',captain::text,true);
  PERFORM public.gerenciar_membro(team,'transferir',NULL,'223b79be-bcbf-425f-b8d9-b31d90f27af5');
 END IF;
 PERFORM set_config('request.jwt.claim.sub','223b79be-bcbf-425f-b8d9-b31d90f27af5',true);
 FOR cup IN SELECT * FROM (VALUES
  (13,'Demo Arena - Copa Valorant','Copa Valorant Rivals'),
  (14,'Demo Arena - Liga League of Legends','Liga League of Legends Rivals'),
  (15,'Demo Arena - Copa Fortnite','Copa Fortnite Rivals')
 ) AS entries(id,old_name,new_name) LOOP
  IF NOT EXISTS(SELECT 1 FROM public.campeonatos WHERE id_campeonato=cup.id AND nome IN (cup.old_name,cup.new_name)
    AND id_criador IN ('a6fd3928-6408-41fe-8849-9c022045c9ff','223b79be-bcbf-425f-b8d9-b31d90f27af5')) THEN
   RAISE EXCEPTION 'Campeonato inesperado: %',cup.id;
  END IF;
  UPDATE public.campeonatos SET nome=cup.new_name,id_criador='223b79be-bcbf-425f-b8d9-b31d90f27af5' WHERE id_campeonato=cup.id;
 END LOOP;
END;
$$;
COMMIT;
