import prisma from '@/lib/db';

export async function getRandKeyByUsername(username) {
  return prisma.user.findUnique({
    where: {
      username,
    },
    select: {
      randkey: true,
    },
  });
}

export async function getUserByUsername(username) {
  return prisma.user.findUnique({
    where: {
      username,
    },
  });
}

export async function getUserByRandKey(randkey) {
  // migrate.py used to give accounts without a key their number, which anybody
  // can guess. These users have to create a new key on the account page.
  if (/^\d{1,10}$/.test(randkey)) {
    return null;
  }

  return prisma.user.findUnique({
    where: {
      randkey,
    },
  });
}

export async function userIsAdmin(username) {
  const user = await prisma.user.findFirst({
    where: {
      username,
    },
    select: {
      role: true,
    },
  });

  return user?.role === 'admin';
}
