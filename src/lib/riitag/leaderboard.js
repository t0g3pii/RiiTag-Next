import prisma from '@/lib/db';

// Larger page numbers overflow the database query
const getOffset = (page, limit) => limit * (Math.min(page, 1_000_000) - 1);

async function addPlayDates(games) {
  const dates = await prisma.playlog.groupBy({
    by: ['game_pk'],
    where: { game_pk: { in: games.map((game) => game.game_pk) } },
    _min: { played_on: true },
    _max: { played_on: true },
  });
  const datesByGame = new Map(dates.map((entry) => [entry.game_pk, entry]));

  return games.map((game) => ({
    ...game,
    first_played: datesByGame.get(game.game_pk)?._min.played_on ?? null,
    last_played: datesByGame.get(game.game_pk)?._max.played_on ?? null,
  }));
}

export async function getGameLeaderboard(page, limit) {
  const [total, games] = await prisma.$transaction([
    prisma.game.count({
      where: {
        playcount: {
          gt: 1,
        },
      },
    }),
    prisma.game.findMany({
      where: {
        playcount: {
          gt: 1,
        },
      },
      take: limit,
      skip: getOffset(page, limit),
      orderBy: {
        playcount: 'desc',
      },
    }),
  ]);

  return [total, await addPlayDates(games)];
}

export async function getGameLeaderboardSearch(page, limit, search) {
  const [total, games] = await prisma.$transaction([
    prisma.game.count({
      where: {
        name: {
          contains: search,
        },
        playcount: {
          gt: 1,
        },
      },
    }),
    prisma.game.findMany({
      where: {
        name: {
          contains: search,
        },
        playcount: {
          gt: 1,
        },
      },
      take: limit,
      skip: getOffset(page, limit),
      orderBy: {
        playcount: 'desc',
      },
    }),
  ]);

  return [total, await addPlayDates(games)];
}
