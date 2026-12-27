import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from './lib/supabase';
import { LayoutDashboard, Package, Tags, ShoppingCart, LogOut, Plus, Pencil, Trash2, X, RefreshCw, ShieldCheck, Search } from 'lucide-react';

type Category = { id: string; name: string; slug: string; is_active: boolean };
type Product = {
  id: string; category_id: string | null; name: string; slug: string; brand: string | null;
  description: string | null; price: number; compare_at_price: number | null; currency: string;
  size_ml: number | null; stock_quantity: number; image_url: string | null; is_featured: boolean; is_active: boolean;
  notes_top: string[]; notes_heart: string[]; notes_base: string[];
};
type Order = {
  id: string; order_number: number; customer_name: string; phone: string; city: string | null;
  address: string; notes: string | null; status: string; subtotal: number; delivery_fee: number;
  total: number; currency: string; created_at: string;
  order_items?: { product_name: string; quantity: number; unit_price: number; line_total: number }[];
};
const blankProduct = {
  name: '', category_id: '', brand: 'PARFESSENCE', description: '', price: '', compare_at_price: '',
  currency: 'SYP', size_ml: '', stock_quantity: '0', image_url: '', is_featured: false,
  notes_top: '', notes_heart: '', notes_base: '', is_active: true
};
const slugify = (value: string) => value.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const money = (value: number, currency = 'SYP') => {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(value || 0)); }
  catch { return `${Number(value || 0).toLocaleString()} ${currency}`; }
};
const statusLabels: Record<string, string> = { pending: 'Pending', confirmed: 'Confirmed', preparing: 'Preparing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

export default function AdminPanel() {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isRecoveryFlow, setIsRecoveryFlow] = useState(() => new URLSearchParams(window.location.search).has('reset-password') || window.location.hash.includes('type=recovery'));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tab, setTab] = useState<'overview' | 'products' | 'categories' | 'orders'>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [productModal, setProductModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState<any>(blankProduct);
  const [categoryName, setCategoryName] = useState('');
  const [saving, setSaving] = useState(false);

  const verifyAdmin = useCallback(async (userId: string) => {
    if (!supabase) return false;
    const { data, error: membershipError } = await supabase.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle();
    if (membershipError) throw membershipError;
    return Boolean(data);
  }, []);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecoveryFlow(true);
      setSession(nextSession);
      if (!nextSession) { setAuthorized(false); setProducts([]); setCategories([]); setOrders([]); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    async function check() {
      if (!session?.user?.id) { setAuthorized(false); return; }
      setChecking(true); setAuthError('');
      try {
        const ok = await verifyAdmin(session.user.id);
        if (active) setAuthorized(ok);
        if (!ok && active) setAuthError('This account is signed in but is not authorized as a store administrator.');
      } catch (e) {
        if (active) setAuthError(e instanceof Error ? e.message : 'Could not verify administrator access.');
      } finally { if (active) setChecking(false); }
    }
    check();
    return () => { active = false; };
  }, [session, verifyAdmin]);

  const loadData = useCallback(async () => {
    if (!supabase || !authorized) return;
    setLoadingData(true); setError('');
    const [p, c, o] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('orders').select('*,order_items(product_name,quantity,unit_price,line_total)').order('created_at', { ascending: false })
    ]);
    if (p.error || c.error || o.error) setError(p.error?.message || c.error?.message || o.error?.message || 'Unable to load dashboard data.');
    else { setProducts((p.data || []) as Product[]); setCategories((c.data || []) as Category[]); setOrders((o.data || []) as Order[]); }
    setLoadingData(false);
  }, [authorized]);

  useEffect(() => { loadData(); }, [loadData]);

  const filteredProducts = useMemo(() => products.filter(p => (p.name + ' ' + (p.brand || '')).toLowerCase().includes(search.toLowerCase())), [products, search]);
  const totalRevenue = orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + Number(o.total), 0);
  const pendingOrders = orders.filter(o => o.status === 'pending').length;

  const signIn = async (e: FormEvent) => {
    e.preventDefault(); if (!supabase) return;
    setAuthError(''); setSaving(true);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setSaving(false);
    if (signInError) setAuthError(signInError.message);
    else setSession(data.session);
  };

  const sendPasswordRecovery = async () => {
    if (!supabase || !email.trim()) { setAuthError('Enter your email address first.'); return; }
    setSaving(true); setAuthError('');
    const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/admin?reset-password=true`
    });
    setSaving(false);
    if (recoveryError) setAuthError(recoveryError.message);
    else setAuthError('Password reset email sent. Open the link in your email to set a new password.');
  };

  const saveNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) { setAuthError('Password must be at least 8 characters.'); return; }
    if (newPassword !== confirmPassword) { setAuthError('The passwords do not match.'); return; }
    setSaving(true); setAuthError('');
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);
    if (updateError) setAuthError(updateError.message);
    else {
      setIsRecoveryFlow(false); setNewPassword(''); setConfirmPassword('');
      window.history.replaceState({}, document.title, '/admin');
      setNotice('Password updated successfully. You can now use it to sign in.');
    }
  };

  const signOut = async () => { await supabase?.auth.signOut(); setSession(null); setAuthorized(false); setIsRecoveryFlow(false); };

  const openNewProduct = () => { setEditing(null); setProductForm({ ...blankProduct }); setProductModal(true); };
  const openEditProduct = (p: Product) => {
    setEditing(p);
    setProductForm({
      name: p.name, category_id: p.category_id || '', brand: p.brand || '', description: p.description || '',
      price: String(p.price), compare_at_price: p.compare_at_price == null ? '' : String(p.compare_at_price),
      currency: p.currency, size_ml: p.size_ml == null ? '' : String(p.size_ml), stock_quantity: String(p.stock_quantity),
      image_url: p.image_url || '', is_featured: p.is_featured, is_active: p.is_active,
      notes_top: (p.notes_top || []).join(', '), notes_heart: (p.notes_heart || []).join(', '), notes_base: (p.notes_base || []).join(', ')
    });
    setProductModal(true);
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault(); if (!supabase) return;
    setSaving(true); setError(''); setNotice('');
    const payload = {
      name: productForm.name.trim(), slug: slugify(productForm.name) + (editing ? '-' + editing.id.slice(0, 6) : ''),
      category_id: productForm.category_id || null, brand: productForm.brand.trim() || null,
      description: productForm.description.trim() || null, price: Number(productForm.price),
      compare_at_price: productForm.compare_at_price === '' ? null : Number(productForm.compare_at_price),
      currency: productForm.currency, size_ml: productForm.size_ml === '' ? null : Number(productForm.size_ml),
      stock_quantity: Number(productForm.stock_quantity), image_url: productForm.image_url.trim() || null,
      is_featured: productForm.is_featured, is_active: productForm.is_active,
      notes_top: productForm.notes_top.split(',').map((v: string) => v.trim()).filter(Boolean),
      notes_heart: productForm.notes_heart.split(',').map((v: string) => v.trim()).filter(Boolean),
      notes_base: productForm.notes_base.split(',').map((v: string) => v.trim()).filter(Boolean)
    };
    const result = editing
      ? await supabase.from('products').update(payload).eq('id', editing.id)
      : await supabase.from('products').insert(payload);
    setSaving(false);
    if (result.error) setError(result.error.message);
    else { setProductModal(false); setNotice(editing ? 'Product updated.' : 'Product created.'); await loadData(); }
  };

  const deleteProduct = async (p: Product) => {
    if (!supabase || !window.confirm(`Delete “${p.name}”? This cannot be undone.`)) return;
    const { error: deleteError } = await supabase.from('products').delete().eq('id', p.id);
    if (deleteError) setError(deleteError.message); else { setNotice('Product deleted.'); await loadData(); }
  };

  const addCategory = async (e: FormEvent) => {
    e.preventDefault(); if (!supabase || !categoryName.trim()) return;
    setSaving(true); setError('');
    const { error: insertError } = await supabase.from('categories').insert({ name: categoryName.trim(), slug: slugify(categoryName), is_active: true });
    setSaving(false);
    if (insertError) setError(insertError.message); else { setCategoryName(''); setNotice('Category added.'); await loadData(); }
  };

  const toggleCategory = async (c: Category) => {
    if (!supabase) return;
    const { error: updateError } = await supabase.from('categories').update({ is_active: !c.is_active }).eq('id', c.id);
    if (updateError) setError(updateError.message); else await loadData();
  };

  const updateOrder = async (order: Order, status: string) => {
    if (!supabase) return;
    const { error: updateError } = await supabase.from('orders').update({ status }).eq('id', order.id);
    if (updateError) setError(updateError.message); else { setNotice(`Order #${order.order_number} updated.`); await loadData(); }
  };

  if (authLoading || checking) return <div className="adminLoading">PARFESSENCE <span>Verifying secure access…</span></div>;
  if (!supabase) return <div className="adminLogin"><div className="adminLoginCard"><h1>PARFESSENCE</h1><p>Database connection is not configured.</p></div></div>;
  if (isRecoveryFlow) return <div className="adminLogin"><form className="adminLoginCard" onSubmit={saveNewPassword}><div className="adminMark">P.</div><p className="adminEyebrow">ACCOUNT SECURITY</p><h1>Set your password.</h1><p className="adminMuted">Choose a new password for your PARFESSENCE administrator account.</p>{authError && <div className="adminAlert">{authError}</div>}<label>New password<input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 8 characters" /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Repeat your new password" /></label><button className="adminPrimary" disabled={saving}>{saving ? 'SAVING…' : 'SAVE NEW PASSWORD'}</button></form></div>;
  if (!session) return <div className="adminLogin"><form className="adminLoginCard" onSubmit={signIn}><div className="adminMark">P.</div><p className="adminEyebrow">PRIVATE STORE ACCESS</p><h1>Welcome back.</h1><p className="adminMuted">Sign in to manage your fragrance store.</p>{authError && <div className="adminAlert">{authError}</div>}<label>Email address<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@example.com" /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" /></label><button className="adminPrimary" disabled={saving}>{saving ? 'SIGNING IN…' : 'SIGN IN TO DASHBOARD'}</button><button type="button" className="adminBack" onClick={sendPasswordRecovery} disabled={saving}>Forgot password? Send reset link</button><a href="/" className="adminBack">← Back to storefront</a></form></div>;
  if (!authorized) return <div className="adminLogin"><div className="adminLoginCard"><div className="adminMark">P.</div><h1>Access restricted</h1><p className="adminMuted">{authError || 'Your account does not have administrator access.'}</p><button className="adminPrimary" onClick={signOut}>SIGN OUT</button></div></div>;

  return <div className="adminShell">
    <aside className="adminSidebar">
      <a className="adminBrand" href="/"><b>PARFESSENCE</b><span>ADMINISTRATION</span></a>
      <div className="adminNavLabel">WORKSPACE</div>
      {([
        ['overview', LayoutDashboard, 'Overview'], ['products', Package, 'Products'], ['categories', Tags, 'Categories'], ['orders', ShoppingCart, 'Orders']
      ] as const).map(([key, Icon, label]) => <button key={key} className={tab === key ? 'adminNav active' : 'adminNav'} onClick={() => { setTab(key); setSearch(''); }}><Icon size={17}/>{label}{key === 'orders' && pendingOrders > 0 && <i>{pendingOrders}</i>}</button>)}
      <div className="adminSidebarBottom"><div className="adminSecure"><ShieldCheck size={16}/> Secure administrator</div><button className="adminNav" onClick={signOut}><LogOut size={17}/> Sign out</button><a href="/" className="adminStoreLink">← View storefront</a></div>
    </aside>
    <main className="adminMain">
      <header className="adminTop"><div><span>PARFESSENCE / ADMIN</span><h1>{({overview:'Overview',products:'Products',categories:'Categories',orders:'Orders'})[tab]}</h1></div><div className="adminTopRight"><button className="adminIconBtn" onClick={loadData} title="Refresh"><RefreshCw size={17}/></button><div className="adminUser"><span>{session.user.email?.[0]?.toUpperCase() || 'A'}</span><small>{session.user.email}</small></div></div></header>
      {(error || authError) && <div className="adminAlert adminWideAlert">{error || authError}<button onClick={() => {setError('');setAuthError('');}}><X size={15}/></button></div>}
      {notice && <div className="adminNotice">{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
      {loadingData && <div className="adminLoadingInline">Refreshing store data…</div>}
      {tab === 'overview' && <section className="adminContent"><div className="adminWelcome"><div><p className="adminEyebrow">YOUR STORE AT A GLANCE</p><h2>Good to see you.</h2><p>Here’s what’s happening with PARFESSENCE today.</p></div><div className="adminWelcomeIcon">P.</div></div><div className="adminStats"><div><span>PRODUCTS</span><b>{products.length}</b><small>In your catalogue</small></div><div><span>CATEGORIES</span><b>{categories.length}</b><small>Store collections</small></div><div><span>ORDERS</span><b>{orders.length}</b><small>{pendingOrders} awaiting action</small></div><div><span>ORDER VALUE</span><b>{money(totalRevenue, orders[0]?.currency || 'SYP')}</b><small>Excluding cancelled orders</small></div></div><div className="adminPanel"><div className="adminPanelHead"><div><p className="adminEyebrow">LATEST ACTIVITY</p><h3>Recent orders</h3></div><button className="adminTextBtn" onClick={() => setTab('orders')}>View all orders →</button></div>{orders.length ? <div className="adminTableWrap"><table className="adminTable"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>STATUS</th></tr></thead><tbody>{orders.slice(0,5).map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{o.customer_name}</td><td>{new Date(o.created_at).toLocaleDateString()}</td><td>{money(o.total,o.currency)}</td><td><span className={`statusPill ${o.status}`}>{statusLabels[o.status] || o.status}</span></td></tr>)}</tbody></table></div>:<div className="adminEmpty">No orders yet. New customer orders will appear here.</div>}</div></section>}
      {tab === 'products' && <section className="adminContent"><div className="adminSectionHead"><div><p className="adminEyebrow">CATALOGUE MANAGEMENT</p><h2>All products <span>{products.length}</span></h2></div><button className="adminPrimary adminAdd" onClick={openNewProduct}><Plus size={16}/> Add product</button></div><div className="adminToolbar"><label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products…"/></label></div><div className="adminPanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr><th>PRODUCT</th><th>PRICE</th><th>STOCK</th><th>VISIBILITY</th><th>ACTIONS</th></tr></thead><tbody>{filteredProducts.map(p=><tr key={p.id}><td><div className="adminProductCell">{p.image_url ? <img src={p.image_url} alt=""/> : <span className="adminProductPlaceholder">P.</span>}<div><b>{p.name}</b><small>{categories.find(c=>c.id===p.category_id)?.name || p.brand || 'Uncategorised'}</small></div></div></td><td>{money(p.price,p.currency)}</td><td>{p.stock_quantity}</td><td><span className={p.is_active?'statusPill delivered':'statusPill cancelled'}>{p.is_active?'Active':'Hidden'}</span></td><td><div className="adminActions"><button onClick={()=>openEditProduct(p)} title="Edit"><Pencil size={15}/></button><button onClick={()=>deleteProduct(p)} title="Delete"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{!filteredProducts.length && <div className="adminEmpty">No products found. Add your first fragrance.</div>}</div></div></section>}
      {tab === 'categories' && <section className="adminContent"><div className="adminSectionHead"><div><p className="adminEyebrow">COLLECTION STRUCTURE</p><h2>Categories <span>{categories.length}</span></h2></div></div><form className="adminInlineForm" onSubmit={addCategory}><input value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="New category name" required/><button className="adminPrimary" disabled={saving}><Plus size={15}/> Add category</button></form><div className="adminCategoryGrid">{categories.map(c=><div className="adminCategoryCard" key={c.id}><div><b>{c.name}</b><small>/{c.slug}</small></div><button className={c.is_active?'categoryToggle on':'categoryToggle'} onClick={()=>toggleCategory(c)}>{c.is_active?'Visible':'Hidden'}</button></div>)}</div>{!categories.length && <div className="adminEmpty">No categories yet.</div>}</section>}
      {tab === 'orders' && <section className="adminContent"><div className="adminSectionHead"><div><p className="adminEyebrow">FULFILMENT</p><h2>Customer orders <span>{orders.length}</span></h2></div></div><div className="adminOrders">{orders.map(o=><article className="adminOrderCard" key={o.id}><div className="adminOrderHead"><div><b>Order #{o.order_number}</b><small>{new Date(o.created_at).toLocaleString()}</small></div><strong>{money(o.total,o.currency)}</strong></div><div className="adminOrderCustomer"><b>{o.customer_name}</b><span>{o.phone}</span><span>{[o.city,o.address].filter(Boolean).join(' · ')}</span>{o.notes && <small>Note: {o.notes}</small>}</div><div className="adminOrderItems">{(o.order_items || []).map((item,i)=><div key={i}><span>{item.product_name} × {item.quantity}</span><b>{money(item.line_total,o.currency)}</b></div>)}</div><div className="adminOrderFoot"><span className={`statusPill ${o.status}`}>{statusLabels[o.status] || o.status}</span><select value={o.status} onChange={e=>updateOrder(o,e.target.value)}>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div></article>)}{!orders.length && <div className="adminEmpty">No orders received yet.</div>}</div></section>}
    </main>
    {productModal && <div className="adminModalOverlay" onClick={()=>setProductModal(false)}><form className="adminModal" onSubmit={saveProduct} onClick={e=>e.stopPropagation()}><div className="adminModalHead"><div><p className="adminEyebrow">PRODUCT CATALOGUE</p><h2>{editing?'Edit product':'Add a fragrance'}</h2></div><button type="button" className="adminIconBtn" onClick={()=>setProductModal(false)}><X/></button></div><div className="adminFormGrid">
      <label className="span2">Product name<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})}/></label>
      <label>Category<select value={productForm.category_id} onChange={e=>setProductForm({...productForm,category_id:e.target.value})}><option value="">No category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Brand<input value={productForm.brand} onChange={e=>setProductForm({...productForm,brand:e.target.value})}/></label>
      <label>Price<input type="number" min="0" step="0.01" required value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})}/></label>
      <label>Compare at price<input type="number" min="0" step="0.01" value={productForm.compare_at_price} onChange={e=>setProductForm({...productForm,compare_at_price:e.target.value})}/></label>
      <label>Currency<select value={productForm.currency} onChange={e=>setProductForm({...productForm,currency:e.target.value})}><option>SYP</option><option>USD</option><option>EUR</option><option>SAR</option><option>AED</option></select></label>
      <label>Size (ml)<input type="number" min="1" value={productForm.size_ml} onChange={e=>setProductForm({...productForm,size_ml:e.target.value})}/></label>
      <label>Stock quantity<input type="number" min="0" required value={productForm.stock_quantity} onChange={e=>setProductForm({...productForm,stock_quantity:e.target.value})}/></label>
      <label className="span2">Image URL<input type="url" value={productForm.image_url} onChange={e=>setProductForm({...productForm,image_url:e.target.value})} placeholder="https://…"/></label>
      <label className="span2">Description<textarea value={productForm.description} onChange={e=>setProductForm({...productForm,description:e.target.value})}/></label>
      <label className="span2">Top notes (comma separated)<input value={productForm.notes_top} onChange={e=>setProductForm({...productForm,notes_top:e.target.value})}/></label>
      <label className="span2">Heart notes (comma separated)<input value={productForm.notes_heart} onChange={e=>setProductForm({...productForm,notes_heart:e.target.value})}/></label>
      <label className="span2">Base notes (comma separated)<input value={productForm.notes_base} onChange={e=>setProductForm({...productForm,notes_base:e.target.value})}/></label>
      <label className="adminCheck"><input type="checkbox" checked={productForm.is_featured} onChange={e=>setProductForm({...productForm,is_featured:e.target.checked})}/> Featured product</label>
      <label className="adminCheck"><input type="checkbox" checked={productForm.is_active} onChange={e=>setProductForm({...productForm,is_active:e.target.checked})}/> Visible in storefront</label>
    </div><div className="adminModalActions"><button type="button" className="adminSecondary" onClick={()=>setProductModal(false)}>Cancel</button><button className="adminPrimary" disabled={saving}>{saving?'Saving…':editing?'Save changes':'Create product'}</button></div></form></div>}
  </div>;
}
