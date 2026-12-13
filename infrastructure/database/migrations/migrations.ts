// ============================================================
// Migrations index — register all migrations here in order
// ============================================================
import type { Migration } from '../MigrationRunner'
import { migration001 } from './001_initial'

export const migrations: Migration[] = [
  migration001,
  // Add future migrations here:
  // migration002,
  // migration003,
]
