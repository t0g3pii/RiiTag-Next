/**
 * Limits how often something happens on the whole server. Visitors can't be
 * told apart reliably behind a proxy, so this protects the services we ask and
 * the disk, no matter who sends the requests.
 */
export function createBudget(limit, interval) {
  let used = 0;
  let resetsAt = 0;

  return () => {
    if (Date.now() >= resetsAt) {
      used = 0;
      resetsAt = Date.now() + interval;
    }
    used += 1;
    return used <= limit;
  };
}
