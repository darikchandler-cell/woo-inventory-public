import crypto from 'crypto';

const ENCRYPTION_PREFIX = 'enc:v1';

function getEncryptionKey(): Buffer {
  const rawKey = process.env.SETTINGS_ENCRYPTION_KEY;
  if (!rawKey) {
    throw new Error('SETTINGS_ENCRYPTION_KEY is not set');
  }

  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    key = Buffer.from(rawKey, 'hex');
  } else if (/^[A-Za-z0-9+/=]{43,44}$/.test(rawKey)) {
    key = Buffer.from(rawKey, 'base64');
  } else {
    key = Buffer.from(rawKey, 'utf8');
  }

  if (key.length !== 32) {
    throw new Error('SETTINGS_ENCRYPTION_KEY must be 32 bytes (base64 or hex)');
  }

  return key;
}

export function isEncrypted(value?: string | null): boolean {
  return !!value && value.startsWith(ENCRYPTION_PREFIX);
}

export function encryptSecret(value?: string | null): string | null {
  if (!value) return null;
  if (isEncrypted(value)) return value;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    ENCRYPTION_PREFIX,
    iv.toString('base64'),
    ciphertext.toString('base64'),
    tag.toString('base64')
  ].join(':');
}

export function decryptSecret(value?: string | null): string | null {
  if (!value) return null;
  if (!isEncrypted(value)) return value;

  const key = getEncryptionKey();
  const parts = value.split(':');
  if (parts.length !== 4) {
    throw new Error('Encrypted value has invalid format');
  }

  const [, ivB64, ciphertextB64, tagB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const ciphertext = Buffer.from(ciphertextB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}
