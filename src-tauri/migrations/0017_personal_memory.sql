CREATE TABLE personal_memories (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('PREFERENCE','FACT','DECISION','SESSION_SUMMARY','CONTEXT')),
 content TEXT NOT NULL CHECK(length(CAST(content AS BLOB)) BETWEEN 1 AND 16384),
 status TEXT NOT NULL CHECK(status IN ('PROPOSED','CONFIRMED','SUPERSEDED','ARCHIVED')),
 source TEXT NOT NULL CHECK(source IN ('USER','SYSTEM','IMPORT','MODEL')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 supersedes_id TEXT REFERENCES personal_memories(id) ON DELETE RESTRICT,
 created_by_subject_id TEXT NOT NULL REFERENCES access_subjects(id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX personal_memory_successor ON personal_memories(supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX personal_memory_status ON personal_memories(status,updated_at);
CREATE TABLE memory_annotations (
 id TEXT PRIMARY KEY, personal_memory_id TEXT REFERENCES personal_memories(id) ON DELETE RESTRICT,
 memory_entry_id TEXT REFERENCES memory_entries(id) ON DELETE RESTRICT,
 status TEXT NOT NULL CHECK(status IN ('PROPOSED','CONFIRMED','SUPERSEDED')), reason TEXT NOT NULL CHECK(length(reason)<=1024),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK((personal_memory_id IS NOT NULL)+(memory_entry_id IS NOT NULL)=1),
 UNIQUE(personal_memory_id), UNIQUE(memory_entry_id)
);
CREATE TABLE memory_evidence (
 id TEXT PRIMARY KEY, personal_memory_id TEXT REFERENCES personal_memories(id) ON DELETE RESTRICT,
 memory_entry_id TEXT REFERENCES memory_entries(id) ON DELETE RESTRICT,
 event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
 document_id TEXT REFERENCES indexed_documents(id) ON DELETE RESTRICT,
 revision_id TEXT REFERENCES document_revisions(id) ON DELETE RESTRICT,
 observed_hash TEXT CHECK(observed_hash IS NULL OR (length(observed_hash)=64 AND observed_hash NOT GLOB '*[^0-9a-f]*')),
 start_offset INTEGER CHECK(start_offset>=0), end_offset INTEGER CHECK(end_offset>=start_offset),
 observed_at TEXT NOT NULL, origin TEXT NOT NULL CHECK(length(origin) BETWEEN 1 AND 120),
 CHECK((personal_memory_id IS NOT NULL)+(memory_entry_id IS NOT NULL)=1),
 CHECK(event_id IS NOT NULL OR (document_id IS NOT NULL AND revision_id IS NOT NULL AND observed_hash IS NOT NULL AND start_offset IS NOT NULL AND end_offset IS NOT NULL))
);
CREATE INDEX memory_evidence_personal ON memory_evidence(personal_memory_id);
