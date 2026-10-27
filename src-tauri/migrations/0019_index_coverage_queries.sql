-- Metadata projections: latest job per source and bounded document state counts.
CREATE INDEX index_jobs_source_latest ON index_jobs(source_id,created_at DESC,id DESC);
CREATE INDEX indexed_documents_source_state ON indexed_documents(source_id,state);
