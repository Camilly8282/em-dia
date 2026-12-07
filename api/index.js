// Função da Vercel: entrega todas as rotas /api/* para a API NestJS já compilada em apps/api/dist.
// (O build da Vercel roda `npm run build` antes, gerando esse dist.)
module.exports = require('../apps/api/dist/serverless.js').default;
