import 'dotenv/config';
import bcrypt from 'bcrypt';
import { prisma } from './lib/prisma.js';

async function main() {
  console.log('Seeding demo users…');

  const passwordHash = await bcrypt.hash('password123', 12);

  await prisma.user.upsert({
    where: { email: 'alice@example.com' },
    update: {},
    create: { email: 'alice@example.com', passwordHash },
  });

  await prisma.user.upsert({
    where: { email: 'bob@example.com' },
    update: {},
    create: { email: 'bob@example.com', passwordHash },
  });

  await prisma.user.upsert({
    where: { email: 'carol@example.com' },
    update: {},
    create: { email: 'carol@example.com', passwordHash },
  });

  console.log('Users ready:');
  console.log('  alice@example.com / password123  (owner)');
  console.log('  bob@example.com   / password123  (editor on Alice docs)');
  console.log('  carol@example.com / password123  (viewer on Alice docs)');
  console.log('Done. Upload files after logging in as Alice to try sharing.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
