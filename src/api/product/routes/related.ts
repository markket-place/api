export default {
  routes: [
    {
      method: 'GET',
      path: '/products/:documentId/related',
      handler: 'product.related',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
