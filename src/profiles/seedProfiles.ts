import { prisma } from '../db.js';
import { builtinProfiles } from './builtinProfiles.js';

export async function seedBuiltinProfiles(): Promise<void> {
  for (const profile of builtinProfiles) {
    await prisma.printProfile.upsert({
      where: { slug: profile.id },
      update: {
        name: profile.name,
        description: profile.description,
        config: profile as never,
        isBuiltin: true
      },
      create: {
        slug: profile.id,
        name: profile.name,
        description: profile.description,
        config: profile as never,
        isBuiltin: true
      }
    });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedBuiltinProfiles()
    .then(() => prisma.$disconnect())
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
