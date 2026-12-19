import { db } from 'sdk';
import { eq } from 'sdk/db';
import { admins } from '../schema.js';

export const DEFAULT_ADMIN_ID = 7387562399;

export async function initDefaultAdmin() {
  try {
    const existing = await db.select().from(admins).where(eq(admins.userId, DEFAULT_ADMIN_ID)).get();
    if (!existing) {
      await db.insert(admins)
        .values({ userId: DEFAULT_ADMIN_ID, addedAt: new Date().toISOString() })
        .run();
    }
  } catch (e) {
    console.error('initDefaultAdmin:', e.message);
  }
}

export async function isAdmin(userId) {
  if (!userId) return false;
  const row = await db.select().from(admins).where(eq(admins.userId, Number(userId))).get();
  return !!row;
}

export async function addAdmin(userId) {
  await db.insert(admins)
    .values({ userId: Number(userId), addedAt: new Date().toISOString() })
    .onConflictDoNothing()
    .run();
}

export async function removeAdmin(userId) {
  await db.delete(admins).where(eq(admins.userId, Number(userId))).run();
}

export async function listAdmins() {
  const rows = await db.select().from(admins).all();
  return rows.map(r => r.userId);
}
