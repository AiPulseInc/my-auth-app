# Authentication System with Next.js & Cloudflare Workers

A full-stack authentication system built with Next.js 15, NextAuth.js, and Cloudflare Workers with D1 database.

## 🌟 Features

- **User Registration & Login**: Secure authentication with email and password
- **JWT-based Sessions**: Stateless authentication using NextAuth.js
- **Password Reset**: Email-based password reset with Resend API
- **Admin Dashboard**: User management, approval system, and credit management
- **User Management**: View users by status, search, filter, and manage accounts
- **Credit System**: Admin can add/subtract credits with transaction logging
- **Role Management**: Admin can promote/demote users with confirmation modals
- **Custom UI**: Styled confirmation modals for delete and role changes
- **Cloudflare Workers Backend**: Serverless API with global edge deployment
- **D1 Database**: Persistent user storage with Cloudflare's SQLite database
- **Password Security**: PBKDF2 hashing with 100,000 iterations and unique salts
- **Protected Routes**: Server and client-side route protection
- **Responsive UI**: Modern design with Tailwind CSS
- **TypeScript**: Full type safety across the stack
- **Production Deployment**: Live on Vercel (frontend) + Cloudflare (backend)

## 📋 Table of Contents

- [Project Structure](#project-structure)
- [Technology Stack](#technology-stack)
- [Getting Started](#getting-started)
- [Development](#development)
- [Deployment](#deployment)
- [API Documentation](#api-documentation)
- [Security](#security)
- [Troubleshooting](#troubleshooting)

## 🏗️ Project Structure

```
my-auth-app/
├── app/                          # Next.js app directory
│   ├── api/
│   │   └── auth/
│   │       ├── [...nextauth]/    # NextAuth configuration
│   │       ├── register/         # Registration endpoint (proxy)
│   │       └── types.ts          # Type definitions
│   ├── components/               # React components
│   ├── dashboard/                # Protected dashboard page
│   ├── login/                    # Login page
│   ├── register/                 # Registration page
│   ├── about/                    # About page
│   ├── layout.tsx                # Root layout
│   ├── nav.tsx                   # Navigation component
│   ├── providers.tsx             # Session provider
│   └── page.tsx                  # Home page
├── workers/                      # Cloudflare Workers
│   └── auth-backend/
│       ├── src/
│       │   ├── index.ts          # Main worker entry
│       │   ├── types.ts          # Type definitions
│       │   └── utils/
│       │       └── crypto.ts     # Cryptographic utilities
│       ├── schema.sql            # Database schema
│       ├── wrangler.toml         # Worker configuration
│       ├── package.json
│       └── README.md             # Worker documentation
├── public/                       # Static assets
├── .env.local.example            # Environment variables template
├── DEPLOYMENT.md                 # Deployment guide
└── README.md                     # This file
```

## 🛠️ Technology Stack

### Frontend
- **Next.js 15.0.3**: React framework with App Router
- **React 19**: UI library
- **NextAuth.js 4.24**: Authentication for Next.js
- **Tailwind CSS**: Utility-first CSS framework
- **TypeScript**: Type-safe JavaScript

### Backend
- **Cloudflare Workers**: Serverless edge computing
- **Cloudflare D1**: Distributed SQLite database
- **Web Crypto API**: Password hashing and JWT signing
- **TypeScript**: Type-safe JavaScript

### Security
- **PBKDF2**: Password hashing (100,000 iterations, SHA-512)
- **JWT**: JSON Web Tokens for stateless sessions
- **CORS**: Cross-Origin Resource Sharing protection
- **UUID**: Secure user ID generation

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or higher
- npm or yarn
- Cloudflare account
- Wrangler CLI

### Installation

1. **Install dependencies**

Frontend:
```bash
npm install
```

Backend:
```bash
cd workers/auth-backend
npm install
cd ../..
```

2. **Set up environment variables**

Copy the example file:
```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret-here
NEXT_PUBLIC_WORKER_API_URL=http://localhost:8787
```

Generate secrets:
```bash
openssl rand -base64 32
```

3. **Set up Cloudflare Worker**

Navigate to worker directory:
```bash
cd workers/auth-backend
```

Copy dev vars:
```bash
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars` with the generated secrets.

4. **Login to Cloudflare**

```bash
npx wrangler login
```

5. **Initialize database**

Create D1 database:
```bash
npx wrangler d1 create auth_db
```

Copy the database ID from the output and update `wrangler.toml`:
```toml
database_id = "your-database-id-here"
```

Initialize schema:
```bash
npx wrangler d1 execute auth_db --local --file=./schema.sql
npx wrangler d1 execute auth_db --remote --file=./schema.sql
```

## 💻 Development

### Running Locally

1. **Start the Cloudflare Worker** (in `workers/auth-backend`):
```bash
npm run dev
```
Worker runs on http://localhost:8787

2. **Start the Next.js app** (in project root):
```bash
npm run dev
```
App runs on http://localhost:3000

### Testing

**Test Worker Endpoints:**

Health check:
```bash
curl http://localhost:8787/health
```

Register user:
```bash
curl -X POST http://localhost:8787/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"password123"}'
```

Login:
```bash
curl -X POST http://localhost:8787/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'
```

## 📦 Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

### Quick Deploy

1. **Deploy Cloudflare Worker**:
```bash
cd workers/auth-backend
npm run deploy
```

2. **Set production secrets**:
```bash
echo "your-secret" | npx wrangler secret put JWT_SECRET
echo "your-secret" | npx wrangler secret put NEXTAUTH_SECRET
```

3. **Deploy Next.js** (Vercel example):
```bash
vercel --prod
```

Update environment variables in your hosting platform with the production worker URL.

## 📚 API Documentation

### Worker Endpoints

#### POST `/api/auth/register`
Register a new user.

**Request Body:**
```json
{
  "name": "string",
  "email": "string",
  "password": "string (min 8 characters)"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "userId": "uuid"
}
```

**Error Responses:**
- 400: Missing fields or invalid email
- 409: User already exists
- 500: Internal server error

#### POST `/api/auth/login`
Authenticate user and receive JWT.

**Request Body:**
```json
{
  "email": "string",
  "password": "string"
}
```

**Response (200):**
```json
{
  "success": true,
  "token": "jwt-token",
  "user": {
    "id": "uuid",
    "name": "string",
    "email": "string"
  }
}
```

**Error Responses:**
- 401: Invalid credentials
- 500: Internal server error

#### GET `/api/auth/verify`
Verify JWT token.

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response (200):**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "name": "string",
    "email": "string"
  }
}
```

**Error Responses:**
- 401: Invalid or expired token
- 404: User not found

#### GET `/api/users/:userId`
Get user profile (requires authentication).

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response (200):**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "name": "string",
    "email": "string",
    "created_at": "timestamp"
  }
}
```

#### GET `/health`
Health check endpoint.

**Response (200):**
```json
{
  "status": "ok"
}
```

## 🔒 Security

### Password Security
- PBKDF2 hashing with 100,000 iterations (Cloudflare Workers maximum)
- SHA-512 hash algorithm
- 16-byte random salt per user
- 64-byte (512-bit) output

### Authentication
- JWT-based stateless sessions
- 24-hour token expiration
- Secure secret storage in Cloudflare Secrets

### Best Practices
- HTTPS enforced in production
- CORS configured for specific origins
- Generic error messages (no user enumeration)
- Input validation on all endpoints
- Type-safe code with TypeScript

### Security Considerations
- **Local Development**: Uses `.dev.vars` for secrets (not committed)
- **Production**: Uses Cloudflare Secrets (encrypted at rest)
- **Database**: D1 provides automatic backups and point-in-time recovery

## 🔧 Configuration

### Next.js Environment Variables
```env
NEXTAUTH_URL=<your-app-url>
NEXTAUTH_SECRET=<secret-key>
NEXT_PUBLIC_WORKER_API_URL=<worker-url>
```

### Worker Configuration (wrangler.toml)
```toml
name = "auth-backend"
main = "src/index.ts"
compatibility_date = "2024-11-01"

[[d1_databases]]
binding = "DB"
database_name = "auth_db"
database_id = "<your-database-id>"

[vars]
ALLOWED_ORIGIN = "<your-frontend-url>"
```

## 🐛 Troubleshooting

### Common Issues

**1. CORS Errors**
- Ensure `ALLOWED_ORIGIN` in `wrangler.toml` matches your Next.js URL
- Check that both services are running

**2. Database Connection Errors**
- Verify database ID in `wrangler.toml`
- Ensure schema has been initialized

**3. Authentication Failures**
- Check that secrets match in both Next.js and Worker
- Verify `NEXT_PUBLIC_WORKER_API_URL` is correct

**4. Worker Not Deploying**
- Register workers.dev subdomain in Cloudflare dashboard
- Check account permissions

**5. "localhost refused to connect"**
- Ensure worker is running (`npm run dev` in workers/auth-backend)
- Check that port 8787 is not blocked

## 📖 Additional Documentation

- [DEPLOYMENT.md](./DEPLOYMENT.md) - Comprehensive deployment guide
- [workers/auth-backend/README.md](./workers/auth-backend/README.md) - Worker-specific documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [NextAuth.js Documentation](https://next-auth.js.org/)

## 🗺️ Roadmap

Completed:
- [x] Password reset functionality
- [x] Admin panel with user management
- [x] Credit system
- [x] Role management
- [x] Custom confirmation modals
- [x] Production deployment

Future improvements:
- [ ] Email verification
- [ ] OAuth providers (Google, GitHub)
- [ ] Two-factor authentication
- [ ] Rate limiting
- [ ] Session management dashboard
- [ ] User profile updates
- [ ] Audit logs
- [ ] Custom domain for Resend emails

## 📄 License

This project is provided as-is for educational purposes.

---

Built with ❤️ using Next.js and Cloudflare Workers
