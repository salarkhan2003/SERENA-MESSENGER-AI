-- FINAL PRODUCTION SCHEMA FOR SERENA MESSENGER
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop existing tables to avoid conflicts (WARNING: This will delete existing data in these specific tables)
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS calls CASCADE;
DROP TABLE IF EXISTS stories CASCADE;
DROP TABLE IF EXISTS messages CASCADE;
DROP TABLE IF EXISTS chat_participants CASCADE;
DROP TABLE IF EXISTS chats CASCADE;
DROP TABLE IF EXISTS contacts CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Users Table (Handles Both Phone & Email Auth)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    handle TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE,  -- Optional
    phone TEXT UNIQUE,  -- Optional
    passwordHash TEXT NOT NULL,
    avatar TEXT,
    bio TEXT,
    lastSeen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    isOnline BOOLEAN DEFAULT false,
    fcmToken TEXT,
    settings JSONB DEFAULT '{"theme": "system", "notifications": true}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Contacts Table
CREATE TABLE contacts (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, contact_id)
);

-- 3. Chats Table
CREATE TABLE chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    isGroup BOOLEAN DEFAULT false,
    name TEXT,
    avatar TEXT,
    lastMessage UUID, -- Will reference messages(id) via ALTER later
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Chat Participants
CREATE TABLE chat_participants (
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member', -- 'admin', 'member'
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (chat_id, user_id)
);

-- 5. Messages Table
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
    text TEXT,
    media JSONB DEFAULT '[]',
    reactions JSONB DEFAULT '[]',
    readBy JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add Foreign Key for lastMessage in chats
ALTER TABLE chats ADD CONSTRAINT fk_last_message FOREIGN KEY (lastMessage) REFERENCES messages(id) ON DELETE SET NULL;

-- 6. Stories
CREATE TABLE stories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    mediaUrl TEXT NOT NULL,
    mediaType TEXT NOT NULL, -- 'image', 'video'
    caption TEXT,
    viewers JSONB DEFAULT '[]',
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Calls
CREATE TABLE calls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    caller_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL, -- 'voice', 'video'
    status TEXT DEFAULT 'initiated', -- 'initiated', 'ongoing', 'ended', 'missed'
    startedAt TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    endedAt TIMESTAMP WITH TIME ZONE
);

-- 8. Notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipient_id UUID REFERENCES users(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    content TEXT,
    chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
    isRead BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Realtime for relevant tables
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE chats;
ALTER PUBLICATION supabase_realtime ADD TABLE users;
