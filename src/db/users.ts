import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { authUsers } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const existingCountRes = await db.select({ total: count() }).from(authUsers);
    const isFirstUser = Number(existingCountRes[0]?.total || 0) === 0;
    const defaultRole = isFirstUser ? 'Admin' : 'Guru';

    const result = await db
      .insert(authUsers)
      .values({
        uid,
        email,
        displayName,
        role: defaultRole
      })
      .onConflictDoUpdate({
        target: authUsers.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {})
        }
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}
