# Environment Variables Setup Guide

## Required Environment Variables

These variables **must** be set for the application to run:

### 1. JWT Configuration (REQUIRED)

- `JWT_ISSUER` - The issuer identifier (e.g., `https://auth.example.com`)
- `JWT_AUDIENCE` - The audience identifier (e.g., `https://api.example.com`)
- `JWT_PRIVATE_KEY` - Base64-encoded Ed25519 private key for signing tokens
- `JWT_PUBLIC_KEY` - Base64-encoded Ed25519 public key for verifying tokens

### 2. Cookie Security (REQUIRED)

- `COOKIE_SECRET` - Random 32+ byte secret for cookie signing (use a secure random string)

## Optional Environment Variables

These have sensible defaults but can be customized:

### Server Configuration

- `NODE_ENV` - Environment mode (default: `development`)
- `PORT` - Server port (default: `4000`)
- `HOST` - Server host (default: `0.0.0.0`)
- `TRUST_PROXY` - Trust proxy headers (default: `false`)

### Token Expiration

- `ACCESS_TOKEN_TTL` - Access token lifetime (default: `10m`)
  - Format: `5m`, `10m`, `1h`, `2h`, etc.
- `REFRESH_TOKEN_TTL` - Refresh token lifetime (default: `30d`)
  - Format: `7d`, `30d`, `90d`, etc.

### Cookie Configuration

- `COOKIE_DOMAIN` - Cookie domain (default: empty, uses current domain)
- `COOKIE_SECURE` - Require HTTPS for cookies (default: `true`)
  - Set to `false` only for local development

### WebAuthn Configuration

- `WEB_ORIGIN` - Origin for WebAuthn (default: `https://localhost:3000`)
  - Must match your frontend URL

### MFA Configuration

- `MFA_ENFORCED` - Require MFA for all users (default: `false`)
  - Set to `true` to enforce MFA on registration

### Logging

- `LOG_FORMAT` - Log format (default: `combined`)

## Quick Setup

### Step 1: Generate Ed25519 Keys

Run the key generation script:

```bash
./scripts/generate-keys.sh
```

Or manually:

```bash
# Generate private key
openssl genpkey -algorithm ed25519 -out /tmp/ed25519_private.pem

# Generate public key
openssl pkey -in /tmp/ed25519_private.pem -pubout -out /tmp/ed25519_public.pem

# Convert to base64
JWT_PRIVATE_KEY=$(cat /tmp/ed25519_private.pem | base64 | tr -d '\n')
JWT_PUBLIC_KEY=$(cat /tmp/ed25519_public.pem | base64 | tr -d '\n')

echo "JWT_PRIVATE_KEY=$JWT_PRIVATE_KEY"
echo "JWT_PUBLIC_KEY=$JWT_PUBLIC_KEY"
```

### Step 2: Generate Cookie Secret

```bash
# Generate a random 32-byte secret
COOKIE_SECRET=$(openssl rand -base64 32)
echo "COOKIE_SECRET=$COOKIE_SECRET"
```

### Step 3: Create .env File

Create a `.env` file in the project root:

```env
# Server Configuration
NODE_ENV=development
PORT=4000
HOST=0.0.0.0
TRUST_PROXY=false

# JWT Configuration (REQUIRED - use values from Step 1)
JWT_ISSUER=https://auth.example.com
JWT_AUDIENCE=https://api.example.com
JWT_PRIVATE_KEY=<paste_private_key_from_step_1>
JWT_PUBLIC_KEY=<paste_public_key_from_step_1>

# Token TTL
ACCESS_TOKEN_TTL=10m
REFRESH_TOKEN_TTL=30d

# Cookie Configuration (REQUIRED - use value from Step 2)
COOKIE_SECRET=<paste_secret_from_step_2>
COOKIE_DOMAIN=
COOKIE_SECURE=true

# WebAuthn Configuration
WEB_ORIGIN=https://localhost:3000

# MFA Configuration
MFA_ENFORCED=false

# Logging
LOG_FORMAT=combined
```

### Step 4: Verify Setup

The application will fail to start if required variables are missing. Check that all required variables are set before running.

## Security Notes

1. **Never commit `.env` file** - Add it to `.gitignore`
2. **Use strong secrets** - Generate random values for `COOKIE_SECRET`
3. **Rotate keys regularly** - Plan to rotate JWT keys every 90 days
4. **Use HTTPS in production** - Set `COOKIE_SECURE=true` and ensure TLS
5. **Protect private keys** - Store JWT private keys in a secure secret manager in production
