# Quick Start Guide - my-auth-app

## System is Currently Running! 🚀

### Access Points

**Frontend (Next.js):**
- URL: http://localhost:3000
- Status: ✅ Running

**Backend API (Cloudflare Workers):**
- URL: http://localhost:8787
- Health Check: http://localhost:8787/health
- Status: ✅ Running

**Database (D1 SQLite):**
- Status: ✅ Initialized and operational

---

## Test Credentials

### Admin Account
```
Email: admin@test.com
Password: admin123
Role: admin
Status: active
```

**Login URL:** http://localhost:3000/login

**Admin Dashboard:** http://localhost:3000/dashboard/admin

---

## Quick Actions

### 1. Login as Admin
1. Go to: http://localhost:3000/login
2. Enter: `admin@test.com` / `admin123`
3. Click "Sign In"
4. Access admin dashboard at: http://localhost:3000/dashboard/admin

### 2. Register a New User
1. Go to: http://localhost:3000/register
2. Fill in the form
3. Note: New users start with "pending" status
4. Admin must approve before they can login

### 3. Approve Pending Users (Admin)
1. Login as admin
2. Go to admin dashboard
3. Filter by "Pending" status
4. Click "Approve" button next to user

### 4. Manage User Credits (Admin)
1. Login as admin
2. Go to admin dashboard
3. Click "Credits" button next to user
4. Enter amount (positive to add, negative to subtract)
5. Add optional description
6. Click "Update Credits"

---

## API Endpoints Reference

### Authentication Endpoints
```bash
# Register
POST http://localhost:8787/api/auth/register
Content-Type: application/json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepass123"
}

# Login
POST http://localhost:8787/api/auth/login
Content-Type: application/json
{
  "email": "admin@test.com",
  "password": "admin123"
}

# Health Check
GET http://localhost:8787/health
```

### Admin Endpoints (Requires Authorization Header)
```bash
# Get all users
GET http://localhost:8787/api/admin/users
Authorization: Bearer {token}

# Approve user
PATCH http://localhost:8787/api/admin/users/{userId}/approve
Authorization: Bearer {token}

# Add credits
POST http://localhost:8787/api/admin/users/{userId}/credits
Authorization: Bearer {token}
Content-Type: application/json
{
  "amount": 50,
  "description": "Bonus credits"
}
```

---

## Server Management

### Stop Servers
```bash
# Stop Frontend (Next.js)
pkill -f "next dev"

# Stop Backend (Wrangler)
pkill -f "wrangler dev"
```

### Restart Servers
```bash
# Start Backend
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend
npm run dev

# Start Frontend (in new terminal)
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app
npm run dev
```

---

## Database Commands

### Query Database
```bash
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend

# View all users
npx wrangler d1 execute auth_db_prod --local --command "SELECT email, role, status, credits FROM users;"

# View activity logs
npx wrangler d1 execute auth_db_prod --local --command "SELECT * FROM user_activity_log ORDER BY created_at DESC LIMIT 10;"

# View credit transactions
npx wrangler d1 execute auth_db_prod --local --command "SELECT * FROM credit_transactions ORDER BY created_at DESC LIMIT 10;"
```

### Create Additional Admin
```bash
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend

# Edit create-admin.sql and change email, then:
npx wrangler d1 execute auth_db_prod --local --file=./create-admin.sql
```

---

## Testing

### Run API Tests
```bash
# The test scripts have been created at:
/tmp/test-api.sh
/tmp/comprehensive-tests.sh
/tmp/test-password-reset.sh
/tmp/test-frontend.sh

# Run comprehensive tests:
/tmp/comprehensive-tests.sh
```

---

## Common Tasks

### View Logs
```bash
# Backend logs
tail -f /tmp/wrangler-dev.log

# Frontend logs
tail -f /tmp/nextjs-dev.log
```

### Check Server Status
```bash
# Check if backend is running
curl http://localhost:8787/health

# Check if frontend is running
curl -I http://localhost:3000
```

### Check Database Stats
```bash
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend

npx wrangler d1 execute auth_db_prod --local --command "
SELECT
  COUNT(*) as total_users,
  SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
  SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
  SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as admins
FROM users;"
```

---

## Troubleshooting

### Admin Dashboard shows "Failed to fetch"?
```bash
# This is a CORS issue. Verify the backend ALLOWED_ORIGIN matches frontend URL
# Check wrangler.toml:
cat /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend/wrangler.toml

# Should show: ALLOWED_ORIGIN = "http://localhost:3000"
# If wrong, update it and restart backend:
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend
pkill -f "wrangler dev"
npm run dev

# Wait 5 seconds, then refresh browser
```

### Frontend not loading?
```bash
# Check if running
lsof -i:3000

# If not, start it:
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app
npm run dev
```

### Backend not responding?
```bash
# Check if running
lsof -i:8787

# If not, start it:
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend
npm run dev
```

### Can't login as admin?
```bash
# Verify admin exists in database:
cd /Users/mk/code-sandbox/user-authentication-test/my-auth-app/workers/auth-backend
npx wrangler d1 execute auth_db_prod --local --command "SELECT email, role, status FROM users WHERE email = 'admin@test.com';"

# If not found or wrong role, recreate:
# 1. Delete existing
npx wrangler d1 execute auth_db_prod --local --command "DELETE FROM users WHERE email = 'admin@test.com';"

# 2. Register via API
curl -X POST http://localhost:8787/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Admin User","email":"admin@test.com","password":"admin123"}'

# 3. Promote to admin
npx wrangler d1 execute auth_db_prod --local --command "UPDATE users SET role = 'admin', status = 'active' WHERE email = 'admin@test.com';"
```

---

## Next Steps

1. **Test the Admin Dashboard:**
   - Login at http://localhost:3000/login
   - Navigate to http://localhost:3000/dashboard/admin
   - Try creating and approving users

2. **Test the Full User Flow:**
   - Register a new user
   - Approve them as admin
   - Login as the new user
   - View their dashboard

3. **Explore the API:**
   - Use the API endpoints reference above
   - Test with curl or Postman
   - Review the responses

4. **Review the Test Report:**
   - Read: TEST_REPORT.md
   - Contains detailed test results
   - Includes security analysis

---

## Support

For detailed documentation, see:
- `TEST_REPORT.md` - Comprehensive test results
- `workers/auth-backend/README.md` - Backend documentation
- `.env.local.example` - Environment variables guide

---

**Last Updated:** October 27, 2025
**System Status:** ✅ OPERATIONAL
