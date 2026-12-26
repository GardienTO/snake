-- Schéma de Snake, appliqué par « npm run db:sync » : il ajoute ce qui manque et ne supprime rien

CREATE TABLE IF NOT EXISTS schema_sync (
	id INTEGER PRIMARY KEY,
	hash TEXT NOT NULL,
	at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS players (
	id SERIAL PRIMARY KEY,
	etwin_id UUID NOT NULL UNIQUE,
	pseudo TEXT NOT NULL,
	tokens INTEGER NOT NULL DEFAULT 0 CHECK (tokens >= 0),
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	bonus_day DATE,                     -- dernier bonus quotidien reçu
	avatar INTEGER NOT NULL DEFAULT 0,  -- version de l'image, 0 sans avatar
	forum_read INTEGER,                 -- messages du forum déjà lus à la première visite
	lotteries INTEGER NOT NULL DEFAULT 0,
	tournaments INTEGER NOT NULL DEFAULT 0,
	banned BOOLEAN NOT NULL DEFAULT FALSE,
	admin BOOLEAN NOT NULL DEFAULT FALSE,
	muted_until TIMESTAMPTZ,            -- forum en lecture seule jusque-là
	seen_at TIMESTAMPTZ                 -- dernière visite, à la minute près
);
ALTER TABLE players ADD COLUMN IF NOT EXISTS twinoid JSONB;     -- stats de l'ancien Snake, si le joueur les montre
ALTER TABLE players ADD COLUMN IF NOT EXISTS favorite JSONB;    -- mains favorites dans l'arène
UPDATE players SET favorite = jsonb_build_array(favorite) WHERE jsonb_typeof(favorite -> 0) = 'number';     -- une seule, avant
ALTER TABLE players ADD COLUMN IF NOT EXISTS rewards JSONB;     -- récompenses déjà annoncées au joueur
CREATE UNIQUE INDEX IF NOT EXISTS players_pseudo ON players (LOWER(pseudo));

CREATE TABLE IF NOT EXISTS avatars (
	player INTEGER PRIMARY KEY REFERENCES players (id) ON DELETE CASCADE,
	image BYTEA NOT NULL
);

-- Historique du porte-monnaie
CREATE TABLE IF NOT EXISTS wallet_history (
	id SERIAL PRIMARY KEY,
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	n INTEGER NOT NULL,
	label TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wallet_history_player ON wallet_history (player, id DESC);

CREATE TABLE IF NOT EXISTS sessions (
	id TEXT PRIMARY KEY,
	player INTEGER REFERENCES players (id) ON DELETE CASCADE,
	data JSONB NOT NULL DEFAULT '{}',
	expires TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires);

-- Une carte jouée revient à minuit : « played » ne compte que pour le jour « played_on »
CREATE TABLE IF NOT EXISTS cards (
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	type SMALLINT NOT NULL,
	n INTEGER NOT NULL CHECK (n >= 0),
	played INTEGER NOT NULL DEFAULT 0,
	played_on DATE,
	PRIMARY KEY (player, type)
);

CREATE TABLE IF NOT EXISTS tournaments (
	id SERIAL PRIMARY KEY,
	state TEXT NOT NULL,  -- signup, draft, play, done, cancelled
	day DATE NOT NULL,
	deadline TIMESTAMPTZ NOT NULL,
	packs JSONB,          -- pendant le draft : file de paquets de chaque place
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournaments_state ON tournaments (state);

CREATE TABLE IF NOT EXISTS tournament_players (
	tournament INTEGER NOT NULL REFERENCES tournaments (id) ON DELETE CASCADE,
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	place SMALLINT NOT NULL,
	cards JSONB NOT NULL DEFAULT '[]',  -- [{ t: type, j: jouée }]
	score INTEGER NOT NULL DEFAULT 0,
	rank SMALLINT,
	PRIMARY KEY (tournament, player),
	UNIQUE (tournament, place)
);
CREATE INDEX IF NOT EXISTS tournament_players_player ON tournament_players (player);

CREATE TABLE IF NOT EXISTS games (
	id SERIAL PRIMARY KEY,
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	tournament INTEGER REFERENCES tournaments (id) ON DELETE SET NULL,
	seed INTEGER NOT NULL,
	hand JSONB NOT NULL,
	started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	ended_at TIMESTAMPTZ,
	state TEXT NOT NULL DEFAULT 'running',  -- running, done, training, refused
	score INTEGER,
	fruits INTEGER,
	duration INTEGER,                       -- millisecondes de jeu
	note TEXT,                              -- motif d'un refus, ou indices de triche à vérifier
	rec TEXT,                               -- commandes, une par image, compressées en base64
	response JSONB
);
ALTER TABLE games ADD COLUMN IF NOT EXISTS version SMALLINT NOT NULL DEFAULT 1;  -- règles du hasard, pour rejouer les anciennes parties
CREATE INDEX IF NOT EXISTS games_best ON games (player, score DESC, id) INCLUDE (ended_at) WHERE state = 'done';
CREATE INDEX IF NOT EXISTS games_tournament ON games (tournament) WHERE tournament IS NOT NULL;
CREATE INDEX IF NOT EXISTS games_to_check ON games (ended_at DESC) WHERE state = 'done' AND note IS NOT NULL;
CREATE INDEX IF NOT EXISTS games_scores ON games (score DESC) WHERE state = 'done';
CREATE INDEX IF NOT EXISTS games_player ON games (player, ended_at DESC);
CREATE INDEX IF NOT EXISTS games_ended ON games (ended_at) WHERE state = 'done';

CREATE TABLE IF NOT EXISTS comments (
	id SERIAL PRIMARY KEY,
	game INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	text TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_game ON comments (game, id);
CREATE INDEX IF NOT EXISTS comments_player ON comments (player, id DESC);

CREATE TABLE IF NOT EXISTS fruits (
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	fruit SMALLINT NOT NULL,
	n INTEGER NOT NULL,
	PRIMARY KEY (player, fruit)
);

CREATE TABLE IF NOT EXISTS quests (
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	card SMALLINT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	PRIMARY KEY (player, card)
);

CREATE TABLE IF NOT EXISTS lotteries (
	day DATE PRIMARY KEY,
	card SMALLINT NOT NULL,
	drawn BOOLEAN NOT NULL DEFAULT FALSE,
	winner INTEGER REFERENCES players (id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS tickets (
	day DATE NOT NULL REFERENCES lotteries (day) ON DELETE CASCADE,
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	n INTEGER NOT NULL,
	PRIMARY KEY (day, player)
);

-- Bazar de Mephistouf : l'offre en cours et ce qu'il est encore prêt à faire aujourd'hui
CREATE TABLE IF NOT EXISTS bazar (
	player INTEGER PRIMARY KEY REFERENCES players (id) ON DELETE CASCADE,
	day DATE NOT NULL,
	mood INTEGER NOT NULL,
	offers INTEGER NOT NULL,
	offer JSONB
);

CREATE TABLE IF NOT EXISTS friends (
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	friend INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	PRIMARY KEY (player, friend)
);

CREATE TABLE IF NOT EXISTS forum_threads (
	id SERIAL PRIMARY KEY,
	title TEXT NOT NULL,
	player INTEGER REFERENCES players (id) ON DELETE CASCADE,
	sticky BOOLEAN NOT NULL DEFAULT FALSE,
	closed BOOLEAN NOT NULL DEFAULT FALSE,
	last_post_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS forum_threads_order ON forum_threads (sticky DESC, last_post_at DESC);
CREATE TABLE IF NOT EXISTS forum_posts (
	id SERIAL PRIMARY KEY,
	thread INTEGER NOT NULL REFERENCES forum_threads (id) ON DELETE CASCADE,
	player INTEGER REFERENCES players (id) ON DELETE CASCADE,
	text TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	edited_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS forum_posts_thread ON forum_posts (thread, id);
CREATE INDEX IF NOT EXISTS forum_posts_player ON forum_posts (player, id DESC);
CREATE TABLE IF NOT EXISTS forum_reads (
	player INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	thread INTEGER NOT NULL REFERENCES forum_threads (id) ON DELETE CASCADE,
	last_id INTEGER NOT NULL,
	PRIMARY KEY (player, thread)
);

-- Forum relié à celui d'Eternaltwin : ids là-bas, et nom de l'auteur, qui n'a peut-être jamais joué ici
ALTER TABLE forum_threads
	ALTER COLUMN player DROP NOT NULL,
	ADD COLUMN IF NOT EXISTS author TEXT,
	ADD COLUMN IF NOT EXISTS etwin_id UUID UNIQUE,
	ADD COLUMN IF NOT EXISTS etwin_seen TEXT;  -- état dans la liste à la dernière lecture
ALTER TABLE forum_posts
	ALTER COLUMN player DROP NOT NULL,
	ADD COLUMN IF NOT EXISTS author TEXT,
	ADD COLUMN IF NOT EXISTS etwin_id UUID UNIQUE,
	ADD COLUMN IF NOT EXISTS etwin_version UUID;

-- Administration : réglages (valeur en JSON) et journal
CREATE TABLE IF NOT EXISTS settings (
	key TEXT PRIMARY KEY,
	value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_log (
	id SERIAL PRIMARY KEY,
	admin TEXT NOT NULL,
	action TEXT NOT NULL,
	target INTEGER REFERENCES players (id) ON DELETE SET NULL,
	target_name TEXT,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_log_target ON admin_log (target, id DESC);
