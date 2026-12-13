// Loads sample data for testing: npm run seed
// It ERASES the whole database first, so it refuses to run on a database that
// already has accounts unless you pass --force (npm run seed -- --force).
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/index.js';
import { seed } from './seed.js';

await connectDB();
const users = await User.countDocuments();
if (users > 0 && !process.argv.includes('--force')) {
  console.error(`Refusing to seed: the database already has ${users} account(s), and seeding would erase them.`);
  console.error('If you really want to wipe everything and load sample data, run: npm run seed -- --force');
  await disconnectDB();
  process.exit(1);
}
await seed({ reset: true });
await disconnectDB();
