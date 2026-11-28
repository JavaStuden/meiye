const CATALOG_IMAGE_BASE = 'https://voice.yourunshi.online/meiye/assets/catalog-v4';

const initialState = {
  catalogVersion: 4,
  rooms: [],
  products: [
    { id: 1, name: '竹纤维厨房抹布 10片装', category: '厨房用品', price: 19.9, original: 29.9, sold: 0, stock: 999, tag: '日用百货', description: '厨房清洁用品展示。', cover: `${CATALOG_IMAGE_BASE}/product-kitchen-cloth.jpg` },
    { id: 2, name: '透明抽屉收纳盒 2只装', category: '家居收纳', price: 24.9, original: 39.9, sold: 0, stock: 999, tag: '家居用品', description: '桌面与抽屉收纳用品展示。', cover: `${CATALOG_IMAGE_BASE}/product-storage-box.jpg` },
    { id: 3, name: '无痕衣架 10支装', category: '家居收纳', price: 16.9, original: 25.9, sold: 0, stock: 999, tag: '生活用品', description: '衣物整理用品展示。', cover: `${CATALOG_IMAGE_BASE}/product-hangers.jpg` },
    { id: 4, name: '便携折叠晴雨伞', category: '出行用品', price: 29.9, original: 49.9, sold: 0, stock: 999, tag: '出行用品', description: '日常出行用品展示。', cover: `${CATALOG_IMAGE_BASE}/product-umbrella.jpg` },
    { id: 5, name: '多用途桌面置物架', category: '家居收纳', price: 35.9, original: 49.9, sold: 0, stock: 999, tag: '家居用品', description: '桌面整理用品展示。', cover: `${CATALOG_IMAGE_BASE}/product-organizer.jpg` },
    { id: 6, name: '可重复使用保鲜袋 6只装', category: '厨房用品', price: 22.9, original: 32.9, sold: 0, stock: 999, tag: '厨房用品', description: '厨房收纳用品展示。', cover: `${CATALOG_IMAGE_BASE}/product-storage-bag.jpg` }
  ],
  categories: ['全部', '厨房用品', '家居收纳', '出行用品'],
  cart: [],
  orders: [],
  comments: {},
  favorites: [],
  coupons: [],
  points: 0,
  wallet: 0,
  commission: 0,
  signed: false,
  addresses: [],
  reminders: {},
  lastPrize: ''
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getState() {
  const stored = wx.getStorageSync('meiyeMiniDemoState');
  if (stored && stored.catalogVersion === 4 && Array.isArray(stored.products)) {
    stored.products = clone(initialState.products);
    stored.favorites = Array.isArray(stored.favorites) ? stored.favorites : [];
    wx.setStorageSync('meiyeMiniDemoState', stored);
    return stored;
  }
  const state = clone(initialState);
  if (stored && [2, 3].includes(stored.catalogVersion) && Array.isArray(stored.favorites)) {
    state.favorites = stored.favorites.filter(id => state.products.some(product => product.id === id));
  }
  wx.setStorageSync('meiyeMiniDemoState', state);
  return state;
}

function saveState(state) {
  wx.setStorageSync('meiyeMiniDemoState', state);
}

function roomById(id) {
  return getState().rooms.find(room => room.id === Number(id)) || getState().rooms[0];
}

function productById(id) {
  const state = getState();
  return state.products.find(product => product.id === Number(id)) || state.products[0];
}

module.exports = { initialState, getState, saveState, roomById, productById };
