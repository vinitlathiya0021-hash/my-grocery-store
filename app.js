
let db,store,role,products=[],customers=[],suppliers=[],sales=[],cart=[];const $=x=>document.getElementById(x),money=n=>'₹'+(+n||0).toFixed(2),say=t=>{['msg','setupMsg','authMsg'].forEach(id=>{if($(id))$(id).textContent=t;});};const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const config=()=>JSON.parse(localStorage.getItem('mgs')||'{}');
function show(id){['setup','auth','reset','app'].forEach(x=>{if($(x))$(x).hidden=x!==id})}
$('connect').onclick=()=>{
  
  const url=$('url').value.trim().replace(/\/+$/,'');
  const key=$('key').value.trim();
  const btn=$('connect');

  if(!url||!key)
    return say('Project URL ane Publishable Key banne nakho.');

  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))
    return say('Project URL check karo.');

  if(!key.startsWith('sb_publishable_')&&!key.startsWith('eyJ'))
    return say('Valid Publishable / Anon public key nakho.');

  if(!window.supabase?.createClient)
    return say('Supabase library load nathi thai. Internet check karo.');

  try{
    db=window.supabase.createClient(url,key);
    localStorage.setItem('mgs',JSON.stringify({url,key}));
    $('setupMsg').textContent='Connection settings saved successfully.';
    show('auth');
    say('Connection settings saved. Have Login karo.');
  }catch(error){
    say('Connect failed: '+error.message);
  }
};
$('signup').onclick=async()=>{let {error}=await db.auth.signUp({email:$('email').value,password:$('password').value});say(error?.message||'Account created. Confirm email if required.')};
$('forgotPassword').onclick=async()=>{
  const email=$('email').value.trim();
  if(!email)return say('Pehla Email box ma tamaru email lakho.');
  try{
    const c=config();
    const client=db||window.supabase.createClient(c.url,c.key);
    const redirectTo=window.location.origin+window.location.pathname+'?reset=1';
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});
    if(error)throw error;
    say('Password reset link tamara email par moklyo chhe. Email kholi link par click karo.');
  }catch(error){say('Password reset error: '+(error.message||'Please try again.'));}
};
$('saveNewPassword').onclick=async()=>{
  const password=$('newPassword').value;
  if(password.length<6){$('resetMsg').textContent='Password ochhama ochho 6 characters no hovo joie.';return;}
  try{
    const c=config();
    const client=db||window.supabase.createClient(c.url,c.key);
    const {error}=await client.auth.updateUser({password});
    if(error)throw error;
    $('resetMsg').textContent='Password successfully badlai gayo. Have Login karo.';
    $('password').value='';
    setTimeout(()=>show('auth'),1200);
  }catch(error){$('resetMsg').textContent='Password update error: '+(error.message||'Reset link fari request karo.');}
};
$('login').onclick=async()=>{
  const loginId=$('email').value.trim();
  const password=$('password').value;
  if(!loginId||!password)return say('Mobile number / Email ane Password nakho.');
const isEmail=loginId.includes('@');

if(isEmail){
  const {error}=await db.auth.signInWithPassword({
    email:loginId,
    password
  });
  if(error) say('Login failed: '+error.message);
  else await start();
}else{
  const digits=loginId.replace(/\D/g,'');
  const phone=digits.length===10?'+91'+digits:'+'+digits;

  if(!/^\+91[6-9]\d{9}$/.test(phone))
    return say('Valid mobile number nakho.');

  try{
    const c=config();
    const response=await fetch(
      c.url.replace(/\/$/,'')+'/functions/v1/mobile-login',
      {
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'apikey':c.key
        },
        body:JSON.stringify({phone,password})
      }
    );

    const result=await response.json();
    if(!response.ok || !result.success)
      throw new Error(result.error||'Login failed');

    const {error}=await db.auth.setSession({
      access_token:result.access_token,
      refresh_token:result.refresh_token
    });
    if(error) throw error;
    await start();
  }catch(error){
    say('Login failed: '+error.message);
  }
}  
};
$('logout').onclick=async()=>{await db.auth.signOut();show('auth')};
async function start(){
  const c=config();
  if(!c.url||!c.key){show('setup');return}
  $('url').value=c.url;
  $('key').value=c.key;
  if(!window.supabase?.createClient){
    show('setup');
    say('Supabase library load nathi thai. Internet check kari page refresh karo.');
    return;
  }
  try{
    db=window.supabase.createClient(c.url,c.key);
    db.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){show('reset');$('resetMsg').textContent='Navo password set karo.';}});
    if(new URLSearchParams(window.location.search).get('reset')==='1'){show('reset');return;}
    const {data:{session},error:sessionError}=await db.auth.getSession();
    if(sessionError)throw sessionError;
    if(!session){show('auth');return}
    const {data:{user},error:userError}=await db.auth.getUser();
    if(userError)throw userError;
    const {data:m,error}=await db.from('store_members').select('store_id,role').eq('user_id',user.id).eq('active',true).maybeSingle();
   if(error){
  show('auth');
  say('Membership Error: '+error.message);
  return;
}
if(!m){
  show('auth');
  say('No active membership found for this login.');
  return;
} store=m.store_id;role=m.role;show('app');$('logout').hidden=false;$('role').textContent='Role: '+role;$('staffManagement').hidden = role !== 'owner';
    if($('discount')){ $('discount').disabled=role!=='owner'; if(role!=='owner')$('discount').value='0'; }
    nav();await refresh();
  }catch(error){
    show('setup');
    say('Supabase startup error: '+(error.message||'Please check URL, key and internet.'));
  }
}
function nav(){
const ownerPages=['home','billing','products','purchases','customers','suppliers','payments','reports','reminders','settings'];
const staffPages=['home','billing','customers','payments'];
let pages=role==='owner'?ownerPages:staffPages;
let iconMap={home:'⌂',billing:'🧾',products:'🧺',purchases:'🛒',customers:'👥',suppliers:'🚚',payments:'💳',reports:'📊',reminders:'🔔',settings:'⚙️'};
$('nav').innerHTML=pages.map(p=>`<button data-p="${p}"><span>${iconMap[p]}</span> ${p}</button>`).join('');
$('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==b.dataset.p));
}async function get(t,order='created_at'){let {data,error}=await db.from(t).select('*').eq('store_id',store).order(order,{ascending:false}).limit(1000);if(error){say(error.message);return []}return data||[]}
async function refresh(){
[products,customers,suppliers,sales]=await Promise.all([
get('products','name'),
get('customers','name'),
get('suppliers','name'),
get('sales')
]);
const [purchases,payments]=await Promise.all([
get('purchases'),
get('supplier_payments')
]);
suppliers=suppliers.map(s=>({
...s,
balance:Number(s.opening_balance||0)+
purchases.filter(p=>p.supplier_id===s.id&&p.status==='received').reduce((a,p)=>a+Number(p.total||0),0)-
payments.filter(p=>p.supplier_id===s.id).reduce((a,p)=>a+Number(p.amount||0),0)
}));
render();
}
const options=a=>a.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
function render(){$('productList').innerHTML=products.map(p=>`<div class=row>${esc(p.name)} | ${money(p.selling_price)} | Stock ${p.stock_qty} | GST ${p.gst_percent}%</div>`).join('');$('customerList').innerHTML=customers.map(c=>`<div class=row>${esc(c.name)} ${esc(c.phone||'')} | Due ${money(c.balance)} | ${c.reminder_days}d | Consent ${c.reminder_consent?'Yes':'No'}</div>`).join('');$('supplierList').innerHTML=suppliers.map(s=>`<div class=row>${esc(s.name)} | Due ${money(s.balance)}</div>`).join('');$('billProduct').innerHTML=options(products);$('purchaseProduct').innerHTML=options(products);$('billCustomer').innerHTML='<option value="">Walk-in</option>'+options(customers);$('payCustomer').innerHTML=options(customers);$('supplierPick').innerHTML=options(suppliers);$('paySupplier').innerHTML=options(suppliers);$('stats').innerHTML=`Sales ${money(sales.reduce((a,s)=>a+ +s.total,0))} • Products ${products.length} • Udhar ${money(customers.reduce((a,c)=>a+ +c.balance,0))}`;const alerts=[];
products.forEach(p=>{
  if(Number(p.stock_qty)<=Number(p.low_stock_threshold)){
    alerts.push('Low stock: '+esc(p.name));
  }
  if(p.expiry_date){
    const d=new Date(p.expiry_date+'T00:00:00');
    const today=new Date();
    today.setHours(0,0,0,0);
    const days=(d-today)/86400000;
    if(days>=0&&days<=30){
      alerts.push('Expiry soon: '+esc(p.name)+' ('+p.expiry_date+')');
    }
  }
});
$('alerts').innerHTML=alerts.map(x=>'<div class=row>'+x+'</div>').join('')||'No low stock / expiry alerts';
                 }                  
$('addProduct').onclick=async()=>{if(role!=='owner')return say('Owner permission required');let name=$('pn').value.trim();if(!name)return;let row={store_id:store,name,barcode:$('barcode').value||null,category:$('category').value||null,unit:$('unit').value||'pcs',cost_price:+$('cost').value||0,selling_price:+$('price').value||0,mrp:+$('mrp').value||null,gst_percent:+$('gst').value||0,stock_qty:+$('stock').value||0,low_stock_threshold:+$('minimum').value||0,expiry_date:$('expiry').value||null,active:true};let {error}=await db.from('products').insert(row);say(error?.message||'Product saved');if(!error)refresh()};
$('addCustomer').onclick=async()=>{let name=$('cn').value.trim();if(!name)return;let {error}=await db.from('customers').insert({store_id:store,name,phone:$('phone').value||null,reminder_days:+$('interval').value,reminder_consent:$('consent').checked,balance:0});say(error?.message||'Customer saved');if(!error)refresh()};
$('addSupplier').onclick=async()=>{if(role!=='owner')return say('Owner only');let {error}=await db.from('suppliers').insert({store_id:store,name:$('sn').value.trim(),phone:$('sp').value||null,balance:0});say(error?.message||'Supplier saved');if(!error)refresh()};
$('addCart').onclick=()=>{let p=products.find(x=>x.id===$('billProduct').value),q=+$('qty').value;if(!p||q<=0)return;if(q>+p.stock_qty)return say('Insufficient stock');cart.push({product_id:p.id,name:p.name,qty:q,price:+p.selling_price,purchase_price:+p.cost_price||0,gst:+p.gst_percent||0});drawCart()};

function drawCart(){
  const subtotal=cart.reduce((a,x)=>a+x.qty*x.price,0);
  const discount=Math.min(subtotal,Math.max(0,+$('discount').value||0));
  const total=subtotal-discount;
  let breakup={};
  cart.forEach(x=>{
    const gross=x.qty*x.price;
    const net=gross-(subtotal?discount*gross/subtotal:0);
    const rate=+x.gst||0;
    const tax=rate?net*rate/(100+rate):0;
    if(!breakup[rate])breakup[rate]={taxable:0,gst:0};
    breakup[rate].taxable+=net-tax;
    breakup[rate].gst+=tax;
  });
  $('cart').innerHTML=cart.map((x,i)=>`<div class=row>${esc(x.name)} × ${x.qty} = ${money(x.qty*x.price)} <button onclick="window.removeCart(${i})">Remove</button></div>`).join('')+
  ($('billKind').value==='gst'?'<b>GST Breakup (Included)</b>'+Object.entries(breakup).map(([r,v])=>`<div>GST ${r}% | Taxable: ${money(v.taxable)} | GST: ${money(v.gst)}</div>`).join(''):'');
  $('total').textContent=money(total);
}

window.removeCart=i=>{cart.splice(i,1);drawCart()};
$('saveBill').onclick=async()=>{
  if(!cart.length)return say('Cart is empty');
const paymentType = $('payment').value;
const customerId = $('billCustomer').value;

if (paymentType === 'credit' && !customerId) {
  return say('Select customer for Udhar bill');
}
  const subtotal=cart.reduce((a,x)=>a+x.qty*x.price,0);
  const discount=role==='owner'?(+$('discount').value||0):0;
  if(role!=='owner'&&$('discount'))$('discount').value='0';

  if(discount<0||discount>subtotal)
    return say('Invalid discount');

  const total=subtotal-discount;
  const isGST=$('billKind').value==='gst';

  let taxable=0,gstAmount=0;

  cart.forEach(x=>{
    const gross=x.qty*x.price;
    const net=gross-(subtotal?discount*gross/subtotal:0);
    const tax=isGST?net*(+x.gst||0)/(100+(+x.gst||0)):0;
    gstAmount+=tax;
    taxable+=net-tax;
  });

  const {data:s,error}=await db.from('sales')
    .insert({
      store_id:store,
      customer_id:customerId,
      subtotal,discount,total,
      payment_type:paymentType,
      bill_type:$('billKind').value.toUpperCase(),
      status:'completed'
    }).select().single();

  if(error)return say(error.message);

  const {error:ie}=await
db.from('sale_items').insert(
cart.map(x=>({
sale_id:s.id,
product_id:x.product_id,
product_name:x.name,
quantity:x.qty,
purchase_price:x.purchase_price||0,
selling_price:x.price,
gst_percent:x.gst||0,
gst_amount:(x.qty*x.price)*(x.gst||0)/(100+(x.gst||0)),
line_total:x.qty*x.price
}))
);

  if(ie)return say(ie.message);
for(const x of cart){
  const {data:p,error:pe}=await db
    .from('products')
    .select('id,stock_qty')
    .eq('id',x.product_id)
    .eq('store_id',store)
    .single();

  if(pe)return say('Bill saved, but stock read failed: '+pe.message);

  const newStock=Math.max(0,Number(p.stock_qty||0)-Number(x.qty||0));

  const {data:updated,error:se}=await db
  .from('products')
  .update({stock_qty:newStock})
  .eq('id',x.product_id)
  .eq('store_id',store)
  .select('id,stock_qty');

if(se)return say('Stock update failed: '+se.message);
if(!updated || !updated.length)
  return say('Bill saved, but stock was not updated. Check owner policy.');
}
if(paymentType==='credit'){
  const cid=customerId;

  const {data:c,error:ce}=await db.from('customers')
    .select('balance').eq('id',cid)
    .eq('store_id',store).single();

  if(ce)return say('Bill saved, balance read failed: '+ce.message);

  const {error:cu}=await db.from('customers')
    .update({balance:Number(c.balance||0)+total})
    .eq('id',cid).eq('store_id',store);

  if(cu)return say('Bill saved, balance update failed: '+cu.message);
}  
  await db.from('audit_log').insert({
    store_id:store,action:'CREATE',
    entity:'sale',entity_id:s.id,
    details:{total,taxable,gstAmount}
  });

  $('billShare').innerHTML=
    `Bill ${esc(s.bill_no||s.id)} saved.
    <br>Total: ${money(total)}
    ${isGST?`<br>Taxable: ${money(taxable)}
    <br>GST Included: ${money(gstAmount)}`:''}
    <br><button onclick="window.shareBill('${s.id}',${total})">WhatsApp Share</button>`;

  cart=[];
  drawCart();
  refresh();
  say('Bill saved');
};
window.shareBill=(id,total)=>window.open('https://wa.me/?text='+encodeURIComponent(`Krishna Grocery Store bill ${id} Total ₹${total}`),'_blank');

$('savePurchase').onclick=async()=>{
  if(role!=='owner')return say('Owner only');

  let p=products.find(x=>x.id===$('purchaseProduct').value);
  let q=+$('purchaseQty').value;
  let c=+$('purchaseCost').value;

  if(!p||!Number.isFinite(q)||q<=0||!Number.isFinite(c)||c<0)
    return say('Enter valid product, quantity and unit cost');

  let {data:r,error}=await db.from('purchases').insert({
    store_id:store,
    supplier_id:$('supplierPick').value||null,
    invoice_no:$('invoice').value,
    total:q*c,
    status:'received'
  }).select().single();

  if(error)return say(error.message);

  let {error:e}=await db.from('purchase_items').insert({
    store_id:store,
    purchase_id:r.id,
    product_id:p.id,
    product_name:p.name,
    qty:q,
    unit_cost:c,
    line_total:q*c
  });

  if(e)return say('Purchase item save failed: '+e.message);

  let newStock=Number(p.stock_qty||0)+q;

  let {error:stockError}=await db.from('products')
    .update({
      stock_qty:newStock,
      cost_price:c
    })
    .eq('id',p.id)
    .eq('store_id',store);

  if(stockError)
    return say('Purchase saved but stock update failed: '+stockError.message);

  say('Purchase saved. Stock updated: '+newStock);
  await refresh();
};

$('collect').onclick=async()=>{
  let a=Number($('payAmount').value);
  let id=$('payCustomer').value;
  if(!id || !Number.isFinite(a) || a<=0)
  return say('Select customer and enter valid amount');

  let {data:c,error:ce}=await db.from('customers')
    .select('balance').eq('id',id).eq('store_id',store).single();
  if(ce)return say(ce.message);

  if(a>Number(c.balance||0))
    return say('Payment is greater than customer due');

  let {error}=await db.from('customer_payments').insert({
    store_id:store,
    customer_id:id,
    amount:a,
    method:$('payMethod').value
  });
  if(error)return say(error.message);

  let {error:ue}=await db.from('customers')
    .update({balance:Number(c.balance||0)-a})
    .eq('id',id).eq('store_id',store);
  if(ue)return say('Payment saved but balance update failed: '+ue.message);

  $('payAmount').value='';
  say('Payment collected and balance updated');
  await refresh();
};
$('paySupplierBtn').onclick = async () => {
  const a = Number($('supplierPayAmount').value);
  const id = $('paySupplier').value;

  if (!id || !Number.isFinite(a) || a <= 0)
    return say('Select supplier and enter valid amount');

  const supplier = suppliers.find(s => s.id === id);

  if (!supplier)
    return say('Supplier not found');

  const due = Number(supplier.balance || 0);

  if (due <= 0)
    return say('No pending due for this supplier');

  if (a > due)
    return say('Payment cannot exceed supplier due: ' + money(due));

  const { error } = await db.from('supplier_payments').insert({
    store_id: store,
    supplier_id: id,
    amount: a,
    payment_date: new Date().toISOString().slice(0, 10),
    payment_mode: $('supplierPayMethod').value
  });

  if (error) return say(error.message);

  $('supplierPayAmount').value = '';
  say('Supplier payment saved');
  await refresh();
};
$('eligible').onclick=()=>$('eligibleList').innerHTML=customers.filter(c=>c.reminder_consent&&+c.balance>0).map(c=>`<div class=row>${esc(c.name)} ${esc(c.phone||'')} — ${money(c.balance)} — every ${c.reminder_days} days</div>`).join('')||'No eligible reminders';

$('report').onclick=async()=>{
  const fromValue=$('from').value;
  const toValue=$('to').value;

  if(!fromValue || !toValue)
    return say('Select From and To dates');

  const from=new Date(fromValue+'T00:00:00');
  const to=new Date(toValue+'T23:59:59.999');

  if(!Number.isFinite(from.getTime()) ||
     !Number.isFinite(to.getTime()) || from>to)
    return say('Invalid date range');

  const rows=sales.filter(s=>{
    const d=new Date(s.created_at);
    return Number.isFinite(d.getTime()) && d>=from && d<=to;
  });

  const revenue=rows.reduce(
    (sum,s)=>sum+Number(s.total||0),0
  );

  let cost=0;

  if(rows.length){
    const ids=rows.map(s=>s.id);

    const {data:items,error}=await db
      .from('sale_items')
      .select('quantity,purchase_price,sale_id')
      .in('sale_id',ids);

    if(error)return say(error.message);

    cost=(items||[]).reduce((sum,item)=>
      sum+Number(item.quantity||0)*
      Number(item.purchase_price||0),0);
  }

  const profit=revenue-cost;

  $('reportOut').textContent=
    `Bills: ${rows.length}; `+
    `Sales: ${money(revenue)}; `+
    `Purchase Cost: ${money(cost)}; `+
    `Profit: ${money(profit)}`;
};

function download(name, data) {
  if (!Array.isArray(data) || data.length === 0) {
    return say('No sales data to export');
  }

  const keys = Object.keys(data[0] || {});
  const csv = [
    keys.join(','),
    ...data.map(row =>
      keys.map(key =>
        '"' + String(row[key] ?? '').replace(/"/g, '""') + '"'
      ).join(',')
    )
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], {
    type: 'text/csv;charset=utf-8;'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
$('exportSales').onclick = () => {
  alert('Export button clicked');
  download('sales.csv', sales);
};

$('backup').onclick=async()=>{
  try{
    const tables=[
      'products',
      'customers',
      'suppliers',
      'sales',
      'customer_payments',
      'supplier_payments'
    ];

    const backupData={
      format_version:2,
      backup_date:new Date().toISOString(),
      store_id:store
    };

    for(const table of tables){
      const {data,error}=await db
        .from(table)
        .select('*')
        .eq('store_id',store);

      if(error)throw error;
      backupData[table]=data||[];
    }

    const saleIds=backupData.sales.map(x=>x.id);
    backupData.sale_items=[];

    if(saleIds.length){
      const {data,error}=await db
        .from('sale_items')
        .select('*')
        .in('sale_id',saleIds);

      if(error)throw error;
      backupData.sale_items=data||[];
    }

    const blob=new Blob(
      [JSON.stringify(backupData,null,2)],
      {type:'application/json'}
    );

    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download='krishna-grocery-backup.json';
    a.click();

    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say('Complete backup downloaded successfully');

  }catch(error){
    say('Backup failed: '+error.message);
  }
};

$('restoreBackup').onclick=async()=>{
  if(role!=='owner'){
    say('Only owner can restore backup');
    return;
  }

  const file=$('restoreFile').files[0];

  if(!file){
    say('Please select a backup JSON file');
    return;
  }

  try{
    const backup=JSON.parse(await file.text());

    if(backup.format_version!==2 ||
       String(backup.store_id)!==String(store)){
      throw new Error('Invalid backup or different store');
    }

    const order=[
      'products',
      'customers',
      'suppliers',
      'sales',
      'sale_items',
      'customer_payments',
      'supplier_payments'
    ];

    for(const table of order){
      const rows=backup[table]||[];

      if(!Array.isArray(rows)){
        throw new Error('Invalid '+table+' data');
      }

     if(table==='sale_items'){
  const validSaleIds=new Set(
    (backup.sales||[]).map(sale=>String(sale.id))
  );

  if(rows.some(row=>
    !row.id ||
    !row.sale_id ||
    !validSaleIds.has(String(row.sale_id))
  )){
    throw new Error('Invalid sale item ID or sale reference');
  }

}else if(rows.some(row=>
  !row.id ||
  String(row.store_id||'')!==String(store)
)){
  throw new Error('Invalid store or ID in '+table);
     } 
    }

    const summary=order.map(
      t=>t+': '+(backup[t]||[]).length
    ).join('\n');

    if(!confirm(
      'Restore this backup? Existing records will be updated. Records not in backup will remain.\n\n'+summary
    ))return;

    for(const table of order){
      const rows=backup[table]||[];
      if(!rows.length)continue;

      const {error}=await db
        .from(table)
        .upsert(rows,{onConflict:'id'});

      if(error)throw error;
    }

    await refresh();
    say('Backup restored successfully');

  }catch(error){
    say('Restore failed: '+error.message);
  }
};


$('refresh').onclick=refresh;
let editingProductId = null;

function renderProductEditorList() {
  $('productList').innerHTML = products.map(p => `
    <div class="row">
      ${esc(p.name)} | ${money(p.selling_price)}
      | Stock ${p.stock_qty} | GST ${p.gst_percent}%
      <button onclick="window.editProduct('${p.id}')">Edit</button>
    </div>
  `).join('');
}

window.editProduct = id => {
  const p = products.find(x => x.id === id);
  if (!p) return;

  editingProductId = id;
  $('pn').value = p.name || '';
  $('barcode').value = p.barcode || '';
  $('category').value = p.category || '';
  $('unit').value = p.unit || 'pcs';
  $('cost').value = p.cost_price || 0;
  $('price').value = p.selling_price || 0;
  $('mrp').value = p.mrp || '';
  $('gst').value = p.gst_percent || 0;
  $('stock').value = p.stock_qty || 0;
  $('minimum').value = p.low_stock_threshold || 0;
  $('expiry').value = p.expiry_date || '';

  $('addProduct').textContent = 'Update Product';
  window.scrollTo(0, 0);
};

const oldRefresh = refresh;
refresh = async () => {
  await oldRefresh();
  renderProductEditorList();
};

$('addProduct').onclick = async () => {
  if (role !== 'owner') return say('Owner permission required');

  const name = $('pn').value.trim();
  if (!name) return say('Product name required');

  const row = {
    name,
    barcode: $('barcode').value || null,
    category: $('category').value || null,
    unit: $('unit').value || 'pcs',
    cost_price: +$('cost').value || 0,
    selling_price: +$('price').value || 0,
    mrp: +$('mrp').value || null,
    gst_percent: +$('gst').value || 0,
    stock_qty: +$('stock').value || 0,
    low_stock_threshold: +$('minimum').value || 0,
    expiry_date: $('expiry').value || null
  };

  let result;

  if (editingProductId) {
    result = await db.from('products')
      .update(row)
      .eq('id', editingProductId)
      .eq('store_id', store);
  } else {
    result = await db.from('products')
      .insert({...row, store_id: store, active: true});
  }

  if (result.error) return say(result.error.message);

  editingProductId = null;
  $('addProduct').textContent = 'Save product';

  ['pn','barcode','category','cost','price','mrp','gst','stock','minimum','expiry']
    .forEach(id => $(id).value = '');

  $('unit').value = 'pcs';
  say('Product saved successfully');
  await refresh();
};
let barcodeStream = null;
let barcodeVideo = null;
let barcodeFrame = null;
let barcodeBusy = false;

function stopBarcodeScanner() {
  if (barcodeFrame) cancelAnimationFrame(barcodeFrame);
  barcodeFrame = null;

  if (barcodeStream) {
    barcodeStream.getTracks().forEach(track => track.stop());
  }

  barcodeStream = null;

  if (barcodeVideo) {
    barcodeVideo.srcObject = null;
    barcodeVideo.remove();
  }

  barcodeVideo = null;
  barcodeBusy = false;

  ['barcodeReader', 'billBarcodeReader'].forEach(id => {
    if ($(id)) $(id).innerHTML = '';
  });
}

async function findProductByBarcode(code) {
  const { data, error } = await db.from('products')
    .select('*')
    .eq('store_id', store)
    .eq('barcode', code)
    .limit(1);

  if (error) throw error;
  return data?.[0] || null;
}

function addScannedProductToCart(p) {
  if (!p) return say('Product not found');

  const existing = cart.find(x => x.product_id === p.id);
  const currentQty = existing ? existing.qty : 0;

  if (currentQty + 1 > Number(p.stock_qty || 0)) {
    return say('Insufficient stock: ' + p.name);
  }

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      product_id: p.id,
      name: p.name,
      qty: 1,
      price: Number(p.selling_price || 0),
      purchase_price: Number(p.cost_price || 0),
      gst: Number(p.gst_percent || 0)
    });
  }

  drawCart();
  say('Added: ' + p.name);
}

async function startBarcodeScanner(target) {
  if (!('BarcodeDetector' in window)) {
    return say('Barcode scanning not supported. Use updated Chrome.');
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    return say('Camera requires HTTPS and permission.');
  }

  stopBarcodeScanner();

  try {
    const detector = new BarcodeDetector({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39']
    });

    barcodeStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });

    const container = $(target);
    barcodeVideo = document.createElement('video');
    barcodeVideo.setAttribute('playsinline', '');
    barcodeVideo.muted = true;
    barcodeVideo.style.width = '100%';
    barcodeVideo.srcObject = barcodeStream;

    container.innerHTML = '';
    container.appendChild(barcodeVideo);

    await barcodeVideo.play();

    const scan = async () => {
      if (!barcodeVideo || !barcodeStream) return;

      try {
        if (!barcodeBusy) {
          barcodeBusy = true;
          const results = await detector.detect(barcodeVideo);
          barcodeBusy = false;

          if (results.length) {
            const code = results[0].rawValue;

if (target === 'barcodeReader') {
  const p = await findProductByBarcode(code);

  if (p) {
    $('pn').value = p.name || '';
    $('barcode').value = p.barcode || code;
    $('category').value = p.category || '';
    $('unit').value = p.unit || 'pcs';
    $('cost').value = p.cost_price ?? '';
    $('price').value = p.selling_price ?? '';
    $('mrp').value = p.mrp ?? '';
    $('gst').value = p.gst_percent ?? '';
    $('stock').value = p.stock_qty ?? '';
    $('minimum').value = p.low_stock_threshold ?? '';
    $('expiry').value = p.expiry_date || '';

    editingProductId = p.id;
    $('addProduct').textContent = 'Update product';
    say('Product found. You can change price and update.');
  } else {
    editingProductId = null;
    $('barcode').value = code;
    $('pn').value = '';
    $('category').value = '';
    $('unit').value = 'pcs';
    $('cost').value = '';
    $('price').value = '';
    $('mrp').value = '';
    $('gst').value = '';
    $('stock').value = '';
    $('minimum').value = '';
    $('expiry').value = '';
    $('addProduct').textContent = 'Save product';
    say('New product. Enter details and save.');
  }

  stopBarcodeScanner();
  return;
}             else {
              const p = await findProductByBarcode(code);

              if (p) {
                addScannedProductToCart(p);
              } else {
                say('Product not found. First save it in Products.');
              }
            }

            stopBarcodeScanner();
            return;
          }
        }
      } catch (e) {
        barcodeBusy = false;
        say('Scanning error: ' + e.message);
      }

      barcodeFrame = requestAnimationFrame(scan);
    };

    say('Camera started. Show product barcode.');
    barcodeFrame = requestAnimationFrame(scan);

  } catch (e) {
    stopBarcodeScanner();
    say('Camera error: ' + (e.message || 'Allow camera permission.'));
  }
}

$('scanBarcode').onclick = () => startBarcodeScanner('barcodeReader');
$('scanBillBarcode').onclick = () => startBarcodeScanner('billBarcodeReader');

$('discount').addEventListener('input', drawCart);
$('billKind').addEventListener('change', drawCart);
// Staff account creation - owner only
$('createStaff').onclick = async () => {
  if (role !== 'owner') {
    $('staffMsg').textContent = 'Only owner can create staff.';
    return;
  }

  const name = $('staffName').value.trim();
  let phone = $('staffPhone').value.replace(/\D/g, '');
  const password = $('staffPassword').value;

  if (phone.length === 10) phone = '+91' + phone;

  if (name.length < 2) {
    $('staffMsg').textContent = 'Enter valid staff name.';
    return;
  }

  if (!/^\+91[6-9]\d{9}$/.test(phone)) {
    $('staffMsg').textContent = 'Enter valid Indian mobile number.';
    return;
  }

  if (password.length < 12) {
    $('staffMsg').textContent = 'Password minimum 12 characters હોવો જોઈએ.';
    return;
  }

  try {
    const { data: { session } } = await db.auth.getSession();
    if (!session) throw new Error('Owner login required.');

    const c = config();
    const response = await fetch(
      c.url.replace(/\/+$/, '') + '/functions/v1/staff-login-',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': c.key,
          'Authorization': 'Bearer ' + session.access_token
        },
        body: JSON.stringify({
          action: 'create_staff',
          name,
          phone,
          password
        })
      }
    );

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error || 'Staff account creation failed.');
    }

    $('staffMsg').textContent = 'Staff account created successfully.';
    $('staffName').value = '';
    $('staffPhone').value = '';
    $('staffPassword').value = '';

  } catch (error) {
    $('staffMsg').textContent = error.message;
  }
};
start();
