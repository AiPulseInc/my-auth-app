# Deployment Guide: Next.js + Cloudflare Workers Authentication

This guide walks you through deploying your authentication system with Cloudflare Workers backend and Next.js frontend.

## Production Deployment Status

✅ **Currently Deployed:**
- **Frontend**: Vercel at `https://my-auth-ev30jhp80-maciejs-projects-2913a921.vercel.app`
- **Backend**: Cloudflare Workers at `https://auth-backend.maciejkoniec.workers.dev`
- **Database**: Cloudflare D1 (production database ID: `2edbf820-d5cb-4f99-a471-14781bff0bdf`)
- **Email Service**: Resend API for password reset emails

## Overview

The architecture consists of:
- **Next.js Frontend**: Hosted on Vercel
- **Cloudflare Workers Backend**: Authentication API with D1 database
- **Cloudflare D1**: SQLite database for user storage
- **Cloudflare Secrets**: Secure storage for JWT and encryption keys
- **Resend API**: Transactional email service for password resets

## Prerequisites

- Cloudflare account
- Node.js 18+ installed
- Wrangler CLI installed: `npm install -g wrangler`
- Git repository

## Step 1: Deploy Cloudflare Workers Backend

### 1.1 Install Wrangler and Login

```bash
npm install -g wrangler
wrangler login
```

### 1.2 Navigate to Worker Directory

```bash
cd my-auth-app/workers/auth-backend
npm install
```

### 1.3 Create D1 Database

Create production database:
```bash
wrangler d1 create auth_db_prod
```

Create development database:
```bash
wrangler d1 create auth_db
```

Update `wrangler.toml` with both database IDs:
```toml
# Production database
[[d1_databases]]
binding = "DB"
database_name = "auth_db_prod"
database_id = "your-production-database-id-here"

# Development database
[[env.dev.d1_databases]]
binding = "DB"
database_name = "auth_db"
database_id = "your-development-database-id-here"
```

### 1.4 Initialize Database Schema

Initialize both production and development databases:
```bash
# Production database
wrangler d1 execute auth_db_prod --remote --file=./schema.sql

# Development database (for local testing)
wrangler d1 execute auth_db --local --file=./schema.sql
```

### 1.5 Set Secrets

Generate secrets:
```bash
# Generate JWT secret
openssl rand -base64 32

# Generate NextAuth secret
openssl rand -base64 32
```

Set them in Cloudflare:
```bash
# You'll be prompted to enter the value
echo "your-jwt-secret" | wrangler secret put JWT_SECRET
echo "your-nextauth-secret" | wrangler secret put NEXTAUTH_SECRET
echo "your-resend-api-key" | wrangler secret put RESEND_API_KEY
```

For development, create `.dev.vars` file:
```bash
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars`:
```env
JWT_SECRET=your-jwt-secret-here
NEXTAUTH_SECRET=your-nextauth-secret-here
RESEND_API_KEY=your-resend-api-key-here
APP_URL=http://localhost:3001
```

### 1.6 Update CORS Settings

Edit `wrangler.toml` to allow your frontend domain for both production and development:
```toml
# Production
[vars]
ALLOWED_ORIGIN = "https://your-vercel-app.vercel.app"

# Development
[env.dev.vars]
ALLOWED_ORIGIN = "http://localhost:3001"
```

### 1.7 Deploy Worker

```bash
npm run deploy
```

Note the deployed URL (e.g., `https://auth-backend.your-subdomain.workers.dev`).

## Step 2: Configure Next.js Frontend

### 2.1 Create Environment File

In the root of `my-auth-app`, create `.env.local`:

```bash
cd ../../  # Back to my-auth-app root
cp .env.local.example .env.local
```

### 2.2 Update Environment Variables

Edit `.env.local`:
```env
NEXTAUTH_URL=https://your-app-domain.com
NEXTAUTH_SECRET=your-nextauth-secret-from-step-1.5
NEXT_PUBLIC_WORKER_API_URL=https://auth-backend.your-subdomain.workers.dev
```

**Important**: Use the same `NEXTAUTH_SECRET` you set in Cloudflare secrets.

## Step 3: Deploy Next.js App to Vercel

### 3.1 Prepare for Deployment

Create `.npmrc` file to handle React 19 peer dependencies:
```bash
echo "legacy-peer-deps=true" > .npmrc
```

### 3.2 Install Vercel CLI

```bash
npm install -g vercel
```

### 3.3 Login to Vercel

```bash
vercel login
```

### 3.4 Deploy to Production

```bash
vercel --prod --yes
```

### 3.5 Set Environment Variables

Via Vercel CLI:
```bash
vercel env add NEXTAUTH_URL
# Enter: https://your-app.vercel.app

vercel env add NEXTAUTH_SECRET
# Enter: your-nextauth-secret (same as in Cloudflare)

vercel env add NEXT_PUBLIC_WORKER_API_URL
# Enter: https://auth-backend.your-subdomain.workers.dev
```

Or via Vercel Dashboard:
1. Go to your project → Settings → Environment Variables
2. Add the following variables for Production:
   - `NEXTAUTH_URL`: Your Vercel app URL
   - `NEXTAUTH_SECRET`: Same secret used in Cloudflare
   - `NEXT_PUBLIC_WORKER_API_URL`: Your Cloudflare Worker URL

### 3.6 Trigger Redeploy

After setting environment variables:
```bash
vercel --prod --yes
```

### Option B: Deploy to Netlify

1. Install Netlify CLI:
```bash
npm install -g netlify-cli
```

2. Deploy:
```bash
netlify deploy --prod
```

3. Set environment variables:
```bash
netlify env:set NEXTAUTH_URL "https://your-app.netlify.app"
netlify env:set NEXTAUTH_SECRET "your-secret"
netlify env:set NEXT_PUBLIC_WORKER_API_URL "https://auth-backend.workers.dev"
```

### Option C: Deploy to Cloudflare Pages

**Note**: As of Next.js 15, Cloudflare Pages deployment may have compatibility issues with static generation. Vercel (Option A) is recommended for Next.js 15 applications.

If you still want to try Cloudflare Pages:

1. Install @cloudflare/next-on-pages:
```bash
npm install -D @cloudflare/next-on-pages
```

2. Build for Cloudflare Pages:
```bash
npx @cloudflare/next-on-pages
```

3. Deploy:
```bash
wrangler pages deploy .vercel/output/static
```

4. Set environment variables via dashboard or CLI

## Step 4: Update CORS Settings

After deploying your frontend, update the Cloudflare Worker CORS settings:

1. Edit `workers/auth-backend/wrangler.toml`:
```toml
[vars]
ALLOWED_ORIGIN = "https://your-actual-deployed-url.com"
```

2. Redeploy worker:
```bash
cd workers/auth-backend
npm run deploy
```

## Step 5: Test the Deployment

1. Visit your deployed Next.js app
2. Try registering a new user
3. Log in with the registered user
4. Access the protected dashboard

### Test with curl

```bash
# Test health endpoint
curl https://auth-backend.your-subdomain.workers.dev/health

# Test registration
curl -X POST https://auth-backend.your-subdomain.workers.dev/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

# Test login
curl -X POST https://auth-backend.your-subdomain.workers.dev/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

## Step 6: Monitor and Maintain

### View Worker Logs
```bash
cd workers/auth-backend
npm run tail
```

### Check Database
```bash
wrangler d1 execute auth_db --remote --command "SELECT COUNT(*) FROM users"
```

### View Deployments
```bash
wrangler deployments list
```

## Security Checklist

- [ ] HTTPS enabled on all endpoints (automatic with Cloudflare)
- [ ] Secrets set and not committed to git
- [ ] CORS configured to allow only your frontend domain
- [ ] `.env.local` added to `.gitignore`
- [ ] Database backups configured (Cloudflare D1 auto-backups)
- [ ] Rate limiting enabled (optional, via Cloudflare dashboard)
- [ ] Monitor logs for suspicious activity

## Updating the Application

### Update Worker

1. Make changes in `workers/auth-backend/src/`
2. Deploy:
```bash
cd workers/auth-backend
npm run deploy
```

### Update Frontend

1. Make changes in Next.js app
2. Push to git (triggers auto-deploy on Vercel/Netlify)
   OR manually deploy:
```bash
vercel --prod  # or netlify deploy --prod
```

## Rollback

### Rollback Worker

```bash
wrangler rollback --message "Reason for rollback"
```

### Rollback Next.js (Vercel)

Use Vercel dashboard → Deployments → Select previous deployment → Promote to Production

## Common Issues

### CORS Errors
**Problem**: Frontend can't connect to worker
**Solution**: Ensure `ALLOWED_ORIGIN` in `wrangler.toml` matches your frontend URL exactly

### 401 Unauthorized
**Problem**: JWT verification fails
**Solution**: Ensure `NEXTAUTH_SECRET` and `JWT_SECRET` are correctly set in both systems

### Database Errors
**Problem**: User registration fails
**Solution**: Verify schema is applied: `wrangler d1 execute auth_db --remote --file=./schema.sql`

### Environment Variables Not Working
**Problem**: App can't find Worker URL
**Solution**:
- Vercel: Check Settings → Environment Variables
- Netlify: Use `netlify env:list` to verify
- Ensure variable names match exactly (including `NEXT_PUBLIC_` prefix)

## Cost Estimates

### Cloudflare Workers (Free Tier)
- 100,000 requests/day
- 10ms CPU time per request
- Sufficient for small to medium applications

### Cloudflare D1 (Free Tier)
- 5 GB storage
- 5 million reads/day
- 100,000 writes/day

### Next.js Hosting
- Vercel: Free for personal projects
- Netlify: Free for personal projects
- Cloudflare Pages: Free tier available

## Production Recommendations

1. **Enable Cloudflare Analytics**: Monitor traffic and performance
2. **Set up Alerts**: Get notified of errors or high traffic
3. **Implement Rate Limiting**: Prevent abuse
4. **Add Monitoring**: Use Sentry or similar for error tracking
5. **Regular Backups**: Export D1 database periodically
6. **Security Headers**: Configure via Cloudflare dashboard
7. **DDoS Protection**: Enable Cloudflare's built-in protection

## Support

For issues:
- Cloudflare Workers: https://developers.cloudflare.com/workers/
- Next.js: https://nextjs.org/docs
- Wrangler: https://developers.cloudflare.com/workers/wrangler/

## Completed Features

✅ **Already Implemented:**
- Password reset functionality via email (Resend API)
- Admin dashboard with user management
- User approval system
- Credit management system
- Role management (promote/demote users)
- Custom confirmation modals
- Production deployment

## Next Steps

Consider adding:
- Email verification for new registrations
- OAuth providers (Google, GitHub, etc.)
- Two-factor authentication
- Session management and revocation dashboard
- User profile updates
- Audit logs for admin actions
- Custom domain for Resend emails
