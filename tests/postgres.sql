\set ON_ERROR_STOP on
BEGIN;
\ir ../db/001-foundation.sql
\ir ../db/001-postgres.sql
\ir ../db/001-seed.sql
\ir ../db/001-foundation.sql
\ir ../db/001-postgres.sql
\ir ../db/001-seed.sql
DO $$
BEGIN
  IF (SELECT count(*) FROM plots WHERE season_id='2027-X')<>16 OR
     (SELECT count(*) FROM plots WHERE zone='TN')<>36 OR
     (SELECT count(*) FROM plots)<>181 THEN RAISE EXCEPTION 'wrong layout'; END IF;
  INSERT INTO measurements VALUES ('m','2027-X','A01','A','NODE1',1,'soil',50,NULL,NULL,NULL);
  BEGIN
    UPDATE measurements SET value=0;
    RAISE EXCEPTION 'overwrite accepted' USING ERRCODE='23000';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'append-only' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE plots SET treatment='CT3' WHERE plot_id='CT1-1';
    RAISE EXCEPTION 'cross treatment';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$$;
SELECT season_id,count(*) FROM plots GROUP BY season_id ORDER BY season_id;
ROLLBACK;
