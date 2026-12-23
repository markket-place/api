export default {
  routes: [
    {
      method: 'GET',
      path: '/articles/:documentId/related',
      handler: 'article.related',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
