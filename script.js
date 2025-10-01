// MotoAdmin - client-side app (localStorage)
// Data model stored in localStorage under key motoadmin_store_v2
const DBKEY = 'motoadmin_store_v2';

function loadStore(){ try { return JSON.parse(localStorage.getItem(DBKEY)) || {motos:[]} } catch(e){ return {motos:[]} } }
function saveStore(s){ localStorage.setItem(DBKEY, JSON.stringify(s)); }
let store = loadStore();

// Utils
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const uid = ()=> '_' + Math.random().toString(36).slice(2,9);
const currency = v => (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

// Navigation
$$('.nav-item').forEach(btn=> btn.addEventListener('click', ()=>{
  $$('.nav-item').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  const sec = btn.dataset.section;
  navigateTo(sec);
}));
function navigateTo(sec){ const sections = ['dashboard','motos','cadastrar','compras','vendas','relatorios','config']; sections.forEach(s=>{ const el = document.getElementById('section-'+s); if(el) el.style.display = (s===sec?'block':'none'); }); if(sec==='motos') renderPortfolio(); if(sec==='dashboard') renderCharts(); if(sec==='compras') renderCompras(); if(sec==='vendas') renderVendas(); }
navigateTo('dashboard');

// Clock
function updateClock(){ $('#clock').textContent = new Date().toLocaleTimeString(); }
setInterval(updateClock,1000); updateClock();

// Charts (dummy example using stored data)
let balanceChart = null;
function renderCharts(){
  const ctx = document.getElementById('chartBalance');
  const labels = [...Array(12)].map((_,i)=> new Date(new Date().getFullYear(),i,1).toLocaleString('pt-BR',{month:'short'}));
  // Build simple receitas/despesas from store (group by month)
  const receitas = labels.map(()=>0), despesas = labels.map(()=>0);
  store.motos.forEach(m=>{
    if(m.data_compra){ const d = new Date(m.data_compra); receitas[d.getMonth()] += 0; despesas[d.getMonth()] += Number(m.valor_compra)||0; }
    if(m.vendido && m.data_venda){ const d = new Date(m.data_venda); receitas[d.getMonth()] += Number(m.valor_venda)||0; }
  });
  if(balanceChart) balanceChart.destroy();
  balanceChart = new Chart(ctx, { type:'line', data:{ labels, datasets:[{label:'Receitas', data:receitas, borderWidth:2},{label:'Despesas',data:despesas,borderWidth:2}] }, options:{responsive:true} });
  refreshKPIs();
}

// KPIs and recent list
function refreshKPIs(){
  const motos = store.motos || [];
  const inStock = motos.filter(m=>!m.vendido).length;
  const sales = motos.filter(m=>m.vendido).length;
  const profit = motos.reduce((acc,m)=> m.vendido? acc + ((Number(m.valor_venda)||0) - (Number(m.valor_compra)||0)): acc, 0);
  $('#kpi-stock').textContent = inStock;
  $('#kpi-sales').textContent = sales;
  $('#kpi-profit').textContent = currency(profit);
  const recent = motos.slice().sort((a,b)=> new Date(b.data_compra||0)-new Date(a.data_compra||0)).slice(0,5);
  $('#recentList').innerHTML = recent.map(r=>`<div class="recent-item"><div class="thumb-small"><img src="${r.fotos?.[0]||''}" onerror="this.style.display='none'"/></div><div><strong>${r.marca||''} ${r.modelo||''}</strong><div class="muted small">${r.ano||''}</div></div></div>`).join('');
}

// Portfolio rendering
function renderPortfolio(){
  const grid = $('#portfolioGrid'); grid.innerHTML='';
  const status = $('#filterStatus').value; const brand = $('#filterBrand').value.trim().toLowerCase();
  store.motos.forEach(m=>{
    if(status==='estoque' && m.vendido) return; if(status==='vendida' && !m.vendido) return;
    if(brand && !(m.marca||'').toLowerCase().includes(brand)) return;
    const div = document.createElement('div'); div.className = 'moto-card';
    div.innerHTML = `
      <div class="select-checkbox"><input type="checkbox" data-id="${m.id}"></div>
      <div class="thumb">${m.fotos && m.fotos.length? '<img src="'+m.fotos[0]+'" alt="foto"/>' : '<div class="muted">Sem foto</div>'}</div>
      <div class="meta"><strong>${m.marca||'—'} ${m.modelo||''}</strong><div class="muted">${m.ano||''}</div><div class="muted small">${m.renavam||''}</div></div>
    `;
    div.addEventListener('click', e=>{ if(e.target.tagName==='INPUT') return; openDetails(m.id); });
    grid.appendChild(div);
  });
}

// Filters event listeners
$('#filterStatus').addEventListener('change', renderPortfolio);
$('#filterBrand').addEventListener('input', renderPortfolio);

// Form upload handling (dataURLs)
let stagingFiles = [];
$('#btnPick').addEventListener('click', ()=> $('#fileInput').click());
$('#fileInput').addEventListener('change', ev=>{
  const files = Array.from(ev.target.files);
  files.forEach(file=>{ const reader = new FileReader(); reader.onload = e=>{ stagingFiles.push(e.target.result); renderThumbs(); }; reader.readAsDataURL(file); });
});
function renderThumbs(){ const t = $('#thumbs'); t.innerHTML=''; stagingFiles.forEach((src, idx)=>{ const div = document.createElement('div'); div.className='t'; div.innerHTML = `<img src="${src}" /><button data-idx="${idx}">&times;</button>`; div.querySelector('button').addEventListener('click', ()=>{ stagingFiles.splice(idx,1); renderThumbs(); }); t.appendChild(div); }); }

// Create / Edit moto
$('#formMoto').addEventListener('submit', e=>{
  e.preventDefault();
  const id = $('#motoId').value;
  const moto = {
    id: id || uid(),
    marca: $('#marca').value,
    modelo: $('#modelo').value,
    ano: $('#ano').value,
    cor: $('#cor').value,
    renavam: $('#renavam').value,
    chassi: $('#chassi').value,
    data_compra: $('#data_compra').value,
    valor_compra: $('#valor_compra').value,
    vendedor: $('#vendedor').value,
    descricao: $('#descricao').value,
    fotos: stagingFiles.slice(),
    vendido: false
  };
  if(id){
    const idx = store.motos.findIndex(m=>m.id===id);
    store.motos[idx] = Object.assign(store.motos[idx], moto);
  } else {
    store.motos.push(moto);
  }
  saveStore(store); stagingFiles = []; renderThumbs(); $('#formMoto').reset(); fillEmptyId(); renderPortfolio(); refreshKPIs(); renderCharts(); alert('Moto salva!'); navigateTo('motos');
});

function fillEmptyId(){ $('#motoId').value = ''; }

// Open details modal
function openDetails(id){
  const m = store.motos.find(x=>x.id===id); if(!m) return;
  const root = $('#modalRoot'); root.style.display='block';
  root.innerHTML = `<div class="modal"><div class="box">
    <div style="display:flex;justify-content:space-between;align-items:center"><h3>${m.marca} ${m.modelo}</h3><div><button class="btn" id="editMoto">Editar</button><button class="btn outline" id="markSold">Marcar Vendida</button><button class="btn outline" id="delMoto">Excluir</button></div></div>
    <div style="display:flex;gap:12px;margin-top:12px"><div style="flex:1"><div style="height:300px;background:#f6f6f8;border-radius:8px;overflow:hidden">${m.fotos && m.fotos.length? '<img src="'+m.fotos[0]+'" style="width:100%;height:100%;object-fit:cover"/>' : '<div class="muted">Sem imagens</div>'}</div><div style="display:flex;gap:8px;margin-top:8px">${(m.fotos||[]).map(f=>'<img src="'+f+'" style="width:80px;height:60px;object-fit:cover;border-radius:6px"/>').join('')}</div></div>
    <div style="width:320px"><table class="table"><tbody>
      <tr><td class="muted">Renavam</td><td>${m.renavam||''}</td></tr>
      <tr><td class="muted">Chassi</td><td>${m.chassi||''}</td></tr>
      <tr><td class="muted">Data Compra</td><td>${m.data_compra||''}</td></tr>
      <tr><td class="muted">Valor Compra</td><td>${currency(m.valor_compra||0)}</td></tr>
      <tr><td class="muted">Vendido</td><td>${m.vendido? 'Sim — '+(m.data_venda||'') : 'Não'}</td></tr>
      <tr><td class="muted">Descrição</td><td>${m.descricao||''}</td></tr>
    </tbody></table><div id="sellArea" style="margin-top:8px"></div></div></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn" id="closeModal">Fechar</button></div>
  </div></div>`;
  // events
  $('#closeModal').addEventListener('click', ()=>{ $('#modalRoot').style.display='none'; $('#modalRoot').innerHTML=''; });
  $('#delMoto').addEventListener('click', ()=>{ if(confirm('Excluir moto?')){ store.motos = store.motos.filter(x=>x.id!==m.id); saveStore(store); $('#modalRoot').style.display='none'; renderPortfolio(); refreshKPIs(); alert('Moto excluída'); } });
  $('#editMoto').addEventListener('click', ()=>{ $('#modalRoot').style.display='none'; editMoto(m.id); });
  $('#markSold').addEventListener('click', ()=>{
    const area = $('#sellArea'); area.innerHTML = `Valor Venda: <input id="sellValue" type="number" step="0.01"> Data Venda: <input id="sellDate" type="date"> <button class="btn" id="confirmSell">Confirmar</button>`;
    $('#confirmSell').addEventListener('click', ()=>{
      const v = Number($('#sellValue').value)||0; const d = $('#sellDate').value || new Date().toISOString().slice(0,10);
      m.vendido = true; m.valor_venda = v; m.data_venda = d; saveStore(store); $('#modalRoot').style.display='none'; renderPortfolio(); refreshKPIs(); renderCharts(); alert('Marca como vendida!');
    });
  });
}

// Edit moto: fill form
function editMoto(id){
  const m = store.motos.find(x=>x.id===id); if(!m) return;
  navigateTo('cadastrar');
  $('#motoId').value = m.id; $('#marca').value = m.marca; $('#modelo').value = m.modelo; $('#ano').value = m.ano; $('#cor').value = m.cor; $('#renavam').value = m.renavam; $('#chassi').value = m.chassi; $('#data_compra').value = m.data_compra; $('#valor_compra').value = m.valor_compra; $('#vendedor').value = m.vendedor; $('#descricao').value = m.descricao;
  stagingFiles = (m.fotos||[]).slice(); renderThumbs();
}

// Batch export selected
$('#batchExport').addEventListener('click', ()=>{
  const checked = Array.from(document.querySelectorAll('#portfolioGrid input[type=checkbox]:checked')).map(i=>i.dataset.id);
  const items = store.motos.filter(m=>checked.includes(m.id));
  if(!items.length){ alert('Nenhuma moto selecionada'); return; }
  const csv = toCSV(items);
  downloadFile(csv, 'motos_selecionadas.csv', 'text/csv');
});

function toCSV(items){
  const headers = ['marca','modelo','ano','renavam','chassi','data_compra','valor_compra','vendedor','vendido','data_venda','valor_venda'];
  const lines = [headers.join(',')];
  items.forEach(it=>{ lines.push(headers.map(h=>`"${String(it[h]||'').replace(/"/g,'""')}"`).join(',')); });
  return lines.join('\n');
}

function downloadFile(content, filename, mime){
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
}

// Reports
$('#runReport').addEventListener('click', runReport);
function runReport(){
  const s = $('#reportStart').value; const e = $('#reportEnd').value; const filter = $('#reportFilter').value;
  const rows = store.motos.filter(m=>{
    if(filter==='vendidas' && !m.vendido) return false;
    if(filter==='compradas' && !m.data_compra) return false;
    if(s && m.data_compra && m.data_compra < s) return false;
    if(e && m.data_compra && m.data_compra > e) return false;
    return true;
  });
  const tbody = document.querySelector('#reportTable tbody'); tbody.innerHTML = rows.map(r=>`<tr><td>${r.marca||''} ${r.modelo||''}</td><td>${r.vendido? r.data_venda||r.data_compra:r.data_compra||''}</td><td>${currency(r.valor_compra||0)}</td><td>${r.vendido?currency(r.valor_venda||0):'-'}</td></tr>`).join('');
  const totalSpent = rows.reduce((acc,r)=>acc + (Number(r.valor_compra)||0),0);
  const totalSales = rows.reduce((acc,r)=>acc + (r.vendido? (Number(r.valor_venda)||0):0),0);
  $('#totalSpent').textContent = currency(totalSpent);
  $('#totalSales').textContent = currency(totalSales);
  $('#totalProfit').textContent = currency(totalSales - totalSpent);
}

// Export CSV from report
$('#exportCsv').addEventListener('click', ()=>{
  const rows = document.querySelectorAll('#reportTable tbody tr');
  if(!rows.length){ alert('Gere o relatório primeiro'); return; }
  let csv = 'Moto,Data,ValorCompra,ValorVenda\n';
  rows.forEach(r=>{ const t = r.querySelectorAll('td'); csv += [t[0].textContent, t[1].textContent, t[2].textContent.replace('R$ ','').replace('.','').replace(',','.'), t[3].textContent].join(',') + '\n'; });
  downloadFile(csv, 'relatorio.csv', 'text/csv');
});

// Print report
$('#printReport').addEventListener('click', ()=> window.print());

// Compras and Vendas render (from store)
function renderCompras(){
  const tbody = document.querySelector('#tableCompras tbody'); tbody.innerHTML = store.motos.map(m=>`<tr><td>${m.marca||''} ${m.modelo||''}</td><td>${m.data_compra||''}</td><td>${currency(m.valor_compra||0)}</td><td>${m.vendedor||''}</td></tr>`).join('');
}
function renderVendas(){
  const tbody = document.querySelector('#tableVendas tbody'); tbody.innerHTML = store.motos.filter(m=>m.vendido).map(m=>`<tr><td>${m.marca||''} ${m.modelo||''}</td><td>${m.data_venda||''}</td><td>${currency(m.valor_venda||0)}</td><td>${currency((Number(m.valor_venda)||0) - (Number(m.valor_compra)||0))}</td></tr>`).join('');
}

// Select all checkbox helper
$('#selectAllBtn').addEventListener('click', ()=>{
  const checks = document.querySelectorAll('#portfolioGrid input[type=checkbox]');
  const anyUnchecked = Array.from(checks).some(c=>!c.checked);
  checks.forEach(c=> c.checked = anyUnchecked);
});

// Export/Import JSON
$('#exportJson').addEventListener('click', ()=>{ downloadFile(JSON.stringify(store, null, 2), 'motoadmin_export.json', 'application/json'); });
$('#importBtn').addEventListener('click', ()=>{
  const inp = document.createElement('input'); inp.type='file'; inp.accept='application/json'; inp.onchange = e=>{
    const f = e.target.files[0]; if(!f) return; const reader = new FileReader(); reader.onload = ev=>{ try{ const parsed = JSON.parse(ev.target.result); if(parsed.motos){ store = parsed; saveStore(store); alert('Dados importados'); renderPortfolio(); refreshKPIs(); renderCharts(); } else alert('JSON inválido'); } catch(err){ alert('Erro ao ler JSON'); } }; reader.readAsText(f);
  }; inp.click();
});

// Clear data
$('#clearData').addEventListener('click', ()=>{ if(confirm('Apagar todos os dados?')){ store = {motos:[]}; saveStore(store); renderPortfolio(); refreshKPIs(); renderCharts(); alert('Dados limpos'); } });

// Search realtime (basic)
$('#globalSearch').addEventListener('input', e=>{ const q = e.target.value.toLowerCase(); if(!q) return; const found = store.motos.filter(m=>[m.marca,m.modelo,m.renavam,m.chassi].join(' ').toLowerCase().includes(q)).slice(0,6); console.log('Sugestões:', found.map(f=>f.marca+' '+f.modelo)); });

// Helpers
function downloadPackage(){
  // not used in client; available for dev
}

// Initial render
window.addEventListener('load', ()=>{ renderPortfolio(); refreshKPIs(); renderCharts(); });
