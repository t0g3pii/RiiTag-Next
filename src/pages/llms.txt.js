import { SITE_DESCRIPTION, absoluteUrl, sendText } from '@/lib/seo';

// A summary of the site for AI assistants, see https://llmstxt.org
export function getServerSideProps({ res }) {
  return sendText(
    res,
    'text/plain',
    `# RiiTag

> ${SITE_DESCRIPTION}

Sign in with Discord, design a tag, then let a USB loader, emulator or Discord bot report what you play. The tag is an image you can embed anywhere. Game covers come from GameTDB. RiiTag was created by RiiConnect24; this instance is maintained by t0g3pii.

## Pages

- [Home](${absoluteUrl('/')}): what RiiTag is and which platforms it supports
- [About](${absoluteUrl('/about')})
- [Game leaderboard](${absoluteUrl('/game-leaderboard')}): the most played games
- [Credits](${absoluteUrl('/credits')})

## Source code

- [RiiTag-Next](https://github.com/t0g3pii/RiiTag-Next): this website
`
  );
}

export default function Llms() {
  return null;
}
