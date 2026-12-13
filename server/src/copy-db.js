/*
 * Copies the SmartCampus data from one MongoDB to another, e.g. from the
 * MongoDB on this laptop to a MongoDB Atlas cloud database.
 *
 *   npm run db:copy                 copy local → the MONGODB_URI in server/.env
 *   npm run db:copy -- --from <uri> copy from another source
 *   npm run db:copy -- --force      overwrite a target that already has data
 *
 * Only the SmartCampus database is read; other databases on the server are untouched.
 * Documents keep their _id values, so all links between them (users, departments,
 * attendance…) stay valid. Indexes are rebuilt when the server starts.
 */
import mongoose from 'mongoose';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const SOURCE = flag('--from') || 'mongodb://127.0.0.1:27017/smartcampus';
const TARGET = process.env.MONGODB_URI;
const FORCE = args.includes('--force');

const hide = (uri) => uri.replace(/\/\/([^:@/]+):([^@/]+)@/, '//$1:****@');

function fail(msg) { console.error(`\n✖ ${msg}\n`); process.exitCode = 1; }

async function main() {
  if (!TARGET) return fail('MONGODB_URI is empty in server/.env. Paste your Atlas connection string there first.');
  if (TARGET.replace(/\/+$/, '') === SOURCE.replace(/\/+$/, '')) return fail('MONGODB_URI still points at the local database. Put the Atlas connection string in server/.env first.');

  console.log(`From: ${hide(SOURCE)}\nTo:   ${hide(TARGET)}\n`);
  const src = await mongoose.createConnection(SOURCE, { serverSelectionTimeoutMS: 8000 }).asPromise()
    .catch((e) => { throw new Error(`Cannot open the source database: ${e.message}`); });
  const dst = await mongoose.createConnection(TARGET, { serverSelectionTimeoutMS: 15000 }).asPromise()
    .catch((e) => { throw new Error(`Cannot open the Atlas database: ${e.message}\nCheck the password in the connection string and that Network Access allows your IP.`); });

  try {
    if (!dst.db.databaseName || dst.db.databaseName === 'test') {
      return fail('The connection string has no database name. Add /smartcampus before the "?", e.g. ...mongodb.net/smartcampus?retryWrites=true');
    }
    const names = (await src.db.listCollections({}, { nameOnly: true }).toArray())
      .map((c) => c.name).filter((n) => !n.startsWith('system.'));
    if (!names.length) return fail('The source database is empty; nothing to copy.');

    const existing = await dst.db.collection('users').countDocuments();
    if (existing && !FORCE) return fail(`The target already has ${existing} users. Run again with --force to replace its data.`);

    for (const name of names) {
      const docs = await src.db.collection(name).find().toArray();
      const target = dst.db.collection(name);
      await target.deleteMany({});
      if (docs.length) await target.insertMany(docs, { ordered: false });
      const check = await target.countDocuments();
      console.log(`  ${check === docs.length ? '✔' : '✖'} ${name.padEnd(14)} ${docs.length} copied${check === docs.length ? '' : `, but target has ${check}`}`);
    }
    console.log('\nDone. Restart the server (npm run dev) to use the cloud database.');
  } finally {
    await Promise.allSettled([src.close(), dst.close()]);
  }
}

main().catch((e) => fail(e.message));
