const { getState, saveState, productById } = require('../../utils/demo-data');

Page({
  data: { product: null, isFavorite: false },
  onLoad(options) {
    const product = productById(Number(options.id || 1));
    wx.setNavigationBarTitle({ title: '商品详情' });
    this.setData({ product });
  },
  onShow() { this.refresh(); },
  refresh() {
    const productId = this.data.product && this.data.product.id;
    const state = getState();
    this.setData({ product: productId ? productById(productId) : this.data.product, isFavorite: Boolean(productId && state.favorites.includes(productId)) });
  },
  toggleFavorite() {
    if (!this.data.product) return;
    const state = getState(); const id = this.data.product.id;
    state.favorites = state.favorites || [];
    const index = state.favorites.indexOf(id);
    if (index >= 0) state.favorites.splice(index, 1); else state.favorites.push(id);
    saveState(state); this.refresh(); wx.showToast({ title: index >= 0 ? '已取消收藏' : '已收藏', icon: 'none' });
  },
  goStore() { wx.switchTab({ url: '/pages/store/store' }); }
});
