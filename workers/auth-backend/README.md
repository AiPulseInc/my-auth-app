# Cloudflare Workers Authentication Backend

This is a Cloudflare Workers-based authentication backend using D1 (Cloudflare's SQLite database) for persistent storage and Cloudflare Secrets for secure configuration.

## Features

- User registration with email and password
- Secure password hashing using PBKDF2 (600,000 iterations - OWASP recommended)
- JWT-based authentication
- Cloudflare D1 database for persistent user storage
- CORS support for Next.js frontend
- Secure secrets management with Cloudflare

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ installed
- [Cloudflare account](https://dash.cloudflare.com/sign-up)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/) installed

## Installation

1. Navigate to the workers directory:
```bash
cd my-auth-app/workers/auth-backend
```

2. Install dependencies:
```bash
npm install
```

## Database Setup

### 1. Create D1 Database

Create a new D1 database:
```bash
wrangler d1 create auth_db
```

This will output a database ID. Copy it and update the `database_id` in `wrangler.toml`.

### 2. Run Database Migrations

For local development:
```bash
wrangler d1 execute auth_db --local --file=./schema.sql
```

For production:
```bash
wrangler d1 execute auth_db --remote --file=./schema.sql
```

## Secrets Configuration

Set up the required secrets for your worker:

### 1. JWT Secret

Generate a secure random secret:
```bash
openssl rand -base64 32
```

Set it as a secret:
```bash
# For production
wrangler secret put JWT_SECRET

# For local development, create .dev.vars file:
echo "JWT_SECRET=your-generated-secret-here" > .dev.vars
```

### 2. NextAuth Secret

Generate another secret for NextAuth:
```bash
openssl rand -base64 32
```

Set it:
```bash
# For production
wrangler secret put NEXTAUTH_SECRET

# For local development, add to .dev.vars:
echo "NEXTAUTH_SECRET=your-generated-secret-here" >> .dev.vars
```

### 3. Update ALLOWED_ORIGIN

In `wrangler.toml`, update the `ALLOWED_ORIGIN` variable:
```toml
[vars]
ALLOWED_ORIGIN = "https://your-production-domain.com"
```

For local development with the default Next.js dev server, keep it as `http://localhost:3000`.

## Local Development

1. Start the worker locally:
```bash
npm run dev
```

The worker will be available at `http://localhost:8787`.

2. Test the health endpoint:
```bash
curl http://localhost:8787/health
```

## API Endpoints

### POST `/api/auth/register`
Register a new user.

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "userId": "uuid-here"
}
```

### POST `/api/auth/login`
Authenticate a user and receive a JWT token.

**Request:**
```json
{
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "token": "jwt-token-here",
  "user": {
    "id": "uuid-here",
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

### GET `/api/auth/verify`
Verify a JWT token.

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response (200):**
```json
{
  "success": true,
  "user": {
    "id": "uuid-here",
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

### GET `/api/users/:userId`
Get user profile by ID (requires authentication).

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response (200):**
```json
{
  "success": true,
  "user": {
    "id": "uuid-here",
    "name": "John Doe",
    "email": "john@example.com",
    "created_at": 1234567890
  }
}
```

### GET `/health`
Health check endpoint.

**Response (200):**
```json
{
  "status": "ok"
}
```

## Deployment

### 1. Update Configuration

Ensure your `wrangler.toml` has the correct production settings:
- Database ID from D1 creation
- Production ALLOWED_ORIGIN

### 2. Deploy to Cloudflare

```bash
npm run deploy
```

### 3. Update Next.js Environment

After deployment, update your Next.js `.env.local`:
```
NEXT_PUBLIC_WORKER_API_URL=https://auth-backend.your-subdomain.workers.dev
```

## Security Features

- **PBKDF2 Password Hashing**: 600,000 iterations with SHA-512 (OWASP recommended)
- **Random Salt**: 16-byte random salt per user
- **UUID User IDs**: Secure, non-sequential user identifiers
- **JWT Tokens**: Stateless authentication with configurable expiration
- **CORS Protection**: Restricts access to specified origins
- **Input Validation**: Email format and password strength validation
- **Secure Secrets**: Cloudflare Secrets for sensitive configuration

## Security Best Practices

1. **Never commit secrets** to version control
2. **Use HTTPS** in production (Cloudflare Workers enforce this)
3. **Rotate secrets** periodically
4. **Monitor logs** via `wrangler tail` for suspicious activity
5. **Rate limiting**: Consider adding Cloudflare rate limiting rules
6. **Set strong CORS policies** to restrict origins

## Database Queries

To inspect your database:

```bash
# Local
wrangler d1 execute auth_db --local --command "SELECT * FROM users"

# Production
wrangler d1 execute auth_db --remote --command "SELECT * FROM users"
```

## Monitoring

View real-time logs:
```bash
npm run tail
```

Or with wrangler:
```bash
wrangler tail
```

## Troubleshooting

### CORS Errors
- Ensure `ALLOWED_ORIGIN` matches your Next.js app URL
- Check that your Next.js app is sending the `Origin` header

### Database Connection Errors
- Verify database ID in `wrangler.toml` matches the created database
- Ensure schema has been applied (`wrangler d1 execute`)

### Authentication Failures
- Verify secrets are set correctly (`wrangler secret list`)
- Check that JWT_SECRET is the same in both local (.dev.vars) and production

### 404 Errors
- Confirm worker is deployed: `wrangler deployments list`
- Check the worker URL in Cloudflare dashboard

## Development Tips

1. Use `.dev.vars` for local secrets (never commit this file)
2. Test with curl or Postman before integrating with Next.js
3. Use `console.log` statements - they appear in `wrangler tail`
4. Check D1 insights in Cloudflare dashboard for query performance

## License

This project is provided as-is for educational purposes.
