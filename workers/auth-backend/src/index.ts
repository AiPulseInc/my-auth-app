// Cloudflare Workers Authentication Backend
import { Env, RegistrationRequest, LoginRequest, User, JWTPayload, AdminUserListQuery, AdminUpdateCreditsRequest, ForgotPasswordRequest, ResetPasswordRequest, PasswordResetToken } from './types';
import {
  generateSalt,
  generateUUID,
  hashPassword,
  verifyPassword,
  createJWT,
  verifyJWT,
} from './utils/crypto';
import { verifyAdmin, logAdminAction, createCreditTransaction } from './utils/admin';
import { sendPasswordResetEmail, sendPasswordChangedEmail } from './utils/email';

/**
 * CORS headers helper
 */
function getCorsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowedOrigin = env.ALLOWED_ORIGIN || 'http://localhost:3000';

  return {
    'Access-Control-Allow-Origin': origin === allowedOrigin ? origin : allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

/**
 * Handle CORS preflight requests
 */
function handleOptions(request: Request, env: Env): Response {
  const origin = request.headers.get('Origin');
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(origin, env),
  });
}

/**
 * Create JSON response with CORS headers
 */
function jsonResponse(data: any, status: number, request: Request, env: Env): Response {
  const origin = request.headers.get('Origin');
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...getCorsHeaders(origin, env),
    },
  });
}

/**
 * Register a new user
 */
async function handleRegister(request: Request, env: Env): Promise<Response> {
  try {
    const body: RegistrationRequest = await request.json();
    const { name, email, password } = body;

    // Validate input
    if (!name || !email || !password) {
      return jsonResponse(
        { error: 'Missing required fields' },
        400,
        request,
        env
      );
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return jsonResponse(
        { error: 'Invalid email format' },
        400,
        request,
        env
      );
    }

    // Password strength validation (minimum 8 characters)
    if (password.length < 8) {
      return jsonResponse(
        { error: 'Password must be at least 8 characters long' },
        400,
        request,
        env
      );
    }

    // Check if user already exists
    const existingUser = await env.DB.prepare(
      'SELECT id FROM users WHERE email = ?'
    )
      .bind(email.toLowerCase())
      .first();

    if (existingUser) {
      return jsonResponse(
        { error: 'User already exists' },
        409,
        request,
        env
      );
    }

    // Generate salt and hash password
    const salt = await generateSalt();
    const passwordHash = await hashPassword(password, salt);
    const userId = generateUUID();
    const now = Date.now();

    // Insert user into database with 'pending' status and 'user' role
    await env.DB.prepare(
      'INSERT INTO users (id, name, email, password_hash, salt, status, role, credits, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(userId, name, email.toLowerCase(), passwordHash, salt, 'pending', 'user', 0, now, now)
      .run();

    return jsonResponse(
      {
        success: true,
        message: 'User registered successfully. Your account is pending approval.',
        userId,
        status: 'pending'
      },
      201,
      request,
      env
    );
  } catch (error) {
    console.error('Registration error:', error);
    console.error('Error details:', error instanceof Error ? error.message : String(error));
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    return jsonResponse(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error)
      },
      500,
      request,
      env
    );
  }
}

/**
 * Authenticate user and return JWT
 */
async function handleLogin(request: Request, env: Env): Promise<Response> {
  try {
    const body: LoginRequest = await request.json();
    const { email, password } = body;

    // Validate input
    if (!email || !password) {
      return jsonResponse(
        { error: 'Invalid credentials' },
        401,
        request,
        env
      );
    }

    // Find user by email
    const user = await env.DB.prepare(
      'SELECT * FROM users WHERE email = ?'
    )
      .bind(email.toLowerCase())
      .first<User>();

    if (!user) {
      return jsonResponse(
        { error: 'Invalid credentials' },
        401,
        request,
        env
      );
    }

    // Verify password
    const isValidPassword = await verifyPassword(
      password,
      user.password_hash,
      user.salt
    );

    if (!isValidPassword) {
      return jsonResponse(
        { error: 'Invalid credentials' },
        401,
        request,
        env
      );
    }

    // Check if user is approved (active status)
    if (user.status === 'pending') {
      return jsonResponse(
        { error: 'Your account is pending approval. Please wait for an administrator to approve your account.' },
        403,
        request,
        env
      );
    }

    if (user.status === 'inactive') {
      return jsonResponse(
        { error: 'Your account has been deactivated. Please contact support.' },
        403,
        request,
        env
      );
    }

    if (user.status === 'deleted') {
      return jsonResponse(
        { error: 'Invalid credentials' },
        401,
        request,
        env
      );
    }

    // Create JWT token with role and status
    const tokenPayload: Omit<JWTPayload, 'iat' | 'exp'> = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    };

    const token = await createJWT(tokenPayload, env.JWT_SECRET, 86400); // 24 hours

    return jsonResponse(
      {
        success: true,
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          credits: user.credits,
        },
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Login error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Verify a JWT token and return user info
 */
async function handleVerify(request: Request, env: Env): Promise<Response> {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse(
        { error: 'Missing or invalid authorization header' },
        401,
        request,
        env
      );
    }

    const token = authHeader.substring(7);
    const payload = await verifyJWT(token, env.JWT_SECRET);

    if (!payload) {
      return jsonResponse(
        { error: 'Invalid or expired token' },
        401,
        request,
        env
      );
    }

    // Fetch fresh user data from database including credits
    const user = await env.DB.prepare(
      'SELECT id, name, email, role, status, credits FROM users WHERE id = ?'
    )
      .bind(payload.userId)
      .first<Pick<User, 'id' | 'name' | 'email' | 'role' | 'status' | 'credits'>>();

    if (!user) {
      return jsonResponse(
        { error: 'User not found' },
        404,
        request,
        env
      );
    }

    return jsonResponse(
      {
        success: true,
        user,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Verify error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Get user profile by ID
 */
async function handleGetUser(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    // Verify authorization
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse(
        { error: 'Missing or invalid authorization header' },
        401,
        request,
        env
      );
    }

    const token = authHeader.substring(7);
    const payload = await verifyJWT(token, env.JWT_SECRET);

    if (!payload) {
      return jsonResponse(
        { error: 'Invalid or expired token' },
        401,
        request,
        env
      );
    }

    // Fetch user data
    const user = await env.DB.prepare(
      'SELECT id, name, email, created_at FROM users WHERE id = ?'
    )
      .bind(userId)
      .first<Pick<User, 'id' | 'name' | 'email' | 'created_at'>>();

    if (!user) {
      return jsonResponse(
        { error: 'User not found' },
        404,
        request,
        env
      );
    }

    return jsonResponse(
      {
        success: true,
        user,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Get user error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Forgot Password - Generate reset token and send email
 */
async function handleForgotPassword(request: Request, env: Env): Promise<Response> {
  try {
    const body: ForgotPasswordRequest = await request.json();
    const { email } = body;

    if (!email) {
      return jsonResponse(
        { error: 'Email is required' },
        400,
        request,
        env
      );
    }

    // Find user by email
    const user = await env.DB.prepare(
      'SELECT id, name, email, status FROM users WHERE email = ?'
    )
      .bind(email.toLowerCase())
      .first<Pick<User, 'id' | 'name' | 'email' | 'status'>>();

    // Always return success to prevent email enumeration
    if (!user) {
      return jsonResponse(
        {
          success: true,
          message: 'If an account with that email exists, a password reset link has been sent.',
        },
        200,
        request,
        env
      );
    }

    // Don't allow password reset for deleted accounts
    if (user.status === 'deleted') {
      return jsonResponse(
        {
          success: true,
          message: 'If an account with that email exists, a password reset link has been sent.',
        },
        200,
        request,
        env
      );
    }

    // Generate secure random token
    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    const resetToken = Array.from(tokenBytes, byte => byte.toString(16).padStart(2, '0')).join('');

    const tokenId = generateUUID();
    const now = Date.now();
    const expiresAt = now + (60 * 60 * 1000); // 1 hour from now

    // Delete any existing reset tokens for this user
    await env.DB.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?')
      .bind(user.id)
      .run();

    // Store reset token
    await env.DB.prepare(
      'INSERT INTO password_reset_tokens (id, user_id, token, expires_at, used, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(tokenId, user.id, resetToken, expiresAt, 0, now)
      .run();

    // Send reset email
    try {
      await sendPasswordResetEmail(env, user.email, user.name, resetToken);
    } catch (emailError) {
      console.error('Failed to send reset email:', emailError);
      return jsonResponse(
        { error: 'Failed to send password reset email. Please try again later.' },
        500,
        request,
        env
      );
    }

    return jsonResponse(
      {
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.',
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Forgot password error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Reset Password - Validate token and update password
 */
async function handleResetPassword(request: Request, env: Env): Promise<Response> {
  try {
    const body: ResetPasswordRequest = await request.json();
    const { token, newPassword } = body;

    if (!token || !newPassword) {
      return jsonResponse(
        { error: 'Token and new password are required' },
        400,
        request,
        env
      );
    }

    // Password strength validation
    if (newPassword.length < 8) {
      return jsonResponse(
        { error: 'Password must be at least 8 characters long' },
        400,
        request,
        env
      );
    }

    // Find and validate reset token
    const resetTokenRecord = await env.DB.prepare(
      'SELECT * FROM password_reset_tokens WHERE token = ?'
    )
      .bind(token)
      .first<PasswordResetToken>();

    if (!resetTokenRecord) {
      return jsonResponse(
        { error: 'Invalid or expired reset token' },
        400,
        request,
        env
      );
    }

    // Check if token has been used
    if (resetTokenRecord.used === 1) {
      return jsonResponse(
        { error: 'This reset link has already been used' },
        400,
        request,
        env
      );
    }

    // Check if token has expired
    const now = Date.now();
    if (now > resetTokenRecord.expires_at) {
      return jsonResponse(
        { error: 'This reset link has expired. Please request a new one.' },
        400,
        request,
        env
      );
    }

    // Get user
    const user = await env.DB.prepare(
      'SELECT id, name, email FROM users WHERE id = ?'
    )
      .bind(resetTokenRecord.user_id)
      .first<Pick<User, 'id' | 'name' | 'email'>>();

    if (!user) {
      return jsonResponse(
        { error: 'User not found' },
        404,
        request,
        env
      );
    }

    // Generate new salt and hash password
    const salt = await generateSalt();
    const passwordHash = await hashPassword(newPassword, salt);

    // Update password
    await env.DB.prepare(
      'UPDATE users SET password_hash = ?, salt = ?, updated_at = ? WHERE id = ?'
    )
      .bind(passwordHash, salt, now, user.id)
      .run();

    // Mark token as used
    await env.DB.prepare(
      'UPDATE password_reset_tokens SET used = 1 WHERE id = ?'
    )
      .bind(resetTokenRecord.id)
      .run();

    // Send confirmation email (don't fail if this doesn't work)
    try {
      await sendPasswordChangedEmail(env, user.email, user.name);
    } catch (emailError) {
      console.error('Failed to send password changed email:', emailError);
    }

    return jsonResponse(
      {
        success: true,
        message: 'Password reset successfully. You can now log in with your new password.',
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Reset password error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: List all users with filters
 */
async function handleAdminListUsers(request: Request, env: Env): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const role = url.searchParams.get('role');
    const search = url.searchParams.get('search');
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    let query = 'SELECT id, name, email, status, role, credits, approved_at, approved_by, created_at, updated_at FROM users WHERE 1=1';
    const bindings: any[] = [];

    if (status) {
      query += ' AND status = ?';
      bindings.push(status);
    }

    if (role) {
      query += ' AND role = ?';
      bindings.push(role);
    }

    if (search) {
      query += ' AND (name LIKE ? OR email LIKE ?)';
      bindings.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    bindings.push(limit, offset);

    const users = await env.DB.prepare(query)
      .bind(...bindings)
      .all();

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM users WHERE 1=1';
    const countBindings: any[] = [];

    if (status) {
      countQuery += ' AND status = ?';
      countBindings.push(status);
    }

    if (role) {
      countQuery += ' AND role = ?';
      countBindings.push(role);
    }

    if (search) {
      countQuery += ' AND (name LIKE ? OR email LIKE ?)';
      countBindings.push(`%${search}%`, `%${search}%`);
    }

    const countResult = await env.DB.prepare(countQuery)
      .bind(...countBindings)
      .first<{ count: number }>();

    return jsonResponse(
      {
        success: true,
        users: users.results,
        total: countResult?.count || 0,
        limit,
        offset,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin list users error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Approve user
 */
async function handleAdminApproveUser(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const now = Date.now();

    // Update user status to active
    await env.DB.prepare(
      'UPDATE users SET status = ?, approved_at = ?, approved_by = ?, updated_at = ? WHERE id = ?'
    )
      .bind('active', now, admin.userId, now, userId)
      .run();

    // Log action
    await logAdminAction(env, userId, 'approved', admin.userId);

    return jsonResponse(
      {
        success: true,
        message: 'User approved successfully',
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin approve user error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Deactivate user
 */
async function handleAdminDeactivateUser(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const now = Date.now();

    await env.DB.prepare(
      'UPDATE users SET status = ?, updated_at = ? WHERE id = ?'
    )
      .bind('inactive', now, userId)
      .run();

    await logAdminAction(env, userId, 'deactivated', admin.userId);

    return jsonResponse(
      {
        success: true,
        message: 'User deactivated successfully',
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin deactivate user error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Activate user
 */
async function handleAdminActivateUser(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const now = Date.now();

    await env.DB.prepare(
      'UPDATE users SET status = ?, updated_at = ? WHERE id = ?'
    )
      .bind('active', now, userId)
      .run();

    await logAdminAction(env, userId, 'activated', admin.userId);

    return jsonResponse(
      {
        success: true,
        message: 'User activated successfully',
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin activate user error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Delete user (permanent delete)
 */
async function handleAdminDeleteUser(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    // Log action before deleting
    await logAdminAction(env, userId, 'deleted', admin.userId);

    // Delete related records first (due to foreign key constraints)
    await env.DB.prepare('DELETE FROM credit_transactions WHERE user_id = ?')
      .bind(userId)
      .run();

    await env.DB.prepare('DELETE FROM user_activity_log WHERE user_id = ?')
      .bind(userId)
      .run();

    // Delete the user
    await env.DB.prepare('DELETE FROM users WHERE id = ?')
      .bind(userId)
      .run();

    return jsonResponse(
      {
        success: true,
        message: 'User deleted permanently',
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin delete user error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Update user role
 */
async function handleAdminUpdateRole(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const body = await request.json();
    const { role } = body as { role: 'user' | 'admin' };

    if (!role || (role !== 'user' && role !== 'admin')) {
      return jsonResponse(
        { error: 'Invalid role. Must be "user" or "admin".' },
        400,
        request,
        env
      );
    }

    // Prevent admin from demoting themselves
    if (userId === admin.userId && role === 'user') {
      return jsonResponse(
        { error: 'You cannot demote yourself from admin.' },
        403,
        request,
        env
      );
    }

    // Get current user
    const user = await env.DB.prepare(
      'SELECT id, name, email, role FROM users WHERE id = ?'
    )
      .bind(userId)
      .first<Pick<User, 'id' | 'name' | 'email' | 'role'>>();

    if (!user) {
      return jsonResponse(
        { error: 'User not found' },
        404,
        request,
        env
      );
    }

    // Update role
    const now = Date.now();
    await env.DB.prepare(
      'UPDATE users SET role = ?, updated_at = ? WHERE id = ?'
    )
      .bind(role, now, userId)
      .run();

    // Log action
    await logAdminAction(env, userId, 'role_changed', admin.userId, {
      oldRole: user.role,
      newRole: role,
    });

    return jsonResponse(
      {
        success: true,
        message: `User role updated to ${role} successfully`,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin update role error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Update user credits
 */
async function handleAdminUpdateCredits(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const body: AdminUpdateCreditsRequest = await request.json();
    const { amount, description } = body;

    if (typeof amount !== 'number' || amount === 0) {
      return jsonResponse(
        { error: 'Invalid amount. Must be a non-zero number.' },
        400,
        request,
        env
      );
    }

    // Get current user credits
    const user = await env.DB.prepare(
      'SELECT id, credits FROM users WHERE id = ?'
    )
      .bind(userId)
      .first<Pick<User, 'id' | 'credits'>>();

    if (!user) {
      return jsonResponse(
        { error: 'User not found' },
        404,
        request,
        env
      );
    }

    const newBalance = user.credits + amount;

    if (newBalance < 0) {
      return jsonResponse(
        { error: 'Insufficient credits. Cannot subtract more than current balance.' },
        400,
        request,
        env
      );
    }

    const now = Date.now();

    // Update credits
    await env.DB.prepare(
      'UPDATE users SET credits = ?, updated_at = ? WHERE id = ?'
    )
      .bind(newBalance, now, userId)
      .run();

    // Create transaction record
    const transactionType = amount > 0 ? 'admin_add' : 'admin_subtract';
    await createCreditTransaction(
      env,
      userId,
      amount,
      newBalance,
      transactionType,
      admin.userId,
      description
    );

    // Log action
    await logAdminAction(env, userId, 'credits_modified', admin.userId, {
      amount,
      newBalance,
      description,
    });

    return jsonResponse(
      {
        success: true,
        message: 'Credits updated successfully',
        newBalance,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin update credits error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Get credit transaction history
 */
async function handleAdminGetCreditHistory(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const transactions = await env.DB.prepare(
      'SELECT * FROM credit_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
    )
      .bind(userId, limit, offset)
      .all();

    const countResult = await env.DB.prepare(
      'SELECT COUNT(*) as count FROM credit_transactions WHERE user_id = ?'
    )
      .bind(userId)
      .first<{ count: number }>();

    return jsonResponse(
      {
        success: true,
        transactions: transactions.results,
        total: countResult?.count || 0,
        limit,
        offset,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin get credit history error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Admin: Get user activity log
 */
async function handleAdminGetActivityLog(request: Request, env: Env, userId: string): Promise<Response> {
  try {
    const admin = await verifyAdmin(request, env);
    if (!admin) {
      return jsonResponse(
        { error: 'Unauthorized. Admin access required.' },
        403,
        request,
        env
      );
    }

    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const activities = await env.DB.prepare(
      'SELECT * FROM user_activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
    )
      .bind(userId, limit, offset)
      .all();

    const countResult = await env.DB.prepare(
      'SELECT COUNT(*) as count FROM user_activity_log WHERE user_id = ?'
    )
      .bind(userId)
      .first<{ count: number }>();

    return jsonResponse(
      {
        success: true,
        activities: activities.results,
        total: countResult?.count || 0,
        limit,
        offset,
      },
      200,
      request,
      env
    );
  } catch (error) {
    console.error('Admin get activity log error:', error);
    return jsonResponse(
      { error: 'Internal server error' },
      500,
      request,
      env
    );
  }
}

/**
 * Main request handler
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // Handle CORS preflight
    if (method === 'OPTIONS') {
      return handleOptions(request, env);
    }

    // Route handlers
    if (path === '/api/auth/register' && method === 'POST') {
      return handleRegister(request, env);
    }

    if (path === '/api/auth/login' && method === 'POST') {
      return handleLogin(request, env);
    }

    if (path === '/api/auth/verify' && method === 'GET') {
      return handleVerify(request, env);
    }

    if (path === '/api/auth/forgot-password' && method === 'POST') {
      return handleForgotPassword(request, env);
    }

    if (path === '/api/auth/reset-password' && method === 'POST') {
      return handleResetPassword(request, env);
    }

    // Get user profile - /api/users/:userId
    const userMatch = path.match(/^\/api\/users\/([a-f0-9-]+)$/);
    if (userMatch && method === 'GET') {
      return handleGetUser(request, env, userMatch[1]);
    }

    // Admin routes
    if (path === '/api/admin/users' && method === 'GET') {
      return handleAdminListUsers(request, env);
    }

    // Admin: Approve user
    const approveMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/approve$/);
    if (approveMatch && method === 'PATCH') {
      return handleAdminApproveUser(request, env, approveMatch[1]);
    }

    // Admin: Deactivate user
    const deactivateMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/deactivate$/);
    if (deactivateMatch && method === 'PATCH') {
      return handleAdminDeactivateUser(request, env, deactivateMatch[1]);
    }

    // Admin: Activate user
    const activateMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/activate$/);
    if (activateMatch && method === 'PATCH') {
      return handleAdminActivateUser(request, env, activateMatch[1]);
    }

    // Admin: Delete user
    const deleteMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)$/);
    if (deleteMatch && method === 'DELETE') {
      return handleAdminDeleteUser(request, env, deleteMatch[1]);
    }

    // Admin: Update role
    const roleMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/role$/);
    if (roleMatch && method === 'PATCH') {
      return handleAdminUpdateRole(request, env, roleMatch[1]);
    }

    // Admin: Update credits
    const creditsMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/credits$/);
    if (creditsMatch && method === 'POST') {
      return handleAdminUpdateCredits(request, env, creditsMatch[1]);
    }

    // Admin: Get credit history
    const creditHistoryMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/credits\/history$/);
    if (creditHistoryMatch && method === 'GET') {
      return handleAdminGetCreditHistory(request, env, creditHistoryMatch[1]);
    }

    // Admin: Get activity log
    const activityLogMatch = path.match(/^\/api\/admin\/users\/([a-f0-9-]+)\/activity$/);
    if (activityLogMatch && method === 'GET') {
      return handleAdminGetActivityLog(request, env, activityLogMatch[1]);
    }

    // Health check
    if (path === '/health' && method === 'GET') {
      return jsonResponse({ status: 'ok' }, 200, request, env);
    }

    // 404 Not Found
    return jsonResponse(
      { error: 'Not found' },
      404,
      request,
      env
    );
  },
};
