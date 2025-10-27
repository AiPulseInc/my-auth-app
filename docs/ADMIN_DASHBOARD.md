# Admin Dashboard Documentation

## Overview

The admin dashboard provides a comprehensive user management system with the following capabilities:
- User approval workflow (new users require admin approval)
- User status management (approve, activate, deactivate, delete)
- Credit point system for premium content access
- Activity logging and audit trail
- Role-based access control

## Features

### 1. User Approval Workflow

**New User Registration:**
- When users register, they are automatically set to `pending` status
- They receive a message: "Your account is pending approval"
- Pending users cannot log in until approved by an admin

**Admin Approval:**
- Admins can view all pending users
- Click "Approve" to activate a user account
- Approval is logged with timestamp and admin user ID

### 2. User Status Management

**User Statuses:**
- **pending**: Newly registered, awaiting approval
- **active**: Approved and can access the system
- **inactive**: Temporarily deactivated
- **deleted**: Soft-deleted (cannot log in, but data retained)

**Admin Actions:**
- **Approve**: pending → active (allows user to log in)
- **Activate**: inactive → active (reactivate a deactivated user)
- **Deactivate**: active → inactive (temporarily block access)
- **Delete**: any status → deleted (soft delete user)

### 3. Credit Point System

**Credits Overview:**
- Each user has a credit balance (integer)
- Credits can be used for premium content access (future integration with Stripe)
- Admins can add or subtract credits

**Admin Credit Management:**
- Click "Credits" button for any user
- Enter positive number to add credits
- Enter negative number to subtract credits
- Add description for transaction audit trail
- System prevents negative balances

**Credit Transaction Log:**
- Every credit change is recorded
- Tracks: amount, balance after, type, description, admin who made change, timestamp
- Transaction types: admin_add, admin_subtract, purchase, usage, refund

### 4. Activity Logging

**Audit Trail:**
All admin actions are logged:
- User approved
- User activated
- User deactivated
- User deleted
- Credits modified

**Log Details:**
- Action performed
- Admin who performed it
- Timestamp
- Additional details (JSON format for complex data)

## API Endpoints

### Admin User Management

#### GET `/api/admin/users`
List all users with filtering and search.

**Query Parameters:**
- `status`: Filter by status (pending, active, inactive, deleted)
- `role`: Filter by role (user, admin)
- `search`: Search by name or email
- `limit`: Number of results (default: 50)
- `offset`: Pagination offset (default: 0)

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response:**
```json
{
  "success": true,
  "users": [
    {
      "id": "uuid",
      "name": "string",
      "email": "string",
      "status": "pending|active|inactive|deleted",
      "role": "user|admin",
      "credits": 0,
      "approved_at": 1234567890,
      "approved_by": "uuid",
      "created_at": 1234567890,
      "updated_at": 1234567890
    }
  ],
  "total": 100,
  "limit": 50,
  "offset": 0
}
```

#### PATCH `/api/admin/users/:userId/approve`
Approve a pending user.

**Response:**
```json
{
  "success": true,
  "message": "User approved successfully"
}
```

#### PATCH `/api/admin/users/:userId/activate`
Activate an inactive user.

#### PATCH `/api/admin/users/:userId/deactivate`
Deactivate an active user.

#### DELETE `/api/admin/users/:userId`
Soft delete a user.

#### POST `/api/admin/users/:userId/credits`
Add or subtract credits.

**Request Body:**
```json
{
  "amount": 100,
  "description": "Monthly subscription credits"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Credits updated successfully",
  "newBalance": 100
}
```

#### GET `/api/admin/users/:userId/credits/history`
Get credit transaction history for a user.

**Query Parameters:**
- `limit`: Number of results (default: 50)
- `offset`: Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "transactions": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "amount": 100,
      "balance_after": 100,
      "type": "admin_add",
      "description": "Monthly subscription credits",
      "created_by": "admin-uuid",
      "created_at": 1234567890
    }
  ],
  "total": 10,
  "limit": 50,
  "offset": 0
}
```

#### GET `/api/admin/users/:userId/activity`
Get activity log for a user.

**Query Parameters:**
- `limit`: Number of results (default: 50)
- `offset`: Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "activities": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "action": "approved",
      "performed_by": "admin-uuid",
      "details": "{\"amount\":100}",
      "created_at": 1234567890
    }
  ],
  "total": 5,
  "limit": 50,
  "offset": 0
}
```

## Database Schema

### Updated Users Table
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  role TEXT DEFAULT 'user',
  credits INTEGER DEFAULT 0,
  approved_at INTEGER,
  approved_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
```

### Credit Transactions Table
```sql
CREATE TABLE credit_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  type TEXT NOT NULL,
  description TEXT,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### User Activity Log Table
```sql
CREATE TABLE user_activity_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  details TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

## Setup Instructions

### 1. Apply Database Migration

Navigate to the worker directory:
```bash
cd workers/auth-backend
```

Apply the schema migration:
```bash
npx wrangler d1 execute auth_db --local --file=./schema-migration-v2.sql
npx wrangler d1 execute auth_db --remote --file=./schema-migration-v2.sql
```

### 2. Create an Admin User

First, register a user through the normal registration flow. Then, make them an admin:

**Option A: Using SQL command**
```bash
npx wrangler d1 execute auth_db --local --command "UPDATE users SET role = 'admin', status = 'active' WHERE email = 'your-email@example.com';"
```

**Option B: Using the provided script**
1. Edit `create-admin.sql` and replace `user@example.com` with your email
2. Run:
```bash
npx wrangler d1 execute auth_db --local --file=./create-admin.sql
```

### 3. Access the Admin Dashboard

1. Log in with your admin account
2. Navigate to `/dashboard/admin`
3. You should see the admin user management interface

## Frontend Implementation

### Admin Dashboard Page

**Location:** `/app/dashboard/admin/page.tsx`

**Features:**
- User list table with status badges
- Filter by status (all, pending, active, inactive, deleted)
- Search by name or email
- Action buttons for each user
- Credit management modal
- Custom confirmation modals for delete and role changes
- Real-time updates after actions

**Access Control:**
```typescript
// Checks if user has admin role
const isAdmin = session?.user?.role === "admin";

if (!isAdmin) {
  return <div>Access Denied</div>;
}
```

### NextAuth Integration

**Session includes:**
- `user.id`: User UUID
- `user.email`: User email
- `user.name`: User name
- `user.role`: "user" or "admin"
- `user.status`: "pending", "active", "inactive", or "deleted"
- `user.credits`: Current credit balance
- `token`: JWT token from Cloudflare Worker (for API calls)

**Usage in components:**
```typescript
const { data: session } = useSession();
const token = session?.token;
const isAdmin = session?.user?.role === "admin";
```

## Security Considerations

### Admin Verification

All admin endpoints verify:
1. Valid JWT token in Authorization header
2. User has role = "admin"
3. User status is "active"

**Middleware:** `/workers/auth-backend/src/utils/admin.ts`

### Access Control

**Login restrictions:**
- Pending users: "Your account is pending approval"
- Inactive users: "Your account has been deactivated"
- Deleted users: "Invalid credentials" (no enumeration)

**API restrictions:**
- All admin endpoints return 403 if not admin
- JWT tokens include role and status for verification

## Future Enhancements

### Stripe Integration for Premium Content

```typescript
// Example: Deduct credits when user accesses premium content
async function accessPremiumContent(userId: string, cost: number) {
  const user = await getUser(userId);

  if (user.credits < cost) {
    // Redirect to Stripe checkout
    return redirectToStripe(userId, cost);
  }

  // Deduct credits
  await updateCredits(userId, -cost, 'usage', 'Premium content access');

  // Grant access
  return grantAccess();
}
```

### Recommended Future Features

- [ ] Email notifications when user is approved
- [ ] Bulk user actions (approve all pending)
- [ ] Export user list to CSV
- [ ] Advanced filtering (date range, credit range)
- [ ] Credit packages configuration
- [ ] Automated credit expiry
- [ ] User impersonation for support
- [ ] Two-factor authentication for admins
- [ ] Rate limiting on admin actions
- [ ] Webhook integration for external systems

## Testing Workflow

### 1. Test User Registration
```bash
curl -X POST http://localhost:8787/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'
```

Expected: User created with status = "pending"

### 2. Test Pending User Login
Try to log in with the pending user - should fail with approval message.

### 3. Create Admin User
```bash
npx wrangler d1 execute auth_db --local --command "UPDATE users SET role = 'admin', status = 'active' WHERE email = 'admin@example.com';"
```

### 4. Test Admin Dashboard
1. Log in as admin
2. Go to `/dashboard/admin`
3. Verify you can see the pending user
4. Click "Approve" - user should become active
5. Log out and log in as the approved user - should work

### 5. Test Credit Management
1. As admin, click "Credits" for a user
2. Add 100 credits
3. Verify the user's credit balance updates
4. Try subtracting more credits than available - should fail

### 6. Test User Deactivation
1. Deactivate an active user
2. Try to log in as that user - should fail with deactivation message
3. Reactivate the user
4. Login should work again

## Troubleshooting

### Issue: "Access Denied" on admin dashboard

**Cause:** User does not have admin role

**Solution:**
```bash
npx wrangler d1 execute auth_db --local --command "UPDATE users SET role = 'admin' WHERE email = 'your-email@example.com';"
```

### Issue: "Unauthorized. Admin access required" API error

**Cause:** JWT token not being sent or admin verification failing

**Check:**
1. Session includes token: `console.log(session?.token)`
2. User role in session: `console.log(session?.user?.role)`
3. Token is being sent in Authorization header

### Issue: Users stuck in pending status

**Solution:** Use admin dashboard to approve them, or run SQL:
```bash
npx wrangler d1 execute auth_db --local --command "UPDATE users SET status = 'active', approved_at = strftime('%s','now') * 1000 WHERE status = 'pending';"
```

### Issue: Cannot subtract credits

**Cause:** Trying to subtract more than current balance

**Solution:** Check current balance first or add credits before subtracting

## Files Modified/Created

**Backend:**
- `workers/auth-backend/schema-migration-v2.sql` - Database migration
- `workers/auth-backend/src/types.ts` - Updated type definitions
- `workers/auth-backend/src/utils/admin.ts` - Admin utility functions
- `workers/auth-backend/src/index.ts` - Admin API endpoints
- `workers/auth-backend/create-admin.sql` - Helper script

**Frontend:**
- `app/dashboard/admin/page.tsx` - Admin dashboard UI
- `app/api/auth/[...nextauth]/route.ts` - Updated session handling

## Custom Confirmation Modals

### Delete User Confirmation Modal

**Implementation:** `/app/dashboard/admin/page.tsx:596-625`

The delete action now uses a custom modal instead of the browser's native `confirm()` dialog for better UX:

**Features:**
- Displays user name being deleted
- Warning message about the irreversible action
- Styled to match the role change modal
- Cancel and confirm buttons with proper color coding (red for destructive action)
- Prevents accidental deletions

**State Management:**
```typescript
const [showDeleteModal, setShowDeleteModal] = useState(false);
const [pendingDelete, setPendingDelete] = useState<{
  userId: string;
  userName: string;
} | null>(null);
```

**Usage:**
```typescript
// Opens modal with user info
function openDeleteModal(userId: string, userName: string) {
  setPendingDelete({ userId, userName });
  setShowDeleteModal(true);
}

// Handles confirmation
async function confirmDelete() {
  if (!pendingDelete) return;
  setShowDeleteModal(false);
  await handleUserAction(pendingDelete.userId, "delete");
  setPendingDelete(null);
}

// Handles cancellation
function cancelDelete() {
  setShowDeleteModal(false);
  setPendingDelete(null);
}
```

### Role Change Confirmation Modal

Similar pattern used for promoting/demoting users to/from admin role with appropriate warning messages.

## Summary

The admin dashboard system provides:
- ✅ User approval workflow
- ✅ Role-based access control (user/admin)
- ✅ User status management (pending/active/inactive/deleted)
- ✅ Credit point system with transaction history
- ✅ Comprehensive activity logging
- ✅ Full CRUD operations for user management
- ✅ Custom confirmation modals for destructive actions
- ✅ Secure JWT-based authentication
- ✅ Ready for Stripe integration
- ✅ Production deployment

This system is production-ready for managing user access to premium content and provides a solid foundation for monetization through credit-based access control.
