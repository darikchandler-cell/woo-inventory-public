import { neon } from '@neondatabase/serverless';

export type NeonClient = ReturnType<typeof neon>;

// Server-side helper to create a Neon client on demand.
export function createNeonClient(connectionString: string): NeonClient {
  const trimmed = (connectionString || '').trim();
  if (!trimmed) {
    throw new Error('DATABASE_URL is not set');
  }
  return neon(trimmed);
}
