import bcrypt from 'bcryptjs';

import { connectDb, disconnectDb } from '../config/db';
import { logger } from '../lib/logger';
import { UserModel } from '../modules/user/user.model';
import { PLATFORM_ROLES } from '../modules/user/roles';

/**
 * Sets (or resets) the login password for a platform account — `super_admin`
 * or `support_engineer`. These accounts are tenant-less (no `schoolId`) and log
 * in by `username`, so this script targets them by username only.
 *
 * The password is NEVER stored in source. Pass it at run time, either as an
 * environment variable (preferred — stays out of shell history) or as a CLI
 * flag. The value is hashed with bcrypt (cost 10) exactly like the auth service
 * (`auth.service.ts`), so the resulting login works identically.
 *
 * Usage (run on the server, from the backend dir):
 *
 *   # reset an existing account
 *   NEW_PASSWORD='the-secret' npm run set:platform-password -- --username superadmin
 *
 *   # or pass everything as flags
 *   npm run set:platform-password -- --username support --password 'the-secret'
 *
 *   # create the account if it does not exist yet
 *   NEW_PASSWORD='the-secret' npm run set:platform-password -- \
 *     --username support --role support_engineer --name 'Support Engineer' --create
 *
 * Flags:
 *   --username <handle>   (required) login handle, e.g. superadmin / support
 *   --password <secret>   password; omit to read from NEW_PASSWORD env instead
 *   --role <role>         super_admin | support_engineer (only used with --create;
 *                         defaults to super_admin)
 *   --name <display>      display name (only used with --create)
 *   --create              create the account if no user with that username exists
 *
 * Safe to run repeatedly. Only ever writes the one matched account.
 */

type Flags = {
  username?: string;
  password?: string;
  role?: string;
  name?: string;
  create: boolean;
};

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { create: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--username':
        flags.username = argv[++i];
        break;
      case '--password':
        flags.password = argv[++i];
        break;
      case '--role':
        flags.role = argv[++i];
        break;
      case '--name':
        flags.name = argv[++i];
        break;
      case '--create':
        flags.create = true;
        break;
      default:
        break;
    }
  }
  return flags;
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const username = flags.username?.trim().toLowerCase();
  const password = flags.password ?? process.env.NEW_PASSWORD ?? '';

  if (!username) {
    throw new Error('Missing --username. Example: --username superadmin');
  }
  if (password.length < 8) {
    throw new Error(
      'Password missing or too short (min 8 chars). Pass it via NEW_PASSWORD env or --password.',
    );
  }

  await connectDb();

  const passwordHash = await bcrypt.hash(password, 10);

  let user = await UserModel.findOne({ username }).select('+passwordHash');

  if (!user) {
    if (!flags.create) {
      throw new Error(
        `No account with username "${username}". Re-run with --create (and --role/--name) to create it.`,
      );
    }
    const role = (flags.role ?? 'super_admin').trim();
    if (!(PLATFORM_ROLES as readonly string[]).includes(role)) {
      throw new Error(`--role must be one of: ${PLATFORM_ROLES.join(', ')}`);
    }
    user = await UserModel.create({
      name: flags.name?.trim() || username,
      username,
      role,
      passwordHash,
      active: true,
      mustChangePassword: false,
      // Platform accounts carry NO schoolId (tenant-less), matching seed.ts.
    });
    logger.info({ username, role, id: String(user._id) }, 'platform account CREATED with password');
  } else {
    user.passwordHash = passwordHash;
    user.active = true;
    user.mustChangePassword = false;
    await user.save();
    logger.info(
      { username, role: user.role, id: String(user._id) },
      'platform account password RESET',
    );
  }

  await disconnectDb();
  logger.info('Done. The password was not logged. Store it securely.');
}

main().catch((err) => {
  logger.error({ err: err instanceof Error ? err.message : err }, 'set-platform-password failed');
  process.exit(1);
});
