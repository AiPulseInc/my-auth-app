// Admin utility functions
import { Env, User, JWTPayload } from '../types';
import { verifyJWT } from './crypto';

/**
 * Verify if the request is from an admin user
 */
export async function verifyAdmin(request: Request, env: Env): Promise<JWTPayload | null> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  const payload = await verifyJWT(token, env.JWT_SECRET);

  if (!payload || payload.role !== 'admin') {
    return null;
  }

  // Verify user still exists and is admin
  const user = await env.DB.prepare(
    'SELECT id, role, status FROM users WHERE id = ?'
  )
    .bind(payload.userId)
    .first<Pick<User, 'id' | 'role' | 'status'>>();

  if (!user || user.role !== 'admin' || user.status !== 'active') {
    return null;
  }

  return payload;
}

/**
 * Log admin action for audit trail
 */
export async function logAdminAction(
  env: Env,
  userId: string,
  action: string,
  performedBy: string,
  details?: object
): Promise<void> {
  const crypto = globalThis.crypto;
  const id = crypto.randomUUID();
  const now = Date.now();

  await env.DB.prepare(
    'INSERT INTO user_activity_log (id, user_id, action, performed_by, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(
      id,
      userId,
      action,
      performedBy,
      details ? JSON.stringify(details) : null,
      now
    )
    .run();
}

/**
 * Create credit transaction record
 */
export async function createCreditTransaction(
  env: Env,
  userId: string,
  amount: number,
  balanceAfter: number,
  type: string,
  createdBy: string,
  description?: string
): Promise<void> {
  const crypto = globalThis.crypto;
  const id = crypto.randomUUID();
  const now = Date.now();

  await env.DB.prepare(
    'INSERT INTO credit_transactions (id, user_id, amount, balance_after, type, description, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(
      id,
      userId,
      amount,
      balanceAfter,
      type,
      description || null,
      createdBy,
      now
    )
    .run();
}
