-- ============================================================================
-- MUSK — PostgreSQL schema
-- Premium communication + social app: chat, feed, communities, live rooms,
-- moments, workspace, business, calls, notifications, admin, billing, AI.
--
-- Apply with:  psql "$DATABASE_URL" -f db/schema.sql
-- Or run the versioned copy: db/migrations/001_initial.sql
-- Requires PostgreSQL 14+ (gen_random_uuid, citext, pgcrypto).
-- This schema is the source of truth; 001_initial.sql is an identical copy.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('user', 'admin', 'moderator', 'support');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE user_status AS ENUM ('active', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE conversation_type AS ENUM ('dm', 'group');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE message_kind AS ENUM ('text', 'image', 'file', 'voice');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE moment_audience AS ENUM ('everyone', 'followers', 'close');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('none', 'pending', 'verified', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE report_status AS ENUM ('open', 'resolved', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE live_room_kind AS ENUM ('audio', 'video');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE live_participant_role AS ENUM ('speaker', 'audience');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE task_status AS ENUM ('todo', 'doing', 'done');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE channel_type AS ENUM ('text', 'announcement');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE call_kind AS ENUM ('audio', 'video');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE call_direction AS ENUM ('in', 'out');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_kind AS ENUM ('user', 'business');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_request_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE community_member_role AS ENUM ('owner', 'admin', 'member');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE conversation_member_role AS ENUM ('owner', 'admin', 'member');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Users & sessions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      citext NOT NULL UNIQUE,
  email         citext NOT NULL UNIQUE,
  display_name  text NOT NULL,
  bio           text NOT NULL DEFAULT '',
  avatar_url    text,
  password_hash text NOT NULL,
  avatar_color  text NOT NULL DEFAULT '#7857FF',
  verified      boolean NOT NULL DEFAULT false,
  role          user_role NOT NULL DEFAULT 'user',
  status        user_status NOT NULL DEFAULT 'active',
  privacy       jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_seen_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT username_not_blank CHECK (length(trim(username::text)) > 0),
  CONSTRAINT email_not_blank    CHECK (length(trim(email::text)) > 0)
);

CREATE TABLE IF NOT EXISTS sessions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device             text,
  ip                 inet,
  location           text,
  refresh_token_hash text NOT NULL,
  expires_at         timestamptz NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Conversations & messages
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type         conversation_type NOT NULL DEFAULT 'dm',
  name         text,
  avatar_color text NOT NULL DEFAULT '#7857FF',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            conversation_member_role NOT NULL DEFAULT 'member',
  muted           boolean NOT NULL DEFAULT false,
  archived        boolean NOT NULL DEFAULT false,
  last_read_at    timestamptz,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id    uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind               message_kind NOT NULL DEFAULT 'text',
  text               text NOT NULL DEFAULT '',
  attachment_url     text,
  attachment_name    text,
  voice_duration_sec integer CHECK (voice_duration_sec IS NULL OR voice_duration_sec >= 0),
  reply_to_id        uuid REFERENCES messages(id) ON DELETE SET NULL,
  edited             boolean NOT NULL DEFAULT false,
  deleted            boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_text_length CHECK (char_length(text) <= 5000)
);

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS message_reads (
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Feed: posts, comments, polls
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS posts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text          text NOT NULL DEFAULT '',
  image_url     text,
  community_id  uuid REFERENCES communities(id) ON DELETE SET NULL,
  channel_id    uuid REFERENCES channels(id) ON DELETE SET NULL,
  reported      boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT post_text_length CHECK (char_length(text) <= 5000)
);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS post_reactions (
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS post_reposts (
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS post_saves (
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comment_text_length CHECK (char_length(text) <= 2000)
);

CREATE TABLE IF NOT EXISTS polls (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id   uuid NOT NULL UNIQUE REFERENCES posts(id) ON DELETE CASCADE,
  question  text NOT NULL,
  ends_at   timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS poll_options (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id    uuid NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  label      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS poll_votes (
  option_id  uuid NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (option_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Communities & channels
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS communities (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  category    text NOT NULL DEFAULT 'general',
  color       text NOT NULL DEFAULT '#7857FF',
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS community_members (
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         community_member_role NOT NULL DEFAULT 'member',
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

CREATE TABLE IF NOT EXISTS channels (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  name         text NOT NULL,
  description  text NOT NULL DEFAULT '',
  type         channel_type NOT NULL DEFAULT 'text',
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Live rooms
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS live_rooms (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text NOT NULL,
  host_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind         live_room_kind NOT NULL DEFAULT 'audio',
  topic        text NOT NULL DEFAULT '',
  scheduled_at timestamptz,
  live         boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS live_room_participants (
  room_id     uuid NOT NULL REFERENCES live_rooms(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        live_participant_role NOT NULL DEFAULT 'audience',
  hand_raised boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS live_room_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id    uuid NOT NULL REFERENCES live_rooms(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_message_length CHECK (char_length(text) <= 2000)
);

-- ---------------------------------------------------------------------------
-- Moments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS moments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL DEFAULT 'text',
  text       text NOT NULL DEFAULT '',
  image_url  text,
  audience   moment_audience NOT NULL DEFAULT 'everyone',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Workspace: teams, projects, tasks, files
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS teams (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  color       text NOT NULL DEFAULT '#7857FF',
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id    uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS projects (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  notes       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title       text NOT NULL,
  status      task_status NOT NULL DEFAULT 'todo',
  assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
  due_at      timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS team_files (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name        text NOT NULL,
  size_bytes  bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  mime_type   text,
  r2_key      text,
  uploaded_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Business
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS businesses (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                text NOT NULL,
  category            text NOT NULL DEFAULT 'general',
  description         text NOT NULL DEFAULT '',
  verified            boolean NOT NULL DEFAULT false,
  verification_status verification_status NOT NULL DEFAULT 'none',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS business_members (
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, user_id)
);

CREATE TABLE IF NOT EXISTS business_announcements (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title       text NOT NULL,
  body        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL,
  title      text NOT NULL,
  body       text NOT NULL DEFAULT '',
  actor_id   uuid REFERENCES users(id) ON DELETE SET NULL,
  read       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id       uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  likes         boolean NOT NULL DEFAULT true,
  follows       boolean NOT NULL DEFAULT true,
  messages      boolean NOT NULL DEFAULT true,
  mentions      boolean NOT NULL DEFAULT true,
  announcements boolean NOT NULL DEFAULT true,
  live          boolean NOT NULL DEFAULT true,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Calls
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS calls (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  peer_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind         call_kind NOT NULL DEFAULT 'audio',
  direction    call_direction NOT NULL DEFAULT 'out',
  duration_sec integer NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  missed       boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Moderation, admin, platform
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type text NOT NULL,
  target_id   uuid NOT NULL,
  reason      text NOT NULL,
  status      report_status NOT NULL DEFAULT 'open',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action     text NOT NULL,
  detail     text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  prefix       text NOT NULL,
  key_hash     text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked      boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS announcements (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      text NOT NULL,
  body       text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feature_flags (
  key         text PRIMARY KEY,
  enabled     boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ai_config (
  id            integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  default_model text NOT NULL DEFAULT 'anthropic/claude-3.5-sonnet',
  models        text[] NOT NULL DEFAULT ARRAY['anthropic/claude-3.5-sonnet']::text[],
  enabled       boolean NOT NULL DEFAULT false,
  temperature   numeric(3,2) NOT NULL DEFAULT 0.70 CHECK (temperature >= 0 AND temperature <= 2),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plans (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name               text NOT NULL UNIQUE,
  price_monthly_cents integer NOT NULL DEFAULT 0 CHECK (price_monthly_cents >= 0),
  features           text[] NOT NULL DEFAULT '{}'::text[],
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id    uuid NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
  active     boolean NOT NULL DEFAULT true,
  started_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS verification_requests (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       verification_kind NOT NULL DEFAULT 'user',
  status     verification_request_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Social graph
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS follows (
  follower_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT no_self_follow CHECK (follower_id <> following_id)
);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT no_self_block CHECK (blocker_id <> blocked_id)
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_posts_updated_at ON posts;
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON posts FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_communities_updated_at ON communities;
CREATE TRIGGER trg_communities_updated_at
  BEFORE UPDATE ON communities FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON conversations;
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_messages_updated_at ON messages;
CREATE TRIGGER trg_messages_updated_at
  BEFORE UPDATE ON messages FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_comments_updated_at ON comments;
CREATE TRIGGER trg_comments_updated_at
  BEFORE UPDATE ON comments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_live_rooms_updated_at ON live_rooms;
CREATE TRIGGER trg_live_rooms_updated_at
  BEFORE UPDATE ON live_rooms FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_teams_updated_at ON teams;
CREATE TRIGGER trg_teams_updated_at
  BEFORE UPDATE ON teams FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_businesses_updated_at ON businesses;
CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON businesses FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_reports_updated_at ON reports;
CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON reports FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_verification_requests_updated_at ON verification_requests;
CREATE TRIGGER trg_verification_requests_updated_at
  BEFORE UPDATE ON verification_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON notification_preferences FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_ai_config_updated_at ON ai_config;
CREATE TRIGGER trg_ai_config_updated_at
  BEFORE UPDATE ON ai_config FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Indexes — every foreign key, created_at desc, and the hot query paths
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_sessions_user_id            ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at         ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_conversation_members_user   ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id          ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_reply_to_id        ON messages(reply_to_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at         ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_message_reactions_user_id   ON message_reactions(user_id);
CREATE INDEX IF NOT EXISTS idx_message_reads_user_id       ON message_reads(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_author_id             ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_community_id          ON posts(community_id);
CREATE INDEX IF NOT EXISTS idx_posts_channel_id            ON posts(channel_id);
CREATE INDEX IF NOT EXISTS idx_posts_created_at            ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_text_search           ON posts USING gin (to_tsvector('english', coalesce(text, '')));
CREATE INDEX IF NOT EXISTS idx_post_likes_user_id          ON post_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_post_reactions_user_id      ON post_reactions(user_id);
CREATE INDEX IF NOT EXISTS idx_post_reposts_user_id        ON post_reposts(user_id);
CREATE INDEX IF NOT EXISTS idx_post_saves_user_id          ON post_saves(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_post_id            ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_comments_author_id          ON comments(author_id);
CREATE INDEX IF NOT EXISTS idx_comments_created_at         ON comments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_polls_post_id               ON polls(post_id);
CREATE INDEX IF NOT EXISTS idx_poll_options_poll_id        ON poll_options(poll_id);
CREATE INDEX IF NOT EXISTS idx_poll_votes_user_id          ON poll_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_communities_owner_id        ON communities(owner_id);
CREATE INDEX IF NOT EXISTS idx_communities_created_at      ON communities(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_members_user_id   ON community_members(user_id);
CREATE INDEX IF NOT EXISTS idx_channels_community_id       ON channels(community_id);
CREATE INDEX IF NOT EXISTS idx_live_rooms_host_id          ON live_rooms(host_id);
CREATE INDEX IF NOT EXISTS idx_live_rooms_created_at       ON live_rooms(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_live_room_participants_user ON live_room_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_live_room_messages_room_id  ON live_room_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_live_room_messages_user_id  ON live_room_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_live_room_messages_created  ON live_room_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moments_author_id           ON moments(author_id);
CREATE INDEX IF NOT EXISTS idx_moments_expires_at          ON moments(expires_at);
CREATE INDEX IF NOT EXISTS idx_moments_created_at          ON moments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teams_owner_id              ON teams(owner_id);
CREATE INDEX IF NOT EXISTS idx_team_members_user_id        ON team_members(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_team_id            ON projects(team_id);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id            ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_id           ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tasks_due_at                ON tasks(due_at);
CREATE INDEX IF NOT EXISTS idx_team_files_team_id          ON team_files(team_id);
CREATE INDEX IF NOT EXISTS idx_team_files_uploaded_by      ON team_files(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_businesses_owner_id         ON businesses(owner_id);
CREATE INDEX IF NOT EXISTS idx_business_members_user_id    ON business_members(user_id);
CREATE INDEX IF NOT EXISTS idx_business_announcements_business ON business_announcements(business_id);
CREATE INDEX IF NOT EXISTS idx_business_announcements_created ON business_announcements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read     ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created  ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_actor_id      ON notifications(actor_id);
CREATE INDEX IF NOT EXISTS idx_calls_user_id               ON calls(user_id);
CREATE INDEX IF NOT EXISTS idx_calls_peer_id               ON calls(peer_id);
CREATE INDEX IF NOT EXISTS idx_calls_created_at            ON calls(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_reporter_id         ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_status              ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_created_at          ON reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_id         ON audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at       ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_author_id     ON announcements(author_id);
CREATE INDEX IF NOT EXISTS idx_announcements_created_at    ON announcements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id       ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id       ON subscriptions(plan_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_user  ON verification_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_status ON verification_requests(status);
CREATE INDEX IF NOT EXISTS idx_follows_following_id        ON follows(following_id);
CREATE INDEX IF NOT EXISTS idx_blocks_blocked_id           ON blocks(blocked_id);
CREATE INDEX IF NOT EXISTS idx_users_created_at            ON users(created_at DESC);

-- ---------------------------------------------------------------------------
-- Row Level Security — notes
-- ---------------------------------------------------------------------------
-- RLS is intentionally NOT enabled by default here: the Worker connects with
-- a single service role and enforces authorisation in application code
-- (session -> role -> route checks). If you expose Postgres directly to
-- clients (e.g. Supabase / PostgREST), enable RLS per table and add policies
-- such as the examples below, then connect with the authenticated user's JWT.
--
--   ALTER TABLE users ENABLE ROW LEVEL SECURITY;
--   ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
--   ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
--   ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
--
--   -- A user can read/update only their own profile row.
--   CREATE POLICY users_self ON users
--     USING (id = auth.uid()) WITH CHECK (id = auth.uid());
--   -- Messages are visible only to members of the conversation.
--   CREATE POLICY messages_member_read ON messages FOR SELECT
--     USING (EXISTS (SELECT 1 FROM conversation_members m
--                    WHERE m.conversation_id = messages.conversation_id
--                      AND m.user_id = auth.uid()));
--   -- Public posts are readable by anyone; authors can edit their own.
--   CREATE POLICY posts_public_read ON posts FOR SELECT USING (true);
--   CREATE POLICY posts_author_write ON posts FOR UPDATE
--     USING (author_id = auth.uid()) WITH CHECK (author_id = auth.uid());
--   -- Notifications belong to one user only.
--   CREATE POLICY notifications_owner ON notifications
--     USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
--   -- Admin tables (audit_logs, api_keys, feature_flags, ai_config) should
--   -- have NO client-facing policy at all: service role only.

-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Seed data — plans, feature flags, AI config
-- ---------------------------------------------------------------------------
INSERT INTO plans (name, price_monthly_cents, features) VALUES
  ('Free', 0, ARRAY['Chat and feed', 'Join communities', 'Moments', 'Basic workspace']),
  ('Plus', 900, ARRAY['Everything in Free', 'Live rooms', 'AI assistant', 'Business pages', 'Priority support']),
  ('Pro', 1900, ARRAY['Everything in Plus', 'Advanced workspace', 'Analytics', 'API access', 'Verified badge eligibility'])
ON CONFLICT (name) DO NOTHING;

INSERT INTO feature_flags (key, enabled, description) VALUES
  ('liveRooms', true, 'Live audio/video rooms'),
  ('moments', true, 'Ephemeral moments (24h)'),
  ('aiAssistant', true, 'AI assistant and AI tools'),
  ('business', true, 'Business pages and announcements'),
  ('workspace', true, 'Teams, projects and tasks'),
  ('calls', true, 'Audio and video calls'),
  ('polls', true, 'Polls on posts'),
  ('articles', true, 'Long-form articles'),
  ('events', true, 'Events with RSVPs'),
  ('channels', true, 'Broadcast channels'),
  ('developer', true, 'Developer Centre and developer APIs'),
  ('bots', true, 'Bots installed in communities'),
  ('media', true, 'Media library'),
  ('lists', true, 'Account lists'),
  ('bookmarks', true, 'Bookmark collections')
ON CONFLICT (key) DO NOTHING;

INSERT INTO ai_config (id, default_model, models, enabled, temperature) VALUES
  (1, 'anthropic/claude-3.5-sonnet',
   ARRAY['anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini']::text[],
   false, 0.70)
ON CONFLICT (id) DO NOTHING;
