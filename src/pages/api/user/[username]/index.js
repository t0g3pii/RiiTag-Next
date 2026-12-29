import HTTP_CODE from '@/lib/constants/httpStatusCodes';
import { nc } from '@/lib/routing';
import prisma from '@/lib/db';
import ENV from '@/lib/constants/environmentVariables';
import { getGameRegion } from '@/lib/riitag/cover';

async function getUserByUsername(request, response) {
  const { username } = request.query;
  if (typeof username !== 'string' || username.length === 0) {
    return response
      .status(HTTP_CODE.BAD_REQUEST)
      .send({ error: 'Invalid username' });
  }
  const user = await prisma.user.findUnique({
    where: {
      username,
    },
  });

  if (user === null) {
    return response
      .status(HTTP_CODE.NOT_FOUND)
      .send({ error: 'User not found' });
  }

  const playlog = await prisma.playlog.findMany({
    where: {
      user: {
        id: user.id,
      },
    },
    select: {
      played_on: true,
      game: {
        select: {
          game_id: true,
          console: true,
          name: true,
        },
      },
    },
    orderBy: {
      played_on: 'desc',
    },
    distinct: ['game_pk'],
    take: 10,
  });

  let lastPlayed = null;
  if (playlog !== null && playlog.length > 0) {
    const lastGame = playlog[0];
    let region = null;
    try {
      region = await getGameRegion(
        lastGame.game.console,
        lastGame.game.game_id
      );
    } catch {
      region = null;
    }
    lastPlayed = {
      game_id: lastGame.game.game_id,
      name: lastGame.game.name,
      console: lastGame.game.console,
      region,
      cover_url: `${ENV.BASE_URL}/api/cover/${lastGame.game.console}/${lastGame.game.game_id}`,
      time: Math.round(new Date(playlog[0].played_on).getTime() / 1000),
    };
  }

  const json = {
    user: {
      name: user.name_on_riitag,
      id: user.username,
    },
    tag_url: {
      normal: `${ENV.BASE_URL}/${user.username}/tag.png`,
      max: `${ENV.BASE_URL}/${user.username}/tag.max.png`,
    },
    game_data: {
      last_played: lastPlayed,
      games:
        playlog !== null && playlog.length > 0
          ? playlog.map(({ game }) => `${game.console}-${game.game_id}`)
          : [],
    },
  };

  return response.status(HTTP_CODE.OK).json(json);
}

const handler = nc().get(getUserByUsername);

export default handler;
