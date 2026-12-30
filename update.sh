# Stop at the first error, so that a broken build is never started
set -e

npm ci --production
npm run prod:migrate
npm run prod:build
pm2 restart next && pm2 logs next
