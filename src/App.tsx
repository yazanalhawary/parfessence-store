import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ShoppingBag, Search, Menu, Heart, ArrowUpRight, Plus, X, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import AdminPanel from './Admin';
import EditorialSections from './sections/EditorialSections';

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  notes_top: string[];
  notes_heart: string[];
  notes_base: string[];
  price: number;
  compare_at_price: number | null;
  currency: string;
  size_ml: number | null;
  stock_quantity: number;
  image_url: string | null;
  is_featured: boolean;
  category: { name: string } | null;
};
const tones = ['#38224b', '#6c354f', '#40301e', '#b9a98f', '#8a552c', '#b7798b'];

function Storefront() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Product[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [orderProductId, setOrderProductId] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  useEffect(() => {
    let alive = true;
    async function loadProducts() {
      if (!supabase) {
        setLoadError('Store connection is not configured yet.');
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from('products')
        .select('id,name,slug,description,brand,notes_top,notes_heart,notes_base,price,compare_at_price,currency,size_ml,stock_quantity,image_url,is_featured,categories(name)')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (!alive) return;
      if (error) setLoadError(error.message);
      else setProducts((data ?? []).map((item: any) => ({ ...item, notes_top: item.notes_top ?? [], notes_heart: item.notes_heart ?? [], notes_base: item.notes_base ?? [], stock_quantity: Number(item.stock_quantity ?? 0), price: Number(item.price ?? 0), category: Array.isArray(item.categories) ? item.categories[0] ?? null : item.categories })));
      setLoading(false);
    }
    loadProducts();
    return () => { alive = false; };
  }, []);

  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map(p => p.category?.name).filter(Boolean) as string[]))], [products]);
  const shown = useMemo(() => {
    const result = products.filter(p =>
      (filter === 'All' || p.category?.name === filter) &&
      (p.name + ' ' + (p.description ?? '') + ' ' + (p.brand ?? '')).toLowerCase().includes(query.toLowerCase())
    );
    return result.sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return Number(b.is_featured) - Number(a.is_featured);
    });
  }, [products, filter, query, sortBy]);
  const cartLines = useMemo(() => {
    const grouped = new Map<string, { product: Product; quantity: number }>();
    cart.forEach(product => {
      const current = grouped.get(product.id);
      grouped.set(product.id, { product, quantity: (current?.quantity ?? 0) + 1 });
    });
    return Array.from(grouped.values());
  }, [cart]);
  const subtotal = cartLines.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0);
  const addToCart = (product: Product) => {
    const quantityInCart = cart.filter(item => item.id === product.id).length;
    if (quantityInCart >= product.stock_quantity) {
      alert('The available quantity for this fragrance is already in your bag.');
      return;
    }
    setCart(current => [...current, product]);
  };
  const removeFromCart = (productId: string) => {
    setCart(current => {
      const index = current.findIndex(item => item.id === productId);
      return index < 0 ? current : current.filter((_, i) => i !== index);
    });
  };
  const money = (value: number, currency = cart[0]?.currency || products[0]?.currency || 'SYP') =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: currency === 'SYP' ? 'SYP' : currency, maximumFractionDigits: 2 }).format(value);

  const sendOrder = async () => {
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      alert('Please enter your name, phone number and delivery address.');
      return;
    }
    if (!supabase || cart.length === 0 || sending) return;
    const currencies = new Set(cartLines.map(({ product }) => product.currency || 'SYP'));
    if (currencies.size !== 1) {
      alert('Please place separate orders for fragrances with different currencies.');
      return;
    }
    if (cartLines.some(({ product, quantity }) => quantity < 1 || quantity > product.stock_quantity || !Number.isFinite(Number(product.price)) || Number(product.price) < 0)) {
      alert('One or more quantities or prices are no longer valid. Please review your bag.');
      return;
    }
    setSending(true);
    let savedOrderId: string | null = null;
    try {
      const productIds = cartLines.map(({ product }) => product.id);
      const { data: latestProducts, error: stockError } = await supabase
        .from('products')
        .select('id,price,stock_quantity,is_active')
        .in('id', productIds);
      if (stockError) throw stockError;
      const latestById = new Map((latestProducts ?? []).map((product: any) => [product.id, product]));
      for (const { product, quantity } of cartLines) {
        const latest = latestById.get(product.id);
        if (!latest || !latest.is_active || Number(latest.stock_quantity ?? 0) < quantity) {
          throw new Error(`${product.name} is no longer available in the requested quantity.`);
        }
        if (Number(latest.price) !== Number(product.price)) {
          throw new Error(`The price of ${product.name} has changed. Please refresh your bag before ordering.`);
        }
      }
      const currency = cart[0].currency || 'SYP';
      const { data: order, error: orderError } = await supabase.from('orders').insert({
        customer_name: customerName.trim(),
        phone: customerPhone.trim(),
        city: customerCity.trim() || null,
        address: customerAddress.trim(),
        notes: orderNotes.trim() || null,
        subtotal,
        delivery_fee: 0,
        total: subtotal,
        currency,
        status: 'pending'
      }).select('id,order_number').single();
      if (orderError) throw orderError;
      savedOrderId = order.id;

      const items = cartLines.map(({ product, quantity }) => ({
        order_id: order.id,
        product_id: product.id,
        product_name: product.name,
        unit_price: Number(product.price),
        quantity,
        line_total: Number(product.price) * quantity
      }));
      const { error: itemsError } = await supabase.from('order_items').insert(items);
      if (itemsError) {
        await supabase.from('orders').delete().eq('id', order.id);
        savedOrderId = null;
        throw itemsError;
      }

      const lines = cartLines.map(({ product, quantity }, i) => `${i + 1}. ${product.name} × ${quantity} — ${money(Number(product.price) * quantity, product.currency)}`).join('\n');
      const message = `Hello PARFESSENCE, I would like to confirm order #${order.order_number}:\n\n${lines}\n\nTotal: ${money(subtotal, currency)}\n\nCustomer: ${customerName}\nPhone: ${customerPhone}\nCity: ${customerCity || 'Not specified'}\nAddress: ${customerAddress}\nNotes: ${orderNotes || 'None'}`;
      window.location.href = `https://wa.me/963945009444?text=${encodeURIComponent(message)}`;
    } catch (error) {
      if (savedOrderId && supabase) {
        await supabase.from('orders').delete().eq('id', savedOrderId);
      }
      const message = error instanceof Error ? error.message : 'Could not submit your order.';
      alert(`Order could not be saved: ${message}`);
    } finally {
      setSending(false);
    }
  };

  return <div className="site">
    <div className="topline">COMPLIMENTARY DELIVERY ON ORDERS OVER $120 <span>·</span> DISCOVER YOUR SIGNATURE</div>
    <header className="nav">
      <button className="iconbtn mobileOnly" onClick={() => setMobile(!mobile)} aria-label="Toggle menu"><Menu /></button>
      <a className="wordmark" href="#">PARFESSENCE<span>THE ART OF SCENT</span></a>
      <nav className={mobile ? 'navlinks open' : 'navlinks'}>
        <a href="#collection">SHOP ALL</a><a href="#story">OUR PHILOSOPHY</a><a href="#order">ORDER NOW</a><a href="#journal">THE SCENT JOURNAL</a>
      </nav>
      <div className="navtools">
        <button className="iconbtn" onClick={() => document.getElementById('search')?.focus()} aria-label="Search"><Search /></button>
        <button className="iconbtn" onClick={() => setDrawer(true)} aria-label="Cart"><ShoppingBag /><i>{cart.length}</i></button>
      </div>
    </header>
    <main>
      <motion.section className="hero" initial="hidden" animate="visible" variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.16, delayChildren: 0.12 } } }}>
        <motion.div className="heroCopy" variants={{ hidden: { opacity: 0, x: -42 }, visible: { opacity: 1, x: 0, transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] } } }}>
          <p className="eyebrow"><Sparkles size={13} /> A NEW LANGUAGE OF FRAGRANCE</p>
          <h1>Leave a<br /><em>lasting</em> impression.</h1>
          <p className="heroText">Scent is the most intimate form of expression. Discover fragrances composed to become part of your story.</p>
          <a className="goldbtn" href="#collection">EXPLORE THE COLLECTION <ArrowUpRight size={16} /></a>
          <div className="heroFoot"><span>01 / 03</span><span>CRAFTED TO BE REMEMBERED</span></div>
        </motion.div>
        <motion.div className="heroArt" initial={{ opacity: 0, x: 35 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.05, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          <div className="halo" />
          <motion.div className="heroPhotoFrame" animate={{ y: [0, -13, 0], rotate: [0, 0.35, 0] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }} whileHover={{ scale: 1.035, transition: { duration: 0.45 } }}>
            <img
              className="heroPerfumePhoto"
              src="https://www.myperfumeshop.ae/cdn/shop/files/lancome-la-nuit-tresor-leau-de-parfum-perfume-cologne-154308.jpg?v=1733353434&width=1000"
              alt="Lancôme La Nuit Trésor Eau de Parfum"
              loading="eager"
              fetchPriority="high"
            />
            <div className="photoShade" />
            <div className="photoBrand">PARFESSENCE <span>— THE ART OF SCENT</span></div>
          </motion.div>
          <div className="artCaption">THE SIGNATURE COLLECTION <span>01 — 06</span></div>
        </motion.div>
      </motion.section>
      <motion.section className="intro" id="story" initial={{ opacity: 0, y: 35 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.35 }} transition={{ duration: 0.8, ease: "easeOut" }}><span>01 — OUR PHILOSOPHY</span><p>Not simply a fragrance.<br /><em>A presence.</em></p><span>SCENT, WITH INTENTION.</span></motion.section>
      <EditorialSections />
      <motion.section className="collection" id="collection" initial={{ opacity: 0, y: 45 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: 0.85, ease: "easeOut" }}>
        <div className="sectionHead"><div><p className="eyebrow">THE PARFESSENCE EDIT</p><h2>Find your <em>essence.</em></h2></div><p>Compositions for every mood,<br />moment and memory.</p></div>
        <div className="filters">
          <div className="filterBtns">{categories.map(category => <button className={filter === category ? 'active' : ''} onClick={() => setFilter(category)} key={category}>{category}</button>)}</div>
          <div className="collectionTools">
            <label className="searchbox"><Search size={15} /><input id="search" placeholder="Search fragrances..." value={query} onChange={e => setQuery(e.target.value)} /></label>
            <label className="sortbox"><span>SORT</span><select aria-label="Sort fragrances" value={sortBy} onChange={e => setSortBy(e.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name: A–Z</option></select></label>
          </div>
        </div>
        {!isSupabaseConfigured && <p className="empty">Store database configuration is required before products can load.</p>}
        {loading && <p className="empty">Loading the collection...</p>}
        {loadError && isSupabaseConfigured && <p className="empty">Unable to load products: {loadError}</p>}
        {!loading && !loadError && <div className="products">
          {shown.map((p, index) => <article className="product" key={p.id}>
            <div className="productVisual" style={{ '--tone': tones[index % tones.length] } as CSSProperties}>
              <div className="productAura" />
              {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div className="miniBottle"><div className="miniCap" /><div className="miniGlass"><span>PARFESSENCE</span><b>{p.name}</b><small>EAU DE PARFUM</small></div></div>}
              {p.is_featured && <span className="tag">FEATURED</span>}
              <button className="like" onClick={() => setLiked(v => v.includes(p.id) ? v.filter(x => x !== p.id) : [...v, p.id])}><Heart size={17} fill={liked.includes(p.id) ? 'currentColor' : 'none'} /></button>
              <button className="quickAdd" disabled={p.stock_quantity < 1} onClick={() => addToCart(p)}>{p.stock_quantity > 0 ? <>ADD TO BAG <Plus size={14} /></> : 'OUT OF STOCK'}</button>
            </div>
            <div className="productInfo"><div><h3>{p.name}</h3><p>{p.category?.name ?? p.brand ?? 'PARFESSENCE'}</p></div><strong>{money(Number(p.price), p.currency)}</strong></div><button className="detailsLink" onClick={() => setSelectedProduct(p)}>VIEW FRAGRANCE DETAILS <ArrowUpRight size={13} /></button>
            <p className="notes">{p.description || [...p.notes_top, ...p.notes_heart, ...p.notes_base].join(' · ')}</p>
          </article>)}
        </div>}
        {!loading && !loadError && shown.length === 0 && <p className="empty">No fragrances found. Add products from the admin dashboard or try another search.</p>}
      </motion.section>
      <motion.section className="orderSection" id="order" initial={{ opacity: 0, y: 42 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.8, ease: "easeOut" }}>
        <div className="orderIntro">
          <p className="eyebrow">A PERSONALIZED EXPERIENCE</p>
          <h2>Your next signature<br /><em>starts here.</em></h2>
          <p>Choose the fragrance that speaks to you. We’ll guide you through a simple, personal ordering experience.</p>
        </div>
        <div className="orderSelector">
          <label htmlFor="order-fragrance">SELECT YOUR FRAGRANCE</label>
          <select id="order-fragrance" value={orderProductId} onChange={e => setOrderProductId(e.target.value)}>
            <option value="">Choose a fragrance</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name} — {money(Number(p.price), p.currency)}</option>)}
          </select>
          <button className="goldbtn" disabled={!orderProductId} onClick={() => { const chosen = products.find(p => p.id === orderProductId); if (chosen) { addToCart(chosen); setDrawer(true); } }}>
            CONTINUE TO ORDER <ArrowUpRight size={16} />
          </button>
          <span>Secure your selection, then add delivery details.</span>
        </div>
      </motion.section>
      <motion.section className="quote" id="journal" initial={{ opacity: 0, y: 35 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.8, ease: "easeOut" }}><p className="eyebrow">THE SCENT JOURNAL · 001</p><h2>“A fragrance is the<br /><em>invisible signature</em><br />you leave behind.”</h2><a href="#collection">DISCOVER THE WORLD OF SCENT <ArrowUpRight size={15} /></a></motion.section>
    </main>
    <footer><a className="wordmark" href="#">PARFESSENCE<span>THE ART OF SCENT</span></a><p>Crafted for the unforgettable.</p><small>© 2026 PARFESSENCE. ALL RIGHTS RESERVED.</small></footer>
    {selectedProduct && <div className="overlay detailOverlay" onClick={() => setSelectedProduct(null)}>
      <section className="detailModal" onClick={e => e.stopPropagation()}>
        <button className="iconbtn detailClose" onClick={() => setSelectedProduct(null)} aria-label="Close fragrance details"><X /></button>
        <div className="detailVisual" style={{ '--tone': tones[products.findIndex(p => p.id === selectedProduct.id) % tones.length] } as CSSProperties}>
          {selectedProduct.image_url ? <img src={selectedProduct.image_url} alt={selectedProduct.name} loading="lazy" /> : <div className="miniBottle"><div className="miniCap" /><div className="miniGlass"><span>PARFESSENCE</span><b>{selectedProduct.name}</b><small>EAU DE PARFUM</small></div></div>}
        </div>
        <div className="detailCopy">
          <p className="eyebrow">THE PARFESSENCE COLLECTION</p>
          <h2>{selectedProduct.name}</h2>
          <p className="detailBrand">{selectedProduct.brand || selectedProduct.category?.name || 'PARFESSENCE'}</p>
          <strong className="detailPrice">{money(Number(selectedProduct.price), selectedProduct.currency)}</strong>
          <p className="detailDescription">{selectedProduct.description || 'A distinctive fragrance selected to become part of your signature.'}</p>
          <div className="noteGroups">
            {selectedProduct.notes_top.length > 0 && <div><span>TOP NOTES</span><p>{selectedProduct.notes_top.join(' · ')}</p></div>}
            {selectedProduct.notes_heart.length > 0 && <div><span>HEART NOTES</span><p>{selectedProduct.notes_heart.join(' · ')}</p></div>}
            {selectedProduct.notes_base.length > 0 && <div><span>BASE NOTES</span><p>{selectedProduct.notes_base.join(' · ')}</p></div>}
          </div>
          <p className="detailSize">{selectedProduct.size_ml ? `${selectedProduct.size_ml} ML` : 'EAU DE PARFUM'} · {selectedProduct.stock_quantity > 0 ? 'AVAILABLE' : 'CURRENTLY UNAVAILABLE'}</p>
          <button className="goldbtn detailAdd" disabled={selectedProduct.stock_quantity < 1} onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); setDrawer(true); }}>ADD TO YOUR BAG <ShoppingBag size={15} /></button>
        </div>
      </section>
    </div>}
    {drawer && <div className="overlay" onClick={() => setDrawer(false)}><aside className="drawer" onClick={e => e.stopPropagation()}>
      <div className="drawerHead"><h2>Your bag <span>({cart.length})</span></h2><button className="iconbtn" onClick={() => setDrawer(false)}><X /></button></div>
      {cart.length === 0 ? <div className="emptyBag">Your bag is waiting for something unforgettable.</div> : <>
        <div className="cartRows">{cartLines.map(({ product: p, quantity }, i) => <div className="cartRow" key={p.id}><div className="cartThumb" style={{ background: tones[i % tones.length] }}>{p.image_url && <img src={p.image_url} alt="" loading="lazy" />}</div><div className="cartLineInfo"><b>{p.name}</b><small>{p.category?.name ?? p.brand}</small><strong>{money(Number(p.price) * quantity, p.currency)}</strong><div className="quantityControl"><button aria-label={`Decrease ${p.name} quantity`} onClick={() => removeFromCart(p.id)}>−</button><span>{quantity}</span><button aria-label={`Increase ${p.name} quantity`} disabled={quantity >= p.stock_quantity} onClick={() => addToCart(p)}>+</button></div></div><button className="iconbtn" aria-label={`Remove ${p.name}`} onClick={() => setCart(v => v.filter(item => item.id !== p.id))}><X size={16} /></button></div>)}</div>
        <div className="subtotal"><span>Subtotal</span><b>{money(subtotal)}</b></div>
        <div className="orderForm"><h3>Delivery details</h3>
          <input aria-label="Full name" placeholder="Full name" value={customerName} onChange={e => setCustomerName(e.target.value)} />
          <input aria-label="Phone number" placeholder="Phone number" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
          <input aria-label="City" placeholder="City" value={customerCity} onChange={e => setCustomerCity(e.target.value)} />
          <textarea aria-label="Delivery address" placeholder="Delivery address" value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} />
          <textarea aria-label="Order notes" placeholder="Notes (optional)" value={orderNotes} onChange={e => setOrderNotes(e.target.value)} />
        </div>
        <button className="goldbtn checkout" disabled={sending} onClick={sendOrder}>{sending ? 'SAVING ORDER...' : 'SAVE ORDER & CONTINUE TO WHATSAPP'} <ArrowUpRight size={16} /></button>
      </>}
    </aside></div>}
  </div>;
}


export default function App() {
  const isPasswordRecovery = window.location.search.includes('reset-password=true') || window.location.hash.includes('type=recovery');
  return window.location.pathname.startsWith('/admin') || isPasswordRecovery ? <AdminPanel /> : <Storefront />;
}
