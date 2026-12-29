import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users, type DbUser } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: DbUser;
}

export async function syncAppUser(decoded: DecodedIdToken): Promise<DbUser> {
  const uid = decoded.uid;
  const email = decoded.email ?? '';
  const displayName =
    typeof decoded.name === 'string' && decoded.name.trim()
      ? decoded.name.trim()
      : null;

  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing[0]) {
      const updated = await db
        .update(users)
        .set({
          email,
          displayName: existing[0].displayName ?? displayName,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    // Jika tabel users masih kosong, akun pertama otomatis menjadi admin yang disetujui
    // agar pemilik sistem dapat langsung mengelola persetujuan akun & perangkat.
    const totalRows = await db.select({ total: count() }).from(users);
    const isFirstUser = Number(totalRows[0]?.total ?? 0) === 0;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        role: isFirstUser ? 'admin' : 'tamu',
        status: isFirstUser ? 'disetujui' : 'menunggu',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('Gagal menyinkronkan data pengguna.', { cause: error });
  }
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token otentikasi tidak ditemukan.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token otentikasi kosong.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.appUser = await syncAppUser(decoded);
    next();
  } catch (error) {
    console.error('Error verifying auth token:', error);
    res.status(401).json({ error: 'Token otentikasi tidak valid atau kedaluwarsa.' });
  }
}

export function requireRole(allowedRoles: Array<'admin' | 'petugas' | 'tamu'>) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const appUser = req.appUser;
    if (!appUser) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
      return;
    }
    if (appUser.status !== 'disetujui') {
      res.status(403).json({
        error:
          appUser.status === 'ditolak'
            ? 'Akses akun Anda ditolak oleh admin.'
            : 'Akun Anda masih menunggu persetujuan admin.',
      });
      return;
    }
    if (!allowedRoles.includes(appUser.role as 'admin' | 'petugas' | 'tamu')) {
      res.status(403).json({ error: 'Peran Anda tidak memiliki izin untuk aksi ini.' });
      return;
    }
    next();
  };
}
