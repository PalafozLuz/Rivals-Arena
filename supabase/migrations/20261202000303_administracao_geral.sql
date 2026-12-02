-- Aplicar após schema.sql, migrations/001..004 e migrações anteriores do Supabase.
BEGIN;
CREATE SCHEMA IF NOT EXISTS arena_privado;
REVOKE ALL ON SCHEMA arena_privado FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA arena_privado TO authenticated;
CREATE TABLE arena_privado.administradores (
 id_jogador uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE arena_privado.administradores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON arena_privado.administradores FROM PUBLIC, anon, authenticated;
CREATE FUNCTION arena_privado.usuario_administrador() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
 SELECT 1 FROM arena_privado.administradores WHERE id_jogador=(SELECT auth.uid()))
$$;
REVOKE ALL ON FUNCTION arena_privado.usuario_administrador() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION arena_privado.usuario_administrador() TO authenticated;
CREATE FUNCTION public.usuario_administrador() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT arena_privado.usuario_administrador()
$$;
REVOKE ALL ON FUNCTION public.usuario_administrador() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.usuario_administrador() TO authenticated;
CREATE POLICY administracao_update ON public.jogadores FOR UPDATE TO authenticated
 USING ((SELECT public.usuario_administrador())) WITH CHECK ((SELECT public.usuario_administrador()));
CREATE POLICY administracao_update ON public.times FOR UPDATE TO authenticated
 USING ((SELECT public.usuario_administrador())) WITH CHECK ((SELECT public.usuario_administrador()));
CREATE POLICY administracao_update ON public.campeonatos FOR UPDATE TO authenticated
 USING ((SELECT public.usuario_administrador())) WITH CHECK ((SELECT public.usuario_administrador()));
CREATE POLICY administracao_update ON public.comunidades FOR UPDATE TO authenticated
 USING ((SELECT public.usuario_administrador())) WITH CHECK ((SELECT public.usuario_administrador()));
CREATE POLICY administracao_moderar ON public.publicacoes FOR DELETE TO authenticated USING ((SELECT public.usuario_administrador()));
GRANT UPDATE(id_criador) ON public.campeonatos TO authenticated;
CREATE OR REPLACE FUNCTION public.proteger_edicao_campeonato()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NEW.id_criador IS DISTINCT FROM OLD.id_criador AND NOT public.usuario_administrador() THEN
        RAISE EXCEPTION 'Somente a administração pode transferir a organização';
    END IF;
    IF (NEW.nome,NEW.jogo,NEW.descricao,NEW.formato,NEW.max_times,NEW.data_inicio,NEW.data_fim,NEW.taxa_inscricao,NEW.premio)
       IS DISTINCT FROM
       (OLD.nome,OLD.jogo,OLD.descricao,OLD.formato,OLD.max_times,OLD.data_inicio,OLD.data_fim,OLD.taxa_inscricao,OLD.premio) THEN
        IF (OLD.status NOT IN ('rascunho','aberto') OR EXISTS (
            SELECT 1 FROM public.partidas WHERE id_campeonato=OLD.id_campeonato
        )) AND NOT (public.usuario_administrador() AND
            (NEW.jogo,NEW.formato,NEW.max_times,NEW.data_inicio,NEW.data_fim,NEW.taxa_inscricao,NEW.premio)
            IS NOT DISTINCT FROM
            (OLD.jogo,OLD.formato,OLD.max_times,OLD.data_inicio,OLD.data_fim,OLD.taxa_inscricao,OLD.premio)
        ) THEN RAISE EXCEPTION 'Edição permitida somente antes de gerar confrontos'; END IF;
        IF NEW.formato NOT IN ('eliminatoria','pontos_corridos') THEN
            RAISE EXCEPTION 'Escolha eliminatória ou pontos corridos';
        END IF;
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status IN ('encerrado','cancelado') OR
           (OLD.status='em_andamento' AND NEW.status IN ('rascunho','aberto')) THEN
            RAISE EXCEPTION 'O campeonato não pode ser reaberto';
        END IF;
        IF NEW.status='encerrado' AND (OLD.status <> 'em_andamento' OR NOT EXISTS (
            SELECT 1 FROM public.partidas WHERE id_campeonato=OLD.id_campeonato
        ) OR EXISTS (SELECT 1 FROM public.partidas WHERE id_campeonato=OLD.id_campeonato AND status <> 'finalizada')) THEN
            RAISE EXCEPTION 'Conclua todas as partidas antes de encerrar';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.proteger_edicao_campeonato() FROM PUBLIC,anon,authenticated;
COMMIT;
