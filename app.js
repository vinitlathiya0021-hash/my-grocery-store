let db,store,role,products=[],customers=[],suppliers=[],sales=[],cart=[];const $=x=>document.getElementById(x),money=n=>'₹'+(+n||0).toFixed(2),say=t=>$('msg').textContent=t;const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const config=()=>JSON.parse(localStorage.getItem('mgs')||'{}');
function show(id){['setup','auth','app'].forEach(x=>$(x).hidden=x!==id)}

$('connect').onclick=async()=>{
  const url=$('url').value.trim().replace(/\/+$/,'');
  const key=$('key').value.trim();

  if(!url||!key){
    return say('Please enter Supabase Project URL and Publishable Key.');
  }

  if(!/^https:\/\/[a-zA-Z0-9-]+\.supabase\.co$/.test(url)){
    return say('Invalid Supabase Project URL.');
  }

  if(!key.startsWith('sb_publishable_')){
    return say('Please enter the Supabase Publishable Key.');
  }

  if(!window.supabase?.createClient){
    return say('Supabase library not loaded. Please refresh the page.');
  }

  try{
    db=window.supabase.createClient(url,key);

    localStorage.setItem('mgs',JSON.stringify({
      url,
      key
    }));

    show('auth');
    say('Supabase settings saved. Please login.');
  }catch(error){
    say('Connection setup failed: '+error.message);
  }
};

$('signup').onclick=async()=>{let {error}=await db.auth.signUp({email:$('email').value,password:$('password').value});say(error?.message||'Account created. Confirm email if required.')};
$('login').onclick=async()=>{let {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)say(error.message);else start()};
$('logout').onclick=async()=>{await db.auth.signOut();show('auth')};
async function start(){let c=config();if(!c.url||!c.key){show('setup');return}db=window.supabase.createClient(c.url,c.key);let {data:{session}}=await db.auth.getSession();if(!session){show('auth');return}let {data:{user}}=await db.auth.getUser();let {data:m,error}=await db.from('store_members').select('store_id,role')..eq('user_id',user.id).maybeSingle();if(error||!m){show('auth');say('Owner membership setup required. README જુઓ.');return}store=m.store_id;role=m.role;show('app');$('logout').hidden=false;$('role').textContent='Role: '+role;nav();await refresh()}
function nav(){let pages=['home','billing','products','purchases','customers','suppliers','payments','reports','reminders','settings'];$('nav').innerHTML=pages.map(p=>`<button data-p="${p}">${p}</button>`).join('');$('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==b.dataset.p))}
async function get(t,order='created_at'){let {data,error}=await db.from(t).select('*').eq('store_id',store).order(order,{ascending:false}).limit(1000);if(error){say(error.message);return []}return data||[]}
async function refresh(){[products,customers,suppliers,sales]=await Promise.all([get('products','name'),get('customers','name'),get('suppliers','name'),get('sales')]);render()}
const options=a=>a.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
function render(){$('productList').innerHTML=products.map(p=>`<div class=row>${esc(p.name)} | ${money(p.selling_price)} | Stock ${p.stock_qty} | GST ${p.gst_percent}%</div>`).join('');$('customerList').innerHTML=customers.map(c=>`<div class=row>${esc(c.name)} ${esc(c.phone||'')} | Due ${money(c.balance)} | ${c.reminder_days}d | Consent ${c.reminder_consent?'Yes':'No'}</div>`).join('');$('supplierList').innerHTML=suppliers.map(s=>`<div class=row>${esc(s.name)} | Due ${money(s.balance)}</div>`).join('');$('billProduct').innerHTML=options(products);$('purchaseProduct').innerHTML=options(products);$('billCustomer').innerHTML='<option value="">Walk-in</option>'+options(customers);$('payCustomer').innerHTML=options(customers);$('supplierPick').innerHTML=options(suppliers);$('stats').innerHTML=`Sales ${money(sales.reduce((a,s)=>a+ +s.total,0))} • Products ${products.length} • Udhar ${money(customers.reduce((a,c)=>a+ +c.balance,0))}`;$('alerts').innerHTML=products.filter(p=>+p.stock_qty<=+p.low_stock_threshold).map(p=>`<div class=row>Low stock: ${esc(p.name)}</div>`).join('')||'No low stock';}
$('addProduct').onclick=async()=>{if(role!=='owner')return say('Owner permission required');let name=$('pn').value.trim();if(!name)return;let row={store_id:store,name,barcode:$('barcode').value||null,category:$('category').value||null,unit:$('unit').value||'pcs',cost_price:+$('cost').value||0,selling_price:+$('price').value||0,mrp:+$('mrp').value||null,gst_percent:+$('gst').value||0,stock_qty:+$('stock').value||0,low_stock_threshold:+$('minimum').value||0,expiry_date:$('expiry').value||null,active:true};let {error}=await db.from('products').insert(row);say(error?.message||'Product saved');if(!error)refresh()};
$('addCustomer').onclick=async()=>{let name=$('cn').value.trim();if(!name)return;let {error}=await db.from('customers').insert({store_id:store,name,phone:$('phone').value||null,reminder_days:+$('interval').value,reminder_consent:$('consent').checked,balance:0});say(error?.message||'Customer saved');if(!error)refresh()};
$('addSupplier').onclick=async()=>{if(role!=='owner')return say('Owner only');let {error}=await db.from('suppliers').insert({store_id:store,name:$('sn').value.trim(),phone:$('sp').value||null,balance:0});say(error?.message||'Supplier saved');if(!error)refresh()};
$('addCart').onclick=()=>{let p=products.find(x=>x.id===$('billProduct').value),q=+$('qty').value;if(!p||q<=0)return;if(q>+p.stock_qty)return say('Insufficient stock');cart.push({product_id:p.id,name:p.name,qty:q,price:+p.selling_price,gst:+p.gst_percent||0});drawCart()};
function drawCart(){$('cart').innerHTML=cart.map((x,i)=>`<div class=row>${esc(x.name)} × ${x.qty} = ${money(x.qty*x.price)} <button onclick="window.removeCart(${i})">Remove</button></div>`).join('');$('total').textContent=money(cart.reduce((a,x)=>a+x.qty*x.price,0))}
window.removeCart=i=>{cart.splice(i,1);drawCart()};
$('saveBill').onclick=async()=>{if(!cart.length)return;let subtotal=cart.reduce((a,x)=>a+x.qty*x.price,0),discount=+$('discount').value||0,total=Math.max(0,subtotal-discount);let {data:s,error}=await db.from('sales').insert({store_id:store,customer_id:$('billCustomer').value||null,subtotal,discount,total,payment_type:$('payment').value,bill_type:$('billKind').value,status:'completed'}).select().single();if(error)return say(error.message);let {error:ie}=await db.from('sale_items').insert(cart.map(x=>({store_id:store,sale_id:s.id,...x,product_name:x.name,unit_price:x.price,gst_percent:x.gst,line_total:x.qty*x.price})));if(ie)return say(ie.message);await db.from('audit_log').insert({store_id:store,action:'CREATE',entity:'sale',entity_id:s.id,details:{total}});$('billShare').innerHTML=`Bill ${esc(s.bill_no||s.id)} saved. <button onclick="window.shareBill('${s.id}',${total})">WhatsApp Share</button>`;cart=[];drawCart();refresh();say('Bill saved')};
window.shareBill=(id,total)=>window.open('https://wa.me/?text='+encodeURIComponent(`My Grocery Store bill ${id} Total ₹${total}`),'_blank');
$('savePurchase').onclick=async()=>{if(role!=='owner')return say('Owner only');let p=products.find(x=>x.id===$('purchaseProduct').value),q=+$('purchaseQty').value,c=+$('purchaseCost').value;if(!p||q<=0)return;let {data:r,error}=await db.from('purchases').insert({store_id:store,supplier_id:$('supplierPick').value||null,invoice_no:$('invoice').value,total:q*c,status:'received'}).select().single();if(error)return say(error.message);let {error:e}=await db.from('purchase_items').insert({store_id:store,purchase_id:r.id,product_id:p.id,product_name:p.name,qty:q,unit_cost:c,line_total:q*c});say(e?.message||'Purchase saved');refresh()};
$('collect').onclick=async()=>{let a=+$('payAmount').value;if(a<=0)return;let {error}=await db.from('customer_payments').insert({store_id:store,customer_id:$('payCustomer').value,amount:a,method:$('payMethod').value});say(error?.message||'Payment collected');if(!error)refresh()};
$('eligible').onclick=()=>$('eligibleList').innerHTML=customers.filter(c=>c.reminder_consent&&+c.balance>0).map(c=>`<div class=row>${esc(c.name)} ${esc(c.phone||'')} — ${money(c.balance)} — every ${c.reminder_days} days</div>`).join('')||'No eligible reminders';
$('report').onclick=()=>{let a=$('from').value?new Date($('from').value):new Date(0),b=$('to').value?new Date($('to').value+'T23:59:59'):new Date(),rows=sales.filter(s=>new Date(s.created_at)>=a&&new Date(s.created_at)<=b);$('reportOut').textContent=`Bills ${rows.length}; Sales ${money(rows.reduce((x,s)=>x+ +s.total,0))}`};
function download(name,data){let keys=Object.keys(data[0]||{}),csv=[keys.join(','),...data.map(r=>keys.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name;a.click()}
$('exportProducts').onclick=()=>download('products.csv',products);$('exportSales').onclick=()=>download('sales.csv',sales);$('backup').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({products,customers,suppliers,sales},null,2)],{type:'application/json'}));a.download='grocery-backup.json';a.click()};$('refresh').onclick=refresh;start();
