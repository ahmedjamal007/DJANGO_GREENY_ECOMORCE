/* =========================================================
   DEMO DATA STORE
   Field names mirror the Django models (products.Product,
   Brand, Category, ProductImage, settings.CompanyInfo,
   auth.User / Group) plus a proposed orders.Order/OrderItem.
   Everything is kept in localStorage so CRUD works in the
   static prototype. Replace with real API/template data later.
   ========================================================= */
(function () {
  'use strict';

  const KEY = 'greeny-admin-db-v1';
  const IMG = '../images/';

  /* ---------- deterministic random ---------- */
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const slugify = s => String(s).toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');

  /* ---------- permissions catalogue (Django-style codenames) ---------- */
  const PERMISSION_MODELS = [
    { app: 'products', model: 'product', label: 'Product', note: 'Catalog items' },
    { app: 'products', model: 'productimage', label: 'Product image', note: 'Gallery images' },
    { app: 'products', model: 'brand', label: 'Brand', note: '' },
    { app: 'products', model: 'category', label: 'Category', note: '' },
    { app: 'products', model: 'productreview', label: 'Product review', note: '' },
    { app: 'orders', model: 'order', label: 'Order', note: 'Order management' },
    { app: 'orders', model: 'orderitem', label: 'Order item', note: '' },
    { app: 'auth', model: 'user', label: 'User', note: 'Accounts' },
    { app: 'auth', model: 'group', label: 'Group (role)', note: 'Roles & permissions' },
    { app: 'settings', model: 'companyinfo', label: 'Company info', note: 'Store settings' },
  ];
  const ACTIONS = ['view', 'add', 'change', 'delete'];
  const perm = (m, a) => `${m.app}.${a}_${m.model}`;
  const ALL_PERMS = PERMISSION_MODELS.flatMap(m => ACTIONS.map(a => perm(m, a)));

  /* ---------- seed ---------- */
  function seed() {
    const r = rng(20261218);
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const between = (a, b) => a + r() * (b - a);
    const int = (a, b) => Math.floor(between(a, b + 1));
    const money = v => Math.round(v * 100) / 100;
    const now = new Date();
    const daysAgo = (d, h = 12) => { const x = new Date(now); x.setDate(x.getDate() - d); x.setHours(h, int(0, 59), int(0, 59), 0); return x; };

    const categoryDefs = [
      ['Vegetables', 'vegetables', [1.2, 6], ['Organic Carrots', 'Broccoli Crown', 'Baby Spinach', 'Red Bell Pepper', 'Sweet Potatoes', 'Cherry Tomatoes', 'Green Zucchini']],
      ['Fruits', 'fruits', [1.5, 9], ['Fuji Apples', 'Ripe Bananas', 'Hass Avocado', 'Blueberries Punnet', 'Navel Oranges', 'Red Grapes', 'Mango Alphonso']],
      ['Dairy', 'dairy', [1.8, 12], ['Whole Milk 1L', 'Greek Yogurt', 'Aged Cheddar', 'Salted Butter', 'Fresh Mozzarella', 'Cottage Cheese']],
      ['Drinks', 'drinks', [1, 8], ['Orange Juice 1L', 'Sparkling Water', 'Cold Brew Coffee', 'Green Tea Bottle', 'Coconut Water', 'Lemonade']],
      ['Meat', 'meat', [6, 28], ['Chicken Breast', 'Ground Beef', 'Lamb Chops', 'Beef Ribeye', 'Turkey Slices', 'Pork Sausages']],
      ['Fish', 'fish', [7, 26], ['Atlantic Salmon', 'Tuna Steak', 'Cod Fillet', 'Sea Bass', 'Smoked Mackerel']],
      ['Seafoods', 'seafoods', [9, 38], ['Tiger Prawns', 'Fresh Mussels', 'Squid Rings', 'King Crab Legs', 'Scallops']],
      ['Groceries', 'groceries', [1.5, 14], ['Basmati Rice 2kg', 'Extra Virgin Olive Oil', 'Whole Wheat Pasta', 'Raw Honey', 'Rolled Oats', 'Almond Butter', 'Red Lentils']],
      ['Fast Foods', 'fastfoods', [3, 15], ['Veggie Burger Patties', 'Frozen Pizza', 'Chicken Nuggets', 'French Fries 1kg', 'Beef Burritos']],
    ];
    const categories = categoryDefs.map(([name, img], i) => ({ id: i + 1, name, slug: slugify(name), img: `${IMG}category/${img}.jpg` }));

    const brandNames = ['Green Valley', 'Fresh Farm', "Nature's Basket", 'Organic Roots', 'Sunny Fields', 'Pure Harvest', 'Daily Dairy', 'Ocean Catch'];
    const brands = brandNames.map((name, i) => ({ id: i + 1, name, slug: slugify(name), img: `${IMG}brand/0${(i % 6) + 1}.jpg` }));

    const flags = ['new', 'new', 'sale', 'featured', 'new', 'sale'];
    const products = [];
    let pid = 1;
    categoryDefs.forEach(([, , [lo, hi], names], ci) => {
      names.forEach(name => {
        const price = money(between(lo, hi));
        const costRatio = between(0.52, 0.8);
        const roll = r();
        const quantity = roll < 0.07 ? 0 : roll < 0.18 ? int(1, 9) : int(14, 160);
        const imgNo = String(((pid - 1) % 20) + 1).padStart(2, '0');
        const extra = int(0, 2);
        const images = [`${IMG}product/${imgNo}.jpg`];
        for (let k = 0; k < extra; k++) images.push(`${IMG}product/${String(int(1, 20)).padStart(2, '0')}.jpg`);
        products.push({
          id: pid++, name, slug: slugify(name),
          subtitle: `Fresh ${categories[ci].name.toLowerCase()} picked for you`,
          description: `${name} sourced from trusted local farms. Carefully packed to keep it fresh from our store to your kitchen.`,
          price, cost_price: money(price * costRatio), quantity,
          brand_id: (ci === 2 ? 7 : ci === 5 || ci === 6 ? 8 : int(1, 6)),
          category_id: ci + 1,
          flag: quantity === 0 ? 'sold_out' : pick(flags),
          tags: [categories[ci].slug, pick(['organic', 'fresh', 'local', 'bestseller', 'healthy'])],
          image: images[0], images,
          video_url: '', weight: money(between(0.2, 2.5)), properties: 'Keep refrigerated. Best before 7 days from delivery.',
          created_at: daysAgo(int(30, 400)).toISOString(),
        });
      });
    });

    /* roles */
    const viewAll = PERMISSION_MODELS.map(m => perm(m, 'view'));
    const fullOn = models => PERMISSION_MODELS.filter(m => models.includes(m.model)).flatMap(m => ACTIONS.map(a => perm(m, a)));
    const groups = [
      { id: 1, name: 'Store Manager', description: 'Full access to catalog, orders and settings', permissions: ALL_PERMS.filter(p => !p.startsWith('auth.delete')) },
      { id: 2, name: 'Sales', description: 'Handles orders and customers', permissions: [...new Set([...viewAll, ...fullOn(['order', 'orderitem']), 'auth.change_user'])] },
      { id: 3, name: 'Inventory', description: 'Manages products, stock and images', permissions: [...new Set([...fullOn(['product', 'productimage', 'brand', 'category']), 'orders.view_order', 'orders.view_orderitem'])] },
      { id: 4, name: 'Support', description: 'Reads orders, moderates reviews', permissions: ['orders.view_order', 'orders.change_order', 'orders.view_orderitem', 'auth.view_user', ...fullOn(['productreview'])] },
    ];

    /* users */
    const first = ['Ahmed', 'Sara', 'Omar', 'Lina', 'Youssef', 'Mona', 'Karim', 'Nour', 'Hassan', 'Laila', 'Adam', 'Maya', 'Ziad', 'Hana', 'Tarek', 'Dina', 'Ali', 'Farah', 'Samir', 'Rana', 'James', 'Emma', 'Lucas', 'Olivia', 'Noah', 'Ava', 'Ethan', 'Mia', 'Liam', 'Zoe'];
    const last = ['Hassan', 'Ibrahim', 'Mahmoud', 'Saleh', 'Nasser', 'Khalil', 'Farouk', 'Mansour', 'Haddad', 'Aziz', 'Smith', 'Brown', 'Taylor', 'Wilson', 'Clark', 'Walker', 'Young', 'King'];
    const cities = ['Cairo', 'Alexandria', 'Giza', 'Mansoura', 'Tanta', 'Aswan', 'Luxor', 'Port Said'];
    const streets = ['Nile St', 'Tahrir Sq', 'El Haram St', 'Corniche Rd', 'Salah Salem', '26th July St', 'Abbas El Akkad', 'Mostafa El Nahas'];
    const users = [];
    const mkUser = (o) => {
      const id = users.length + 1;
      const u = Object.assign({
        id, username: '', first_name: '', last_name: '', email: '', phone: '',
        is_active: true, is_staff: false, is_superuser: false, groups: [], permissions: [],
        date_joined: daysAgo(int(5, 420)).toISOString(), last_login: daysAgo(int(0, 40)).toISOString(),
      }, o);
      if (!u.username) u.username = (u.first_name + '.' + u.last_name + (id > 30 ? id : '')).toLowerCase();
      if (!u.email) u.email = `${u.username}@example.com`;
      users.push(u);
      return u;
    };
    mkUser({ username: 'admin', first_name: 'Store', last_name: 'Admin', email: 'admin@greeny.test', is_staff: true, is_superuser: true, date_joined: daysAgo(420).toISOString(), last_login: now.toISOString() });
    mkUser({ first_name: 'Mariam', last_name: 'Fathy', is_staff: true, groups: [1] });
    mkUser({ first_name: 'Khaled', last_name: 'Adel', is_staff: true, groups: [2] });
    mkUser({ first_name: 'Rania', last_name: 'Samy', is_staff: true, groups: [3] });
    mkUser({ first_name: 'Mostafa', last_name: 'Zaki', is_staff: true, groups: [4], is_active: false });
    for (let i = 0; i < 96; i++) {
      mkUser({ first_name: pick(first), last_name: pick(last), phone: `+20 10${int(10000000, 99999999)}`, is_active: r() > 0.05 });
    }
    const customers = users.filter(u => !u.is_staff);

    /* orders: one year, growing trend, weekend bumps */
    const orders = [];
    let oid = 1;
    const popular = products.map(() => 0.4 + r() * 1.6);
    const weightedProduct = () => {
      const total = popular.reduce((a, b) => a + b, 0);
      let x = r() * total;
      for (let i = 0; i < products.length; i++) { x -= popular[i]; if (x <= 0) return products[i]; }
      return products[products.length - 1];
    };
    for (let d = 364; d >= 0; d--) {
      const date = daysAgo(d);
      const dow = date.getDay();
      const season = 1 + 0.25 * Math.sin((date.getMonth() / 12) * Math.PI * 2);
      const expected = (1.6 + (364 - d) / 364 * 2.4) * season * (dow === 5 || dow === 6 ? 1.45 : 1);
      const n = Math.max(0, Math.round(expected + (r() - 0.5) * 2.4));
      for (let k = 0; k < n; k++) {
        let created = daysAgo(d, int(8, 22));
        // today's orders must already have happened
        if (created > now) created = new Date(now.getTime() - int(5, 600) * 60000);
        const cust = pick(customers);
        const items = [];
        const lines = int(1, 4);
        for (let l = 0; l < lines; l++) {
          const p = weightedProduct();
          if (items.some(it => it.product_id === p.id)) continue;
          items.push({ product_id: p.id, product_name: p.name, unit_price: p.price, unit_cost: p.cost_price, quantity: int(1, 3) });
        }
        let status;
        const roll = r();
        if (d <= 1) status = roll < 0.6 ? 'pending' : roll < 0.95 ? 'processing' : 'cancelled';
        else if (d <= 5) status = roll < 0.15 ? 'pending' : roll < 0.45 ? 'processing' : roll < 0.92 ? 'shipped' : 'cancelled';
        else status = roll < 0.07 ? 'cancelled' : roll < 0.1 ? 'shipped' : 'delivered';
        const payment_method = pick(['cash', 'card', 'card', 'wallet']);
        const flow = ['pending', 'processing', 'shipped', 'delivered'];
        const history = [];
        const stop = status === 'cancelled' ? int(0, 1) : flow.indexOf(status);
        for (let s = 0; s <= stop; s++) {
          const t = new Date(created); t.setHours(t.getHours() + s * int(6, 30));
          history.push({ status: flow[s], at: t.toISOString(), by: s === 0 ? 'Customer' : 'Store Admin' });
        }
        if (status === 'cancelled') {
          const t = new Date(created); t.setHours(t.getHours() + int(2, 30));
          history.push({ status: 'cancelled', at: t.toISOString(), by: pick(['Customer', 'Store Admin']) });
        }
        const order = {
          id: oid, code: `ORD-${String(10000 + oid)}`,
          customer_id: cust.id, full_name: `${cust.first_name} ${cust.last_name}`, email: cust.email,
          phone: cust.phone || `+20 11${int(10000000, 99999999)}`,
          address: `${int(1, 120)} ${pick(streets)}`, city: pick(cities),
          status, payment_method,
          is_paid: payment_method !== 'cash' ? status !== 'cancelled' || r() < 0.3 : status === 'delivered',
          notes: r() < 0.12 ? pick(['Please call before delivery', 'Leave at the door', 'Deliver after 5 PM']) : '',
          created_at: created.toISOString(), items, history,
        };
        orders.push(order);
        oid++;
      }
    }

    // A customer must have joined before their first order.
    orders.forEach(o => {
      const u = users.find(x => x.id === o.customer_id);
      if (new Date(u.date_joined) > new Date(o.created_at)) {
        const j = new Date(o.created_at); j.setDate(j.getDate() - int(1, 60));
        u.date_joined = j.toISOString();
      }
    });

    const company = {
      name: 'Greeny',
      subtitle: 'Fresh organic groceries, delivered.',
      support_email: 'support@greeny.test',
      carrer_email: 'careers@greeny.test',
      logo: `${IMG}logo.png`,
      primary_phone: '+20 100 123 4567',
      secondary_phone: '+20 122 765 4321',
      address: '1234 Corniche Rd, Downtown, Cairo, Egypt',
      social_links: [
        { type: 'facebook', link: 'https://facebook.com/greeny', label: 'Greeny' },
        { type: 'instagram', link: 'https://instagram.com/greeny', label: '@greeny' },
        { type: 'twitter', link: 'https://twitter.com/greeny', label: '@greeny' },
      ],
    };

    return { version: 1, seededAt: now.toISOString(), categories, brands, products, users, groups, orders, company, settings: { low_stock_threshold: 10 } };
  }

  /* ---------- persistence ---------- */
  let db;
  function load() {
    try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) {
      window.UI && UI.toast('Browser storage is full. Try smaller images.', 'bad');
      return false;
    }
  }
  db = load() || seed();
  if (!load()) save();

  const nextId = list => list.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  const byId = (list, id) => list.find(x => x.id === Number(id));
  const clone = o => JSON.parse(JSON.stringify(o));
  const uniqueSlug = (list, slug, id) => {
    let s = slug || 'item', n = 1;
    while (list.some(x => x.slug === s && x.id !== id)) s = `${slug}-${n++}`;
    return s;
  };

  /* ---------- stock helpers ---------- */
  function adjustStock(order, dir) {
    order.items.forEach(it => {
      const p = byId(db.products, it.product_id);
      if (!p) return;
      p.quantity = Math.max(0, p.quantity + dir * it.quantity);
      if (p.quantity === 0) p.flag = 'sold_out';
      else if (p.flag === 'sold_out') p.flag = 'new';
    });
  }

  const Store = {
    PERMISSION_MODELS, ACTIONS, ALL_PERMS, perm, slugify,
    get db() { return db; },
    lowStock() { return db.settings.low_stock_threshold; },

    reset() { localStorage.removeItem(KEY); db = seed(); save(); },

    /* catalog */
    categories: () => db.categories,
    brands: () => db.brands,
    category: id => byId(db.categories, id),
    brand: id => byId(db.brands, id),
    products: () => db.products,
    product: id => byId(db.products, id),
    saveProduct(data) {
      const isNew = !data.id;
      const p = isNew ? { id: nextId(db.products), created_at: new Date().toISOString() } : byId(db.products, data.id);
      Object.assign(p, data, { id: p.id });
      p.slug = uniqueSlug(db.products, slugify(p.slug || p.name), p.id);
      // Mirrors Product.save(): empty cost defaults to 20% of price.
      if (p.cost_price === null || p.cost_price === '' || isNaN(p.cost_price)) p.cost_price = Math.round(p.price * 20) / 100;
      if (isNew) db.products.unshift(p);
      return save() ? p : null;
    },
    deleteProduct(id) { db.products = db.products.filter(p => p.id !== Number(id)); save(); },

    /* orders */
    orders: () => db.orders,
    order: id => byId(db.orders, id),
    orderTotals(o) {
      let total = 0, cost = 0, qty = 0;
      o.items.forEach(it => { total += it.unit_price * it.quantity; cost += it.unit_cost * it.quantity; qty += it.quantity; });
      return { total, cost, profit: total - cost, qty, margin: total ? (total - cost) / total : 0 };
    },
    createOrder(data) {
      const id = nextId(db.orders);
      const cust = byId(db.users, data.customer_id);
      const order = Object.assign({
        id, code: `ORD-${String(10000 + id)}`,
        full_name: cust ? `${cust.first_name} ${cust.last_name}` : 'Guest', email: cust ? cust.email : '',
        phone: '', address: '', city: '', notes: '', is_paid: false, payment_method: 'cash', status: 'pending',
        created_at: new Date().toISOString(), history: [],
      }, data);
      order.items = data.items.map(it => {
        const p = byId(db.products, it.product_id);
        return { product_id: p.id, product_name: p.name, unit_price: p.price, unit_cost: p.cost_price, quantity: Number(it.quantity) };
      });
      order.history = [{ status: order.status, at: order.created_at, by: 'Store Admin' }];
      if (order.status !== 'cancelled') adjustStock(order, -1);
      db.orders.unshift(order);
      save();
      return order;
    },
    updateOrder(id, patch) { const o = byId(db.orders, id); Object.assign(o, patch); save(); return o; },
    /** Cancelling returns stock; un-cancelling takes it out again. */
    changeOrderStatus(id, status) {
      const o = byId(db.orders, id);
      if (!o || o.status === status) return o;
      if (status === 'cancelled') adjustStock(o, +1);
      else if (o.status === 'cancelled') adjustStock(o, -1);
      o.status = status;
      o.history = o.history || [];
      o.history.push({ status, at: new Date().toISOString(), by: 'Store Admin' });
      save();
      return o;
    },
    /** Pending/processing orders give their stock back; shipped goods have left the store. */
    deleteOrder(id) {
      const o = byId(db.orders, id);
      if (o && (o.status === 'pending' || o.status === 'processing')) adjustStock(o, +1);
      db.orders = db.orders.filter(x => x.id !== Number(id));
      save();
    },

    /* users & roles */
    users: () => db.users,
    user: id => byId(db.users, id),
    saveUser(data) {
      const isNew = !data.id;
      if (db.users.some(u => u.username.toLowerCase() === data.username.toLowerCase() && u.id !== Number(data.id))) {
        return { error: 'username', message: 'A user with that username already exists.' };
      }
      const u = isNew ? { id: nextId(db.users), date_joined: new Date().toISOString(), last_login: null } : byId(db.users, data.id);
      const { password, ...rest } = data;
      Object.assign(u, rest, { id: u.id });
      if (isNew) db.users.unshift(u);
      save();
      return u;
    },
    deleteUser(id) { db.users = db.users.filter(u => u.id !== Number(id)); save(); },
    groups: () => db.groups,
    group: id => byId(db.groups, id),
    saveGroup(data) {
      const g = data.id ? byId(db.groups, data.id) : { id: nextId(db.groups), permissions: [] };
      Object.assign(g, data, { id: g.id });
      if (!data.id) db.groups.push(g);
      save();
      return g;
    },
    deleteGroup(id) {
      id = Number(id);
      db.groups = db.groups.filter(g => g.id !== id);
      db.users.forEach(u => { u.groups = u.groups.filter(g => g !== id); });
      save();
    },
    /** Effective permissions = own + every group's (superusers have all). */
    userPerms(u) {
      if (u.is_superuser) return new Set(ALL_PERMS);
      const s = new Set(u.permissions);
      u.groups.forEach(gid => { const g = byId(db.groups, gid); if (g) g.permissions.forEach(p => s.add(p)); });
      return s;
    },

    /* company */
    company: () => db.company,
    saveCompany(data) { db.company = Object.assign({}, db.company, data); return save(); },

    clone,
  };

  window.Store = Store;
})();
