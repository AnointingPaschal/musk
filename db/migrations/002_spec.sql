-- ============================================================================
-- MUSK — migration 002_spec
-- Spec features: articles, events, broadcast channels, lists, bookmark
-- collections, developer platform, bots, media, support tickets, invoices,
-- moderation cases & appeals.
--
-- Apply with:  psql "$DATABASE_URL" -f db/migrations/002_spec.sql
-- Idempotent (IF NOT EXISTS / ON CONFLICT) so a re-run is safe.
-- db/schema.sql contains the same tables; a fresh install stays equivalent.
-- Requires the 001_initial tables (users, communities, posts, plans, reports).
-- ============================================================================

-- Spec features (migration 002): articles, events, broadcast channels,
-- lists, bookmark collections, developer platform, bots, media, support,
-- billing invoices, moderation cases & appeals
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE article_status AS ENUM ('draft', 'published', 'scheduled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE broadcast_channel_type AS ENUM ('public', 'private');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE dev_app_status AS ENUM ('active', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE webhook_delivery_status AS ENUM ('delivered', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE media_kind AS ENUM ('image', 'video', 'audio', 'document', 'voice');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'resolved');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ticket_priority AS ENUM ('low', 'normal', 'high');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE invoice_status AS ENUM ('paid', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE case_status AS ENUM ('open', 'in_review', 'resolved', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE appeal_status AS ENUM ('open', 'upheld', 'overturned');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS articles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      text NOT NULL,
  slug       citext NOT NULL UNIQUE,
  excerpt    text NOT NULL DEFAULT '',
  body       text NOT NULL DEFAULT '',
  cover_url  text,
  tags       text[] NOT NULL DEFAULT '{}'::text[],
  status     article_status NOT NULL DEFAULT 'draft',
  scheduled_at timestamptz,
  views      integer NOT NULL DEFAULT 0 CHECK (views >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT article_title_length CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT article_body_length CHECK (char_length(body) <= 50000)
);

CREATE TABLE IF NOT EXISTS article_likes (
  article_id uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, user_id)
);

CREATE TABLE IF NOT EXISTS events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text NOT NULL,
  description  text NOT NULL DEFAULT '',
  cover_url    text,
  host_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  community_id uuid REFERENCES communities(id) ON DELETE SET NULL,
  start_at     timestamptz NOT NULL,
  end_at       timestamptz NOT NULL,
  timezone     text NOT NULL DEFAULT 'Africa/Lagos',
  location     text NOT NULL DEFAULT '',
  online       boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT event_title_length CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT event_ends_after_starts CHECK (end_at >= start_at)
);

CREATE TABLE IF NOT EXISTS event_rsvps (
  event_id   uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS broadcast_channels (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        broadcast_channel_type NOT NULL DEFAULT 'public',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT channel_name_length CHECK (char_length(name) BETWEEN 1 AND 100)
);

CREATE TABLE IF NOT EXISTS broadcast_channel_subscribers (
  channel_id uuid NOT NULL REFERENCES broadcast_channels(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, user_id)
);

CREATE TABLE IF NOT EXISTS broadcast_posts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES broadcast_channels(id) ON DELETE CASCADE,
  author_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       text NOT NULL,
  image_url  text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT broadcast_post_length CHECK (char_length(text) BETWEEN 1 AND 5000)
);

CREATE TABLE IF NOT EXISTS account_lists (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  public      boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS account_list_members (
  list_id    uuid NOT NULL REFERENCES account_lists(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, user_id)
);

CREATE TABLE IF NOT EXISTS bookmark_collections (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookmark_collection_posts (
  collection_id uuid NOT NULL REFERENCES bookmark_collections(id) ON DELETE CASCADE,
  post_id       uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, post_id)
);

CREATE TABLE IF NOT EXISTS bookmark_collection_articles (
  collection_id uuid NOT NULL REFERENCES bookmark_collections(id) ON DELETE CASCADE,
  article_id    uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, article_id)
);

CREATE TABLE IF NOT EXISTS developer_apps (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  description   text NOT NULL DEFAULT '',
  redirect_uris text[] NOT NULL DEFAULT '{}'::text[],
  scopes        text[] NOT NULL DEFAULT '{}'::text[],
  client_id     text NOT NULL UNIQUE,
  client_secret_hash text NOT NULL DEFAULT '',
  status        dev_app_status NOT NULL DEFAULT 'active',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dev_app_name_length CHECK (char_length(name) BETWEEN 1 AND 100)
);

CREATE TABLE IF NOT EXISTS api_scopes (
  scope       text PRIMARY KEY,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS webhooks (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id     uuid REFERENCES developer_apps(id) ON DELETE CASCADE,
  owner_id   uuid REFERENCES users(id) ON DELETE CASCADE,
  url        text NOT NULL,
  events     text[] NOT NULL DEFAULT '{}'::text[],
  secret_hash text NOT NULL DEFAULT '',
  active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT webhook_url_length CHECK (char_length(url) BETWEEN 1 AND 500)
);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event      text NOT NULL,
  status     webhook_delivery_status NOT NULL DEFAULT 'delivered',
  http_status integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bots (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  description  text NOT NULL DEFAULT '',
  avatar_color text NOT NULL DEFAULT '#142B4A',
  commands     text[] NOT NULL DEFAULT '{}'::text[],
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bot_installations (
  bot_id       uuid NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bot_id, community_id)
);

CREATE TABLE IF NOT EXISTS media_files (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       text NOT NULL,
  kind       media_kind NOT NULL DEFAULT 'image',
  size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  mime_type  text,
  r2_key     text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_name_length CHECK (char_length(name) BETWEEN 1 AND 255)
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject    text NOT NULL,
  category   text NOT NULL DEFAULT 'general',
  status     ticket_status NOT NULL DEFAULT 'open',
  priority   ticket_priority NOT NULL DEFAULT 'normal',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ticket_subject_length CHECK (char_length(subject) BETWEEN 1 AND 200)
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id  uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       text NOT NULL,
  internal   boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ticket_message_length CHECK (char_length(text) BETWEEN 1 AND 5000)
);

CREATE TABLE IF NOT EXISTS invoices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id    uuid NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
  amount_cents integer NOT NULL DEFAULT 0 CHECK (amount_cents >= 0),
  status     invoice_status NOT NULL DEFAULT 'paid',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Moderation cases: one case per report (or per business/user dispute).
-- reports.target_type is free text in the DB, so 'business' is allowed here
-- even though the frontend store type only lists post/user/community.
CREATE TABLE IF NOT EXISTS cases (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   uuid REFERENCES reports(id) ON DELETE SET NULL,
  target_type text NOT NULL,
  target_id   uuid NOT NULL,
  status      case_status NOT NULL DEFAULT 'open',
  assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
  notes       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appeals (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id    uuid NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason     text NOT NULL,
  status     appeal_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appeal_reason_length CHECK (char_length(reason) BETWEEN 1 AND 5000)
);

DROP TRIGGER IF EXISTS trg_articles_updated_at ON articles;
CREATE TRIGGER trg_articles_updated_at
  BEFORE UPDATE ON articles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_broadcast_channels_updated_at ON broadcast_channels;
CREATE TRIGGER trg_broadcast_channels_updated_at
  BEFORE UPDATE ON broadcast_channels FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_account_lists_updated_at ON account_lists;
CREATE TRIGGER trg_account_lists_updated_at
  BEFORE UPDATE ON account_lists FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_bookmark_collections_updated_at ON bookmark_collections;
CREATE TRIGGER trg_bookmark_collections_updated_at
  BEFORE UPDATE ON bookmark_collections FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_developer_apps_updated_at ON developer_apps;
CREATE TRIGGER trg_developer_apps_updated_at
  BEFORE UPDATE ON developer_apps FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_webhooks_updated_at ON webhooks;
CREATE TRIGGER trg_webhooks_updated_at
  BEFORE UPDATE ON webhooks FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_bots_updated_at ON bots;
CREATE TRIGGER trg_bots_updated_at
  BEFORE UPDATE ON bots FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_support_tickets_updated_at ON support_tickets;
CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_cases_updated_at ON cases;
CREATE TRIGGER trg_cases_updated_at
  BEFORE UPDATE ON cases FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DROP TRIGGER IF EXISTS trg_appeals_updated_at ON appeals;
CREATE TRIGGER trg_appeals_updated_at
  BEFORE UPDATE ON appeals FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_articles_author_id     ON articles(author_id);
CREATE INDEX IF NOT EXISTS idx_articles_slug          ON articles(slug);
CREATE INDEX IF NOT EXISTS idx_articles_status        ON articles(status);
CREATE INDEX IF NOT EXISTS idx_articles_created_at    ON articles(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_article_likes_user_id  ON article_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_events_host_id         ON events(host_id);
CREATE INDEX IF NOT EXISTS idx_events_community_id    ON events(community_id);
CREATE INDEX IF NOT EXISTS idx_events_start_at        ON events(start_at);
CREATE INDEX IF NOT EXISTS idx_event_rsvps_user_id    ON event_rsvps(user_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_channels_owner ON broadcast_channels(owner_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_posts_channel ON broadcast_posts(channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_account_lists_owner_id ON account_lists(owner_id);
CREATE INDEX IF NOT EXISTS idx_bookmark_collections_owner ON bookmark_collections(owner_id);
CREATE INDEX IF NOT EXISTS idx_developer_apps_owner_id ON developer_apps(owner_id);
CREATE INDEX IF NOT EXISTS idx_developer_apps_client_id ON developer_apps(client_id);
CREATE INDEX IF NOT EXISTS idx_webhooks_app_id        ON webhooks(app_id);
CREATE INDEX IF NOT EXISTS idx_webhooks_owner_id      ON webhooks(owner_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook ON webhook_deliveries(webhook_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bot_installations_community ON bot_installations(community_id);
CREATE INDEX IF NOT EXISTS idx_media_files_owner_id   ON media_files(owner_id);
CREATE INDEX IF NOT EXISTS idx_media_files_created_at ON media_files(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON support_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_invoices_user_id       ON invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_plan_id       ON invoices(plan_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status        ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_cases_report_id        ON cases(report_id);
CREATE INDEX IF NOT EXISTS idx_cases_status           ON cases(status);
CREATE INDEX IF NOT EXISTS idx_appeals_case_id        ON appeals(case_id);
CREATE INDEX IF NOT EXISTS idx_appeals_user_id        ON appeals(user_id);

INSERT INTO api_scopes (scope, description) VALUES
  ('read:profile', 'Read the caller''s profile'),
  ('read:posts', 'Read public posts and articles'),
  ('write:posts', 'Create posts on the caller''s behalf'),
  ('read:messages', 'Read the caller''s conversations'),
  ('write:messages', 'Send messages on the caller''s behalf'),
  ('read:events', 'Read events and RSVPs'),
  ('webhooks:manage', 'Create and manage webhooks')
ON CONFLICT (scope) DO NOTHING;
