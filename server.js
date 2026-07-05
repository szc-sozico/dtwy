/**
 * 戴梦得珠宝 · 蓬莱振华专柜 — 动态网站服务器
 * 所有页面实时从 SQLite 数据库渲染 EJS 模板
 * 管理端修改数据后即刻生效，无需重建
 */
const express = require('express');
const session = require('express-session');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// ============ 依赖 ============
const store = require('./database/store');

// ============ 中间件 ============
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session (admin 登录用)
app.use(session({
  secret: process.env.SESSION_SECRET || 'daimengde-dynamic-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 12 * 60 * 60 * 1000, httpOnly: true }
}));

// 请求日志
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${new Date().toLocaleTimeString()} ${req.method} ${req.url} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

// ============ EJS 模板引擎 ============
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ============ 静态文件 (CSS/JS/图片/上传) ============
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1h',
  etag: true,
}));

// ============ 全局注入 site 数据 ============
app.use((req, res, next) => {
  const raw = store.getSiteSettings();
  res.locals.site = {
    name: raw.site_name || '戴梦得珠宝',
    subtitle: raw.site_subtitle || '',
    site_about: raw.site_about || '',
    site_contact: raw.site_contact || '',
    site_footer: raw.site_footer || '',
    site_name: raw.site_name || '戴梦得珠宝',
    site_subtitle: raw.site_subtitle || '',
  };
  next();
});

// ============ 前端页面路由 (动态渲染) ============

// 首页
app.get('/', (req, res) => {
  res.render('index', {
    currentPage: 'home',
    posters: store.getActivePosters(),
    featured: store.getFeaturedProducts(),
    categories: store.getCategories(),
  });
});

// 产品列表页 (支持 ?category= 筛选)
app.get('/products', (req, res) => {
  const categories = store.getCategories();
  const activeCategory = req.query.category || '';

  const products = activeCategory
    ? store.getProductsByCategory(activeCategory)
    : store.getProducts();

  res.render('products', {
    currentPage: 'products',
    products,
    categories,
    activeCategory,
  });
});

// 产品详情页
app.get('/product/:id', (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(404).render('404', { currentPage: '' });

  const product = store.getProduct(id);
  if (!product) return res.status(404).render('404', { currentPage: '' });

  const related = store.getProductsByCategory(product.category)
    .filter(r => r.id !== product.id)
    .slice(0, 4);

  res.render('product-detail', {
    currentPage: '',
    product,
    related,
  });
});

// 关于页面
app.get('/about', (req, res) => {
  res.render('about', { currentPage: 'about' });
});

// ============ Admin 路由 ============
app.use('/admin', require('./routes/admin'));

// ============ 404 处理 ============
app.use((req, res) => {
  res.status(404).render('404', { currentPage: '' });
});

// ============ 错误处理 ============
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).render('error', { currentPage: '', message: err.message || '服务器内部错误' });
});

// ============ 启动 ============
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║   💎 戴梦得珠宝 — 动态网站             ║');
  console.log('║   蓬莱振华专柜                          ║');
  console.log('╠══════════════════════════════════════════╣');
  console.log(`║   首页:     http://localhost:${PORT}         ║`);
  console.log(`║   管理端:   http://localhost:${PORT}/admin/login ║`);
  console.log('║   账号: admin / admin123                ║');
  console.log('║   所有页面实时从数据库动态渲染          ║');
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
});
