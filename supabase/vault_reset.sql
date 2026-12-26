-- ============================================================================
-- Lions YCE — retire une ancienne installation du coffre, AVANT de relancer vault_schema.sql
-- ----------------------------------------------------------------------------
-- Pour un projet où une version précédente du schéma est déjà installée mais où le coffre
-- n'a jamais servi. S'arrête sans rien toucher s'il existe un seul dossier ou un seul fichier.
-- Supabase → SQL Editor → coller ce fichier → Run, puis coller et lancer vault_schema.sql.
-- La liste des intervenants (table staff) est effacée : à saisir de nouveau (docs/VAULT_SETUP.md § 2).
-- Le webhook « vault_notify », lié à la table events, est à recréer aussi (§ 4 bis).
-- ============================================================================
begin;
do $$
declare n bigint; r record;
begin
  if to_regclass('public.dossiers') is not null then
    execute 'select count(*) from public.dossiers' into n;
    if n > 0 then raise exception 'STOP: % application file(s) in the vault. Nothing was changed. Do not reset: ask for an upgrade script.', n; end if;
  end if;
  select count(*) into n from storage.objects where bucket_id = 'dossiers';
  if n > 0 then raise exception 'STOP: % stored file(s) in the vault. Nothing was changed. Do not reset: check them first.', n; end if;

  for r in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'yce\_files\_%' loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
  drop table if exists public.club_inks, public.comments, public.events, public.signatures, public.dossier_files,
    public.dossiers, public.purge_log, public.staff_log, public.staff cascade;
  -- fonctions du coffre, toutes versions (noms fixes : rien d'autre n'est touché)
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.proname in ('my_email', 'mfa_ok', 'is_staff', 'staff_after_change', 'season_end', 'dossiers_before_write',
              'can_see_dossier', 'can_read_file', 'can_read_sheet', 'can_read_ink', 'club_requests', 'is_minor', 'can_upload_id', 'can_upload_dossier',
              'is_purgeable', 'path_dossier', 'path_kind', 'files_after_insert', 'latest_file', 'id_pending', 'missing_documents', 'can_remove_files',
              'dossier_transition', 'dossier_log', 'dossier_purge', 'purge_candidates', 'my_roles') loop
    execute format('drop function if exists %s cascade', r.f);
  end loop;
  drop type if exists public.dossier_status, public.staff_role;
end $$;
commit;
