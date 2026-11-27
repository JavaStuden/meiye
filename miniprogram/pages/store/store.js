const { getState } = require('../../utils/demo-data');

Page({
  data: { products: [], query: '' },
  onShow() { this.refresh(); },
  refresh() { this.setData({ products: getState().products }); },
  onSearchInput(event) { this.setData({ query: event.detail.value }); },
  search() {
    const query = this.data.query.trim();
    const products = getState().products;
    this.setData({ products: query ? products.filter(item => `${item.name}${item.category}`.includes(query)) : products });
  },
  openProduct(event) { wx.navigateTo({ url: `/pages/feature/feature?view=detail&id=${event.currentTarget.dataset.id}` }); }
});
