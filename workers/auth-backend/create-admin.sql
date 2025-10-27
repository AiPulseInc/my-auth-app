-- Script to make a user an admin
-- Replace 'user@example.com' with the email of the user you want to make an admin
-- Run with: wrangler d1 execute auth_db --local --command "$(cat create-admin.sql)"

UPDATE users
SET role = 'admin', status = 'active', updated_at = strftime('%s','now') * 1000
WHERE email = 'user@example.com';

-- Verify the change
SELECT id, name, email, role, status FROM users WHERE email = 'user@example.com';
