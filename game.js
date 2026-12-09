const SIZE = 6;
const initialState = () => ({ cash:5000, day:1, customers:0, selected:'server', structures:[], cables:[], contracts:[], customersActive:[], uptime:100 });
let state = initialState();
const buildingCosts = { server:800, router:350, tower:1200, cable:100 };
const buildingNames = { server:'Server', router:'Router', tower:'Radio Tower', cable:'Cable' };
const mapEl = document.getElementById('map');
const menuEl = document.getElementById('mainMenu');
const gameShell = document.getElementById('gameShell');
const demandTemplates = [
  { name:'Cedar Apartments', need:4, reward:900, customers:18 },
  { name:'Northside Bakery', need:2, reward:650, customers:8 },
  { name:'Pixel Office Park', need:6, reward:1400, customers:32 },
  { name:'Riverside School', need:5, reward:1100, customers:24 },
  { name:'West Medical Clinic', need:4, reward:950, customers:15 },
];

function tileIndex(row,col){ return row * SIZE + col; }
function structureAt(index){ return state.structures.find(s=>s.index===index); }

function buildMap(){
  mapEl.innerHTML='';
  for(let i=0;i<SIZE*SIZE;i++){
    const tile=document.createElement('button');
    const district=['residential','commercial','park','residential','industrial','residential'][(Math.floor(i/SIZE)*2+i%SIZE)%6];
    tile.className=`tile ${district}`; tile.dataset.index=i;
    if([2,8,13,20,27,32].includes(i)) tile.classList.add('demand-cell');
    const art=document.createElement('span'); art.className='city-art'; art.setAttribute('aria-hidden','true');
    art.innerHTML='<i></i><i></i><i></i>'; tile.appendChild(art);
    tile.addEventListener('click',()=>placeAt(i));
    mapEl.appendChild(tile);
  }
  renderStructures();
}

function placeAt(index){
  if(state.selected==='bulldoze'){
    const s=structureAt(index); const cable=state.cables.includes(index);
    if(!s && !cable) return toast('Nothing to remove');
    if(s){ state.cash += Math.round((buildingCosts[s.type]||0)*0.35); state.structures=state.structures.filter(x=>x!==s); }
    state.cables=state.cables.filter(x=>x!==index); toast('Structure removed');
  } else {
    const cost=buildingCosts[state.selected];
    if(state.selected==='cable'){
      if(state.cables.includes(index)) return toast('Cable already placed');
      if(state.cash<cost) return toast('Not enough cash');
      state.cash-=cost; state.cables.push(index);
    } else {
      if(structureAt(index) || state.cables.includes(index)) return toast('Tile is occupied');
      if(state.cash<cost) return toast(`Need $${cost}`);
      state.cash-=cost; state.structures.push({index,type:state.selected,level:1});
    }
  }
  renderStructures(); updateUI();
}

function renderStructures(){
  document.querySelectorAll('.tile').forEach(t=>{ t.querySelectorAll('.structure,.structure-label').forEach(n=>n.remove()); t.classList.remove('covered'); });
  const covered=new Set();
  state.structures.forEach(s=>{
    const tile=mapEl.children[s.index]; if(!tile) return;
    const el=document.createElement('div'); el.className=`structure ${s.type}`; tile.appendChild(el);
    const row=Math.floor(s.index/SIZE), col=s.index%SIZE; const range=s.type==='tower'?2:s.type==='router'||s.type==='server'?1:0;
    for(let r=row-range;r<=row+range;r++) for(let c=col-range;c<=col+range;c++) if(r>=0&&r<SIZE&&c>=0&&c<SIZE&&Math.abs(r-row)+Math.abs(c-col)<=range) covered.add(tileIndex(r,c));
  });
  state.cables.forEach(i=>{ const tile=mapEl.children[i]; if(tile){ const el=document.createElement('div'); el.className='structure cable'; tile.appendChild(el); } });
  covered.forEach(i=>mapEl.children[i]?.classList.add('covered')); updateHealth();
}

function generateContracts(){
  state.contracts=[];
  for(let i=0;i<3;i++){ const t=demandTemplates[(state.day+i-1)%demandTemplates.length]; state.contracts.push({...t,id:`${state.day}-${i}`,completed:false}); }
}
function renderContracts(){
  const el=document.getElementById('contracts'); el.innerHTML='';
  state.contracts.forEach(c=>{
    const card=document.createElement('article'); card.className='contract';
    card.innerHTML=`<div class="contract-top"><h3>${c.name}</h3><span class="reward">+$${c.reward}</span></div><p>Demand: ${c.need}0 Mbps · ${c.customers} homes</p><button ${c.completed?'disabled':''}>${c.completed?'CONNECTED':'ACCEPT CONTRACT'}</button>`;
    card.querySelector('button').addEventListener('click',()=>acceptContract(c)); el.appendChild(card);
  });
  document.getElementById('contractCount').textContent=`${state.contracts.length} offers`;
}
function acceptContract(contract){
  if(contract.completed) return;
  const covered=[...document.querySelectorAll('.tile.covered')].length;
  if(covered<contract.need) return toast(`Need ${contract.need} covered tiles (currently ${covered})`);
  contract.completed=true; state.cash+=contract.reward; state.customers+=contract.customers; state.customersActive.push(contract);
  toast(`Contract accepted: ${contract.name}`); renderContracts(); updateUI();
}
function updateHealth(){
  const capacity=state.structures.filter(s=>s.type==='server').length*20+state.structures.filter(s=>s.type==='tower').length*8;
  const used=state.customersActive.reduce((n,c)=>n+c.need*10,0);
  const health=capacity?Math.max(0,Math.min(100,Math.round((1-Math.max(0,used-capacity)/Math.max(capacity,1))*100))):0;
  state.uptime=health;
  document.getElementById('capacity').textContent=`${capacity} Mbps`; document.getElementById('used').textContent=`${used} Mbps`;
  document.getElementById('healthBar').style.width=`${health}%`; document.getElementById('uptime').textContent=`${health}%`;
}
function updateUI(){
  document.getElementById('cash').textContent=`$${state.cash.toLocaleString()}`;
  document.getElementById('day').textContent=state.day; document.getElementById('customers').textContent=state.customers;
}
function toast(message){ const el=document.getElementById('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),1800); }
function saveGame(showMessage=true){ localStorage.setItem('ispTycoonSave',JSON.stringify(state)); if(showMessage) toast('Game saved'); }
function loadSavedGame(){
  try { const raw=localStorage.getItem('ispTycoonSave'); if(!raw) return false; const saved=JSON.parse(raw); if(!saved||!Array.isArray(saved.structures)) return false; state=Object.assign(initialState(),saved); return true; }
  catch(error){ return false; }
}
function refreshContinueButton(){
  const hasSave=Boolean(localStorage.getItem('ispTycoonSave'));
  const button=document.getElementById('continueBtn'); button.disabled=!hasSave; button.classList.toggle('is-disabled',!hasSave);
  button.innerHTML=hasSave?'CONTINUE <span>↗</span>':'NO SAVE YET <span>—</span>';
}
function showMenu(){ menuEl.classList.remove('menu-hidden'); gameShell.hidden=true; refreshContinueButton(); }
function enterGame(){ menuEl.classList.add('menu-hidden'); gameShell.hidden=false; buildMap(); renderContracts(); updateUI(); renderStructures(); }
function startNewGame(){ state=initialState(); generateContracts(); enterGame(); saveGame(false); toast('Welcome to New Echo City!'); }
function continueGame(){ if(!loadSavedGame()) return toast('No saved game found'); if(!state.contracts.length) generateContracts(); enterGame(); toast('Welcome back!'); }

document.querySelectorAll('.build-item').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.build-item').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); state.selected=btn.dataset.tool;
  document.getElementById('mapStatus').textContent=state.selected==='bulldoze'?'Select a structure to demolish':`Place ${buildingNames[state.selected]||'item'} on the map — $${buildingCosts[state.selected]||0}`;
}));
document.getElementById('saveBtn').addEventListener('click',()=>saveGame(true));
document.getElementById('menuBtn').addEventListener('click',()=>{ saveGame(false); showMenu(); });
document.getElementById('newGameBtn').addEventListener('click',startNewGame);
document.getElementById('continueBtn').addEventListener('click',continueGame);
document.getElementById('endDayBtn').addEventListener('click',()=>{
  const daily=state.customers*7; state.cash+=daily; state.day++; state.selected='server';
  document.querySelectorAll('.build-item').forEach(b=>b.classList.toggle('active',b.dataset.tool==='server'));
  generateContracts(); renderContracts(); updateUI(); saveGame(false); toast(`Day ${state.day} started — +$${daily} income`);
});

buildMap(); refreshContinueButton();
