const grid = document.getElementById('grid');
const search = document.getElementById('search');
const sort = document.getElementById('sort');
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) logoutBtn.onclick = ()=>{ localStorage.removeItem('auth'); location.href='/login.html'; };

function render(list){
  grid.innerHTML='';
  list.forEach(p=>{
    const el=document.createElement('div');
    el.className='card product';
    el.innerHTML=`
      <img src="${p.img}" alt="${p.name}"/>
      <h3>${p.name}</h3>
      <div class="badges">${p.tags.map(t=>`<span class="badge">${t}</span>`).join('')}</div>
      <div class="price">€ ${p.price.toFixed(2)}</div>
      <div class="actions">
        <button class="ghost" onclick="buy('${p.id}')">Kaufen</button>
      </div>`;
    grid.appendChild(el);
  });
}

function filterSort(){
  const q = (search.value||'').toLowerCase();
  let list = window.PRODUCTS.filter(p=>p.name.toLowerCase().includes(q));
  if (sort.value==='price-asc') list.sort((a,b)=>a.price-b.price);
  else if (sort.value==='price-desc') list.sort((a,b)=>b.price-a.price);
  else if (sort.value==='name') list.sort((a,b)=>a.name.localeCompare(b.name));
  render(list);
}
if (search) search.oninput = filterSort;
if (sort) sort.onchange = filterSort;
render(window.PRODUCTS);

async function buy(id){
  const qty=1;
  const res = await fetch('/api/create-order',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id,qty})
  });
  const data = await res.json();
  if(!res.ok){ alert(data.error||'Fehler beim Start'); return; }
  // Weiterleitungslink zu PayPal
  if (data.approvalUrl){
    location.href = data.approvalUrl; // klassische Weiterleitung (Alternative zu Smart Buttons)
  }else{
    alert('Order erstellt, aber keine approvalUrl – bitte Admin kontaktieren.');
  }
}
