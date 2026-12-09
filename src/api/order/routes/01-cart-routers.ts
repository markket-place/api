export default {
  routes: [
    {
      method: 'POST',
      path: '/orders',
      handler: 'order.createGuestOrder',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/orders/:uuid',
      handler: 'order.findByUuid',
      config: {
        auth: false,
      },
    },
    {
      method: 'PUT',
      path: '/orders/:uuid',
      handler: 'order.updateByUuid',
      config: {
        auth: false,
      },
    },
  ],
};