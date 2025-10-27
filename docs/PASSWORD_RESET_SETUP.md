# Password Reset Setup Guide

✅ **Status**: Fully implemented and deployed in production

The password reset feature uses Resend for email delivery and is currently live in production. Follow these steps to set it up for your own deployment.

## 1. Create a Resend Account

1. Go to [https://resend.com/signup](https://resend.com/signup)
2. Sign up for a free account
3. You'll get **3,000 emails per month** on the free tier

## 2. Get Your Resend API Key

1. Log in to [Resend Dashboard](https://resend.com/api-keys)
2. Click "Create API Key"
3. Give it a name (e.g., "Authentication App - Development")
4. Copy the API key (it starts with `re_`)

## 3. Verify Your Domain (Optional but Recommended)

For development, you can use Resend's onboarding domain, but for production you should verify your own domain:

1. Go to [Domains](https://resend.com/domains) in Resend
2. Click "Add Domain"
3. Enter your domain (e.g., `yourdomain.com`)
4. Add the DNS records provided by Resend to your domain's DNS settings
5. Wait for verification (usually takes a few minutes)

## 4. Update Environment Variables

### Local Development (.dev.vars)

Update `/workers/auth-backend/.dev.vars`:

```bash
RESEND_API_KEY=re_your_actual_api_key_here
APP_URL=http://localhost:3001
```

**Note**: The development server runs on port 3001 to avoid conflicts.

### Production (Cloudflare Workers)

Set the environment variables in Cloudflare Workers:

```bash
cd workers/auth-backend
echo "your-resend-api-key" | wrangler secret put RESEND_API_KEY

echo "https://your-app.vercel.app" | wrangler secret put APP_URL
```

**Current Production Setup:**
- APP_URL: Production Vercel deployment URL
- RESEND_API_KEY: Configured and working
- Emails sent from: `onboarding@resend.dev`

## 5. Update Email Sender Address

In `/workers/auth-backend/src/utils/email.ts`, update the `from` field on lines 16 and 70:

```typescript
// Change from:
from: 'noreply@yourdomain.com',

// To your verified domain or Resend onboarding domain:
from: 'noreply@resend.dev', // For development/testing
// OR
from: 'noreply@yourdomain.com', // For production with verified domain
```

## 6. Test the Password Reset Flow

**Development:**
1. Make sure both the Next.js app and Cloudflare Worker are running
2. Go to [http://localhost:3001/login](http://localhost:3001/login)
3. Click "Forgot your password?"
4. Enter a registered user's email
5. Check your email for the reset link
6. Click the link and set a new password
7. Try logging in with the new password

**Production:**
The password reset flow is fully functional at the production URL. Emails are delivered successfully via Resend API.

## Features Implemented

### Backend (Cloudflare Worker)

- ✅ `/api/auth/forgot-password` - Generates secure reset token and sends email
- ✅ `/api/auth/reset-password` - Validates token and updates password
- ✅ Email templates for reset link and confirmation
- ✅ Token expiration (1 hour)
- ✅ One-time use tokens
- ✅ Secure token generation using crypto.getRandomValues()

### Frontend (Next.js)

- ✅ `/forgot-password` - Request password reset
- ✅ `/reset-password` - Set new password with token
- ✅ "Forgot password?" link on login page
- ✅ Toast notifications for success/error messages
- ✅ Form validation

### Database

- ✅ `password_reset_tokens` table created
- ✅ Automatic cleanup of old tokens
- ✅ Prevents reuse of tokens

### Security Features

- ✅ **Email enumeration protection** - Always returns success message
- ✅ **Token expiration** - Tokens expire after 1 hour
- ✅ **One-time use** - Tokens can only be used once
- ✅ **Secure random tokens** - 64 character hex tokens
- ✅ **Password validation** - Minimum 8 characters
- ✅ **Confirmation emails** - User notified when password changes
- ✅ **HTTPS email links** - Configurable APP_URL

## Troubleshooting

### Emails not sending

1. Check that `RESEND_API_KEY` is set correctly in `.dev.vars`
2. Verify the API key is valid in [Resend Dashboard](https://resend.com/api-keys)
3. Check the worker logs for error messages:
   ```bash
   cd workers/auth-backend
   wrangler tail --local
   ```
4. Make sure the `from` email address is verified or using `@resend.dev`

### Reset link not working

1. Check that `APP_URL` is set correctly:
   - Development: `http://localhost:3001`
   - Production: Your Vercel deployment URL
2. Verify the token hasn't expired (1 hour limit)
3. Make sure the token hasn't already been used
4. Check browser console for errors
5. Ensure Next.js page has Suspense boundary for `useSearchParams()` (required in Next.js 15)

### Worker compilation errors

If you see TypeScript errors after installing Resend:

```bash
cd workers/auth-backend
npm install @types/node --save-dev
```

## Cost Considerations

### Resend Free Tier
- **3,000 emails/month** free
- Perfect for development and small applications
- No credit card required

### Paid Plans (if needed)
- Pro: $20/month for 50,000 emails
- Business: Custom pricing for higher volumes

## Next Steps

Consider adding these enhancements:

1. **Email templates** - Create custom HTML templates with your branding
2. **Rate limiting** - Prevent abuse by limiting reset requests per email
3. **Admin notifications** - Alert admins of suspicious password reset activity
4. **Password history** - Prevent reusing recent passwords
5. **Two-factor authentication** - Add 2FA as additional security layer

## Support

- Resend Documentation: https://resend.com/docs
- Resend API Reference: https://resend.com/docs/api-reference/introduction
- Cloudflare Workers: https://developers.cloudflare.com/workers/
