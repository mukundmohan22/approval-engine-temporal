import { db } from './db.js';

export class UserRepository {
  async listAll() {
    const result = await db.query('SELECT * FROM users ORDER BY role ASC, created_at ASC');
    return result.rows;
  }

  async getById(userId: string) {
    const result = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
    return result.rows[0] ?? null;
  }

  async findByRole(role: string) {
    const result = await db.query('SELECT * FROM users WHERE role = $1 ORDER BY created_at ASC', [role]);
    return result.rows;
  }
}
