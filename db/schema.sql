CREATE TABLE IF NOT EXISTS groups (
 id uuid PRIMARY KEY,
 name text NOT NULL,
 created timestamptz NOT NULL,
 host_hash text NOT NULL,
 questions jsonb NOT NULL CHECK (jsonb_array_length(questions) BETWEEN 3 AND 25),
 revealed boolean NOT NULL DEFAULT false,
 tallies jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS group_age ON groups(created);
CREATE TABLE IF NOT EXISTS members (
 group_id uuid REFERENCES groups ON DELETE CASCADE,
 slot smallint CHECK(slot BETWEEN 0 AND 29),
 name text NOT NULL,
 joined boolean NOT NULL DEFAULT false,
 completed boolean NOT NULL DEFAULT false,
 prediction_key text,
 PRIMARY KEY (group_id, slot),
 UNIQUE(group_id, name)
);
CREATE TABLE IF NOT EXISTS predictions (
 group_id uuid REFERENCES groups ON DELETE CASCADE,
 id uuid PRIMARY KEY,
 target smallint NOT NULL,
 message text NOT NULL,
 FOREIGN KEY(group_id,target) REFERENCES members ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS presence (visitor uuid PRIMARY KEY, touched timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS presence_time ON presence(touched);
CREATE TABLE IF NOT EXISTS totals (singleton boolean PRIMARY KEY CHECK(singleton),groups int DEFAULT 0,participants int DEFAULT 0,votes bigint DEFAULT 0);
INSERT INTO totals(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS requests (bucket text PRIMARY KEY,expires timestamptz NOT NULL,hits int NOT NULL);

-- College totals survive the removal of all private group records.
ALTER TABLE groups ADD COLUMN IF NOT EXISTS college_id text;
CREATE TABLE IF NOT EXISTS college_scores (
 college_id text PRIMARY KEY,
 participants bigint NOT NULL CHECK (participants > 0)
);
CREATE INDEX IF NOT EXISTS college_order ON college_scores(participants DESC, college_id);
CREATE TABLE IF NOT EXISTS college_competition (
 singleton boolean PRIMARY KEY CHECK(singleton),
 closed boolean NOT NULL DEFAULT false
);
INSERT INTO college_competition(singleton) VALUES (true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS college_suggestions (
 normalized text PRIMARY KEY,
 name text NOT NULL,
 submitted timestamptz NOT NULL DEFAULT now()
);
