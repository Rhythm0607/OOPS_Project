// Tabs
const tabs = document.querySelectorAll('.tab');
const panels = {
	health: document.getElementById('tab-health'),
	items: document.getElementById('tab-items'),
	orders: document.getElementById('tab-orders')
};

tabs.forEach((t)=>{
	t.addEventListener('click',()=>{
		tabs.forEach(x=>x.classList.remove('active'));
		t.classList.add('active');
		Object.values(panels).forEach(p=>p.classList.add('hidden'));
		const key = t.dataset.tab;
		panels[key].classList.remove('hidden');
	});
});

panels.users = document.getElementById('tab-users');

// Health
async function checkHealth(){
	const r = await fetch('/health');
	document.getElementById('out-health').textContent = JSON.stringify(await r.json(), null, 2);
}
window.checkHealth = checkHealth;

// Items
async function listItems(){
	const r = await fetch('/api/items');
	const data = await r.json();
	const wrap = document.getElementById('items-list');
	wrap.innerHTML = '';
	(data.items||[]).forEach(i=>{
		const el = document.createElement('div');
		el.className = 'card';
		el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
			<div><div><strong>${i.title}</strong></div><div style="opacity:.7">${i.category||'general'}</div></div>
			<div style="text-align:right"><div>$${i.price}</div><div style="opacity:.7">stock: ${i.stockQty}</div></div>
		</div>`;
		wrap.appendChild(el);
	});
}
window.listItems = listItems;

function clearItemFields(){
	document.getElementById('i-id').value = '';
	document.getElementById('i-title').value = '';
	document.getElementById('i-category').value = '';
	document.getElementById('i-price').value = '';
	document.getElementById('i-stock').value = '';
}

async function createItem(){
	const body = collectItemBody(true);
	const r = await fetch('/api/items', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
	document.getElementById('out-items').textContent = JSON.stringify(await r.json(), null, 2);
	clearItemFields();
	listItems();
}
window.createItem = createItem;

async function updateItem(){
	const id = document.getElementById('i-id').value.trim();
	if(!id) return alert('Provide id to update');
	const body = collectItemBody(false);
	const r = await fetch(`/api/items/${id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
	document.getElementById('out-items').textContent = JSON.stringify(await r.json(), null, 2);
	clearItemFields();
	listItems();
}
window.updateItem = updateItem;

async function deleteItem(){
	const id = document.getElementById('i-id').value.trim();
	if(!id) return alert('Provide id to delete');
	const r = await fetch(`/api/items/${id}`, { method:'DELETE' });
	document.getElementById('out-items').textContent = JSON.stringify(await r.json(), null, 2);
	clearItemFields();
	listItems();
}
window.deleteItem = deleteItem;

function collectItemBody(requireAll){
	const title = document.getElementById('i-title').value.trim();
	const category = document.getElementById('i-category').value.trim();
	const price = Number(document.getElementById('i-price').value);
	const stockQty = Number(document.getElementById('i-stock').value);
	const body = {};
	if(requireAll || title) body.title = title;
	if(requireAll || category) body.category = category;
	if(requireAll || !Number.isNaN(price)) body.price = price;
	if(requireAll || !Number.isNaN(stockQty)) body.stockQty = stockQty;
	return body;
}

// Orders
async function listOrders(){
	const r = await fetch('/api/orders');
	const data = await r.json();
	const wrap = document.getElementById('orders-list');
	wrap.innerHTML = '';
	(data.orders||[]).forEach(o=>{
		const el = document.createElement('div');
		el.className = 'card';
		el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
			<div><div><strong>Order #${o.id}</strong></div><div style="opacity:.7">${o.createdAt}</div></div>
			<div style="text-align:right"><div>${o.status}</div><div style="opacity:.7">lines: ${o.lines?.length||0}</div></div>
		</div>`;
		wrap.appendChild(el);
	});
}
window.listOrders = listOrders;

async function createSampleOrder(){
	const r = await fetch('/api/orders', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ lines:[{ itemId:'1', qty:1, unitPrice:9.99 }], payment:{ method:'cod', status:'pending' } }) });
	document.getElementById('out-orders').textContent = JSON.stringify(await r.json(), null, 2);
	listOrders();
}
window.createSampleOrder = createSampleOrder;

// Users
async function listUsers(){
	const r = await fetch('/api/users');
	const data = await r.json();
	const wrap = document.getElementById('users-list');
	wrap.innerHTML = '';
	(data.users||[]).forEach(u=>{
		const el = document.createElement('div');
		el.className = 'card';
		el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
			<div><div><strong>${u.name}</strong></div><div style=\"opacity:.7\">${u.role||'customer'}</div></div>
			<div style="text-align:right"><div>${u.phone || u.email || ''}</div></div>
		</div>`;
		wrap.appendChild(el);
	});
}
window.listUsers = listUsers;

async function addUser(){
	const name = document.getElementById('u-name').value.trim();
	const phone = document.getElementById('u-phone').value.trim();
	if(!name || !phone) return alert('Enter name and phone');
	const r = await fetch('/api/users', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name, phone }) });
	document.getElementById('out-users').textContent = JSON.stringify(await r.json(), null, 2);
	document.getElementById('u-name').value = '';
	document.getElementById('u-phone').value = '';
	listUsers();
}
window.addUser = addUser;

// Init
checkHealth();
listItems();
listOrders();
listUsers();
