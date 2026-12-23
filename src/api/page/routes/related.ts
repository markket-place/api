export default {
  routes: [
    {
      method: 'GET',
      path: '/pages/:documentId/related',
      handler: 'page.related',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
