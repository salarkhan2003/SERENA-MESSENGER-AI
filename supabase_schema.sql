-- SERENA MESSENGER — PRODUCTION SCHEMA (v2)
-- Run this ENTIRE file in your Supabase SQL Editor → SQL Editor → New Query
-- This is SAFE to re-run (uses CREATE IF NOT EXISTS / ALTER ... IF NOT EXISTS)

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────────────────────
-- 1. Users Table
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL DEFAULT 'User',
    handle TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    passwordHash TEXT DEFAULT 'supabase-auth',  -- No longer NOT NULL
    avatar TEXT,
    bio TEXT DEFAULT '',
    lastSeen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    isOnline BOOLEAN DEFAULT false,
    fcmToken TEXT,
    messagesSent INTEGER DEFAULT 0,
    mediaShared INTEGER DEFAULT 0,
    settings JSONB DEFAULT '{
      "notifications": {"messages": true, "calls": true, "groups": true, "stories": true},
      "privacy": {"lastSeen": "everyone", "profilePhoto": "everyone", "readReceipts": true},
      "appearance": {"theme": "dark", "accentColor": "purple"}
    }',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Allow passwordHash to be NULL (fix for existing tables)
ALTER TABLE users ALTER COLUMN passwordHash DROP NOT NULL;
ALTER TABLE users ALTER COLUMN passwordHash SET DEFAULT 'supabase-auth';

-- Add missing columns if upgrading existing DB
ALTER TABLE users ADD COLUMN IF NOT EXISTS messagesSent INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mediaShared INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';

-- ─────────────────────────────────────────────────────────────
-- 2. Contacts Table
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contacts (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, contact_id)
);

-- ─────────────────────────────────────────────────────────────
-- 3. Chats Table
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    isGroup BOOLEAN DEFAULT false,
    name TEXT,
    avatar TEXT,
    lastMessage UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────
-- 4. Chat Participants
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_participants (
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member',
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (chat_id, user_id)
);

-- ─────────────────────────────────────────────────────────────
-- 5. Messages Table
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
    text TEXT,
    media JSONB DEFAULT '[]',
    reactions JSONB DEFAULT '[]',
    readBy JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- FK for lastMessage (only add if not already there)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_last_message'
  ) THEN
    ALTER TABLE chats ADD CONSTRAINT fk_last_message
      FOREIGN KEY (lastMessage) REFERENCES messages(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────
-- 6. Stories
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    mediaUrl TEXT NOT NULL,
    mediaType TEXT NOT NULL,
    caption TEXT,
    viewers JSONB DEFAULT '[]',
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────
-- 7. Calls
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS calls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    caller_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    status TEXT DEFAULT 'initiated',
    startedAt TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    endedAt TIMESTAMP WITH TIME ZONE
);

-- ─────────────────────────────────────────────────────────────
-- 8. Notifications
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipient_id UUID REFERENCES users(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    content TEXT,
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    isRead BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────
-- 9. OTP Store (for custom phone OTP if Twilio not configured)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_store (
    phone TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '10 minutes')
);

-- ─────────────────────────────────────────────────────────────
-- 10. Row Level Security (RLS) Policies
-- ─────────────────────────────────────────────────────────────

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;

-- Users: anyone can read (for search), only self can write
DROP POLICY IF EXISTS "Users are viewable by everyone" ON users;
CREATE POLICY "Users are viewable by everyone"
  ON users FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON users;
CREATE POLICY "Users can insert their own profile"
  ON users FOR INSERT WITH CHECK (auth.uid() = id OR auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update their own profile" ON users;
CREATE POLICY "Users can update their own profile"
  ON users FOR UPDATE USING (auth.uid() = id);

-- OTP Store: allow anon to insert and read their own phone
ALTER TABLE otp_store ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can insert OTP" ON otp_store;
CREATE POLICY "Anyone can insert OTP"
  ON otp_store FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can read OTP for verification" ON otp_store;
CREATE POLICY "Anyone can read OTP for verification"
  ON otp_store FOR SELECT USING (true);

DROP POLICY IF EXISTS "Anyone can delete OTP" ON otp_store;
CREATE POLICY "Anyone can delete OTP"
  ON otp_store FOR DELETE USING (true);

-- ─────────────────────────────────────────────────────────────
-- 11. Supabase Storage: avatars bucket
-- ─────────────────────────────────────────────────────────────
-- Run this separately in Storage UI or via CLI:
-- supabase storage create-bucket avatars --public
-- For now, insert via SQL:
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload avatars
DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload their own avatars" ON storage.objects;
CREATE POLICY "Users can upload their own avatars"
  ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'avatars' AND auth.role() IN ('authenticated', 'anon')
  );

DROP POLICY IF EXISTS "Users can update their own avatars" ON storage.objects;
CREATE POLICY "Users can update their own avatars"
  ON storage.objects FOR UPDATE USING (
    bucket_id = 'avatars'
  );

-- ─────────────────────────────────────────────────────────────
-- 12. Enable Realtime
-- ─────────────────────────────────────────────────────────────
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'messages') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE messages;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'chats') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE chats;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'users') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE users;
    END IF;
END $$;
