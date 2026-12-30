const { defineConfig } = require('prisma/config');

// DATABASE_URL comes from the environment, see the dotenv scripts in package.json
module.exports = defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL },
});
