const { getState } = require('../../utils/demo-data');

Page({
  data: { products: [] },
  onShow() { this.refresh(); },
  refresh() { this.setData({ products: getState().products.slice(0, 6) }); },
  openStore() { wx.switchTab({ url: '/pages/store/store' }); },
  openProduct(event) { wx.navigateTo({ url: `/pages/feature/feature?view=detail&id=${event.currentTarget.dataset.id}` }); }
});
