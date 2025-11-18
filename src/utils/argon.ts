import argon2, { Options } from 'argon2';

const options: Options & { raw?: false } = {
  type: argon2.argon2id,
  timeCost: 3,
  memoryCost: 65536,
  parallelism: 1,
};

export async function hashSecret(secret: string): Promise<string> {
  return argon2.hash(secret, options);
}

export async function verifySecret(
  hash: string,
  secret: string,
): Promise<boolean> {
  return argon2.verify(hash, secret, options);
}




