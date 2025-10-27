-- Migration to add user approval, roles, and credit system
-- Run this to update your database schema:
-- wrangler d1 execute auth_db --local --file=./schema-migration-v2.sql
-- wrangler d1 execute auth_db --remote --file=./schema-migration-v2.sql

-- Add new columns to users table
ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'pending';
ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';
ALTER TABLE users ADD COLUMN credits INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN approved_at INTEGER;
ALTER TABLE users ADD COLUMN approved_by TEXT;

-- Create credit_transactions table for audit trail
CREATE TABLE IF NOT EXISTS credit_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  type TEXT NOT NULL, -- 'admin_add', 'admin_subtract', 'purchase', 'usage', 'refund'
  description TEXT,
  created_by TEXT, -- admin user ID who performed the action
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_id ON credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_created_at ON credit_transactions(created_at);

-- Create user_activity_log table for admin actions audit
CREATE TABLE IF NOT EXISTS user_activity_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL, -- 'approved', 'deactivated', 'activated', 'deleted', 'credits_modified'
  performed_by TEXT NOT NULL, -- admin user ID
  details TEXT, -- JSON string with additional details
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_activity_log_user_id ON user_activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activity_log_created_at ON user_activity_log(created_at);

-- Update existing users to have 'active' status (for backward compatibility)
-- Comment this out if you want all existing users to require approval
UPDATE users SET status = 'active' WHERE status IS NULL OR status = '';
UPDATE users SET role = 'user' WHERE role IS NULL OR role = '';
UPDATE users SET credits = 0 WHERE credits IS NULL;
