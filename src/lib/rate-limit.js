import LRU from 'lru-cache';

const rateLimit = (options) => {
  const tokenCache = new LRU({
    max: Number.parseInt(options.uniqueTokenPerInterval || 500, 10),
    ttl: Number.parseInt(options.interval || 60_000, 10),
  });

  return {
    check: (response, limit, token) =>
      new Promise((resolve, reject) => {
        const tokenCount = tokenCache.get(token) || [0];
        if (tokenCount[0] === 0) {
          tokenCache.set(token, tokenCount);
        }
        tokenCount[0] += 1;

        const currentUsage = tokenCount[0];
        const parsedLimit = Number.parseInt(limit, 10);
        const isRateLimited = currentUsage > parsedLimit;
        response.setHeader('X-RateLimit-Limit', parsedLimit);
        response.setHeader(
          'X-RateLimit-Remaining',
          isRateLimited ? 0 : parsedLimit - currentUsage
        );

        // eslint-disable-next-line no-promise-executor-return
        return isRateLimited ? reject() : resolve();
      }),
  };
};

export default rateLimit;
