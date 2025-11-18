#!/bin/bash

# Generate Ed25519 key pair for JWT signing
echo "Generating Ed25519 key pair for JWT signing..."

# Generate private key
openssl genpkey -algorithm ed25519 -out /tmp/ed25519_private.pem

# Generate public key
openssl pkey -in /tmp/ed25519_private.pem -pubout -out /tmp/ed25519_public.pem

# Convert to base64
PRIVATE_KEY_B64=$(cat /tmp/ed25519_private.pem | base64 | tr -d '\n')
PUBLIC_KEY_B64=$(cat /tmp/ed25519_public.pem | base64 | tr -d '\n')

echo ""
echo "=== Add these to your .env file ==="
echo ""
echo "JWT_PRIVATE_KEY=$PRIVATE_KEY_B64"
echo "JWT_PUBLIC_KEY=$PUBLIC_KEY_B64"
echo ""
echo "=== Keys saved to /tmp/ed25519_private.pem and /tmp/ed25519_public.pem ==="
echo "Keep these files secure and delete them after adding to .env"

# Cleanup
rm /tmp/ed25519_private.pem /tmp/ed25519_public.pem

