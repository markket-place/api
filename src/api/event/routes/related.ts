export default {
  routes: [
    {
      method: 'GET',
      path: '/events/:documentId/related',
      handler: 'event.related',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
