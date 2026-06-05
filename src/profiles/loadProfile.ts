import { prisma } from '../db.js';
import type { ProfileConfig } from '../preflight/types.js';

export async function loadProfile(profileId: string): Promise<ProfileConfig> {
  const profile = await prisma.printProfile.findFirst({
    where: { OR: [{ id: profileId }, { slug: profileId }] }
  });
  if (!profile) throw new Error(`Profile not found: ${profileId}`);
  return profile.config as unknown as ProfileConfig;
}

export async function listProfiles() {
  return prisma.printProfile.findMany({ orderBy: [{ isBuiltin: 'desc' }, { name: 'asc' }] });
}

export async function createPrintProfile(input: {
  slug: string;
  name: string;
  description?: string;
  config: ProfileConfig;
  isBuiltin?: boolean;
}) {
  return prisma.printProfile.create({
    data: {
      slug: input.slug,
      name: input.name,
      description: input.description,
      config: input.config as never,
      isBuiltin: input.isBuiltin ?? false
    }
  });
}
