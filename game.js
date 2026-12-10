const SIZE = 12;
const initialState = () => ({
  cash:5000, day:1, customers:0, selected:'house', houses:[], structures:[], cables:[], contracts:[],
  customersActive:[], uptime:100,
  routerDesigns:[{id:'standard-router',name:'Home Router',range:1,cost:350}], activeRouterId:'standard-router',
  packages:[{id:'starter-wifi',name:'Starter Wi-Fi',monthly:19,addon:'None'},{id:'family-fiber',name:'Family Fiber',monthly:39,addon:'None'}]
});
let state=initialState();
const baseCosts={house:900,server:800,router:350,tower:1200,cable:100};
const buildingNames={house:'Property',server:'Server Rack',router:'Custom Router',tower:'5G Tower',cable:'Fiber Cable'};
const mapEl=document.getElementById('map');
const menuEl=document.getElementById('mainMenu');
const gameShell=document.getElementById('gameShell');
const demandTemplates=[
  {name:'Cedar Apartments',need:4,reward:900,customers:18},
  {name:'Northside Bakery',need:2,reward:650,customers:8},
  {name:'Pixel Office Park',need:6,reward:1400,customers:32},
  {name:'Riverside School',need:5,reward:1100,customers:24},
  {name:'West Medical Clinic',need:4,reward:950,customers:15}
];
function tileIndex(row,col){return row*SIZE+col;}
function structureAt(index){return state.structures.find(s=>s.index===index);}
function ownsHouse(index){return state.houses.includes(index);}
function activeRouter(){return state.routerDesigns.find(r=>r.id===state.activeRouterId)||state.routerDesigns[0]||{id:'standard-router',name:'Home Router',range:1,cost:350};}
function selectedCost(){return state.selected==='router'?activeRouter().cost:(baseCosts[state.selected]||0);}
function buildMap(){
  mapEl.innerHTML='';
  for(let i=0;i<48;i++){
    const tile=document.createElement('button');tile.type='button';tile.className='tile';tile.dataset.index=i;
    if([5,12,19,26,34,41].includes(i))tile.classList.add('demand-cell');
    const art=document.createElement('span');art.className='city-art';art.setAttribute('aria-hidden','true');art.innerHTML='<i></i><i></i><i></i>';tile.appendChild(art);
    tile.addEventListener('click',()=>placeAt(i));mapEl.appendChild(tile);
  }
  renderStructures();
}
function placeAt(index){
  if(state.selected==='bulldoze'){
    const structure=structureAt(index),hasCable=state.cables.includes(index),hasHouse=ownsHouse(index);
    if(structure){state.cash+=Math.round((structure.cost||baseCosts[structure.type]||0)*.35);state.structures=state.structures.filter(item=>item!==structure);toast('Equipment removed — house kept');}
    else if(hasCable){state.cables=state.cables.filter(item=>item!==index);toast('Cable removed');}
    else if(hasHouse){state.houses=state.houses.filter(item=>item!==index);state.cash+=Math.round(baseCosts.house*.35);toast('House sold for a partial refund');}
    else return toast('Nothing to remove');
  }else if(state.selected==='house'){
    if(ownsHouse(index))return toast('You already own this property');
    if(structureAt(index)||state.cables.includes(index))return toast('Clear this lot before buying it');
    if(state.cash<baseCosts.house)return toast(`Need $${baseCosts.house} to buy this house`);
    state.cash-=baseCosts.house;state.houses.push(index);toast('Property purchased — place a server here');
  }else{
    const cost=selectedCost();
    if(state.selected==='server'&&!ownsHouse(index))return toast('Buy this house first to install a server');
    if(structureAt(index)||state.cables.includes(index))return toast('This lot already has equipment');
    if(state.selected==='cable'){
      if(state.cash<cost)return toast('Not enough cash');
      state.cash-=cost;state.cables.push(index);
    }else{
      if(state.cash<cost)return toast(`Need $${cost}`);
      state.cash-=cost;
      const structure={index,type:state.selected,level:1,cost};
      if(state.selected==='router'){const router=activeRouter();structure.routerId=router.id;structure.customName=router.name;structure.range=router.range;}
      state.structures.push(structure);
    }
  }
  renderStructures();updateUI();saveGame(false);
}
function renderStructures(){
  mapEl.querySelectorAll('.tile').forEach(tile=>{tile.querySelectorAll('.structure,.owned-house-marker').forEach(node=>node.remove());tile.classList.remove('covered','owned-property');});
  state.houses.forEach(index=>{const tile=mapEl.querySelector(`.tile[data-index="${index}"]`);if(!tile)return;tile.classList.add('owned-property');const home=document.createElement('span');home.className='owned-house-marker';home.setAttribute('aria-label','Owned house');home.title='Your property';tile.appendChild(home);});
  const covered=new Set();
  state.structures.forEach(structure=>{
    const tile=mapEl.querySelector(`.tile[data-index="${structure.index}"]`);if(!tile)return;
    const sprite=document.createElement('div');sprite.className=`structure ${structure.type}`;sprite.setAttribute('aria-hidden','true');if(structure.customName)sprite.title=structure.customName;tile.appendChild(sprite);
    const row=Math.floor(structure.index/SIZE),col=structure.index%SIZE;
    const range=structure.type==='tower'?2:structure.type==='router'?(structure.range||1):structure.type==='server'?1:0;
    for(let r=row-range;r<=row+range;r++)for(let c=col-range;c<=col+range;c++)if(r>=0&&r<SIZE&&c>=0&&c<SIZE&&Math.abs(r-row)+Math.abs(c-col)<=range)covered.add(tileIndex(r,c));
  });
  state.cables.forEach(index=>{const tile=mapEl.querySelector(`.tile[data-index="${index}"]`);if(tile){const sprite=document.createElement('div');sprite.className='structure cable';sprite.setAttribute('aria-hidden','true');tile.appendChild(sprite);}});
  covered.forEach(index=>mapEl.querySelector(`.tile[data-index="${index}"]`)?.classList.add('covered'));
  updateHealth();updatePropertyCount();
}
function generateContracts(){state.contracts=[];for(let i=0;i<3;i++){const template=demandTemplates[(state.day+i-1)%demandTemplates.length];state.contracts.push({...template,id:`${state.day}-${i}`,completed:false});}}
function renderContracts(){
  const container=document.getElementById('contracts');container.replaceChildren();
  state.contracts.forEach(contract=>{
    const card=document.createElement('article');card.className='contract';
    const top=document.createElement('div');top.className='contract-top';const title=document.createElement('h3');title.textContent=contract.name;const reward=document.createElement('span');reward.className='reward';reward.textContent=`+$${contract.reward}`;top.append(title,reward);
    const details=document.createElement('p');details.textContent=`Demand: ${contract.need*10} Mbps · ${contract.customers} homes`;
    const packageLabel=document.createElement('label');packageLabel.className='contract-package-label';packageLabel.textContent='Wi-Fi plan';
    const select=document.createElement('select');select.className='contract-package';select.setAttribute('aria-label',`Wi-Fi package for ${contract.name}`);
    state.packages.forEach(pkg=>{const option=document.createElement('option');option.value=pkg.id;option.textContent=`${pkg.name} · $${pkg.monthly}/mo`;select.appendChild(option);});
    if(contract.packageId)select.value=contract.packageId;select.disabled=contract.completed;select.addEventListener('change',()=>{contract.packageId=select.value;saveGame(false);});packageLabel.appendChild(select);
    const button=document.createElement('button');button.disabled=contract.completed;button.textContent=contract.completed?'CONNECTED':'ACCEPT CONTRACT';button.addEventListener('click',()=>{contract.packageId=select.value;acceptContract(contract);});
    card.append(top,details,packageLabel,button);container.appendChild(card);
  });
  document.getElementById('contractCount').textContent=`${state.contracts.length} offers`;
}
function acceptContract(contract){
  if(contract.completed)return;
  const covered=mapEl.querySelectorAll('.tile.covered').length;
  if(covered<contract.need)return toast(`Need ${contract.need} covered lots (currently ${covered})`);
  contract.completed=true;contract.packageId=contract.packageId||state.packages[0]?.id;
  state.cash+=contract.reward;state.customers+=contract.customers;state.customersActive.push({...contract});
  toast(`Contract accepted: ${contract.name}`);renderContracts();updateUI();saveGame(false);
}
function updateHealth(){
  const capacity=state.structures.filter(s=>s.type==='server').length*20+state.structures.filter(s=>s.type==='tower').length*8;
  const used=state.customersActive.reduce((total,c)=>total+c.need*10,0);
  const health=capacity?Math.max(0,Math.min(100,Math.round((1-Math.max(0,used-capacity)/Math.max(capacity,1))*100))):0;
  state.uptime=health;document.getElementById('capacity').textContent=`${capacity} Mbps`;document.getElementById('used').textContent=`${used} Mbps`;document.getElementById('healthBar').style.width=`${health}%`;document.getElementById('uptime').textContent=`${health}%`;
}
function updatePropertyCount(){const count=document.getElementById('propertyCount');if(count)count.textContent=`${state.houses.length} owned`}
function updateUI(){document.getElementById('cash').textContent=`$${state.cash.toLocaleString()}`;document.getElementById('day').textContent=state.day;document.getElementById('customers').textContent=state.customers;updatePropertyCount();}
function toast(message){const element=document.getElementById('toast');element.textContent=message;element.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>element.classList.remove('show'),2100);}
function saveGame(showMessage=true){try{localStorage.setItem('ispTycoonSave',JSON.stringify(state));if(showMessage)toast('Game saved');}catch(error){if(showMessage)toast('Browser could not save this game');}}
function loadSavedGame(){try{const raw=localStorage.getItem('ispTycoonSave');if(!raw)return false;const saved=JSON.parse(raw);if(!saved||!Array.isArray(saved.structures))return false;state=Object.assign(initialState(),saved);if(!Array.isArray(state.houses))state.houses=[];if(!Array.isArray(state.routerDesigns))state.routerDesigns=initialState().routerDesigns;if(!Array.isArray(state.packages))state.packages=initialState().packages;return true;}catch(error){return false;}}
function refreshContinueButton(){const button=document.getElementById('continueBtn');try{const hasSave=Boolean(localStorage.getItem('ispTycoonSave'));button.disabled=!hasSave;button.classList.toggle('is-disabled',!hasSave);button.innerHTML=hasSave?'CONTINUE <span>↗</span>':'NO SAVE YET <span>—</span>';}catch(error){button.disabled=true;}}
function renderDesignTools(){
  const routerSelect=document.getElementById('routerDesignSelect');if(!routerSelect)return;routerSelect.replaceChildren();
  state.routerDesigns.forEach(router=>{const option=document.createElement('option');option.value=router.id;option.textContent=`${router.name} · range ${router.range} · $${router.cost}`;routerSelect.appendChild(option);});
  if(state.routerDesigns.some(router=>router.id===state.activeRouterId))routerSelect.value=state.activeRouterId;else state.activeRouterId=state.routerDesigns[0]?.id;
  const packageList=document.getElementById('packageList');if(packageList){packageList.replaceChildren();state.packages.forEach(pkg=>{const item=document.createElement('div');item.className='custom-list-item';const name=document.createElement('strong');name.textContent=pkg.name;const info=document.createElement('small');info.textContent=`$${pkg.monthly}/month · ${pkg.addon||'No add-on'}`;item.append(name,info);packageList.appendChild(item);});}
  updateBuildLabels();
}
function updateBuildLabels(){const router=activeRouter();const button=document.querySelector('[data-tool="router"]');if(button){button.querySelector('strong').textContent=router.name;button.querySelector('small').textContent=`$${router.cost} · Range ${router.range}`;}}
function enterGame(){menuEl.classList.add('menu-hidden');gameShell.hidden=false;buildMap();renderContracts();renderDesignTools();updateUI();renderStructures();}
function startNewGame(){state=initialState();generateContracts();enterGame();saveGame(false);toast('Welcome to your new network! Buy a house to install your first server.');}
function continueGame(){if(!loadSavedGame())return toast('No saved game found');if(!state.contracts.length)generateContracts();enterGame();toast('Welcome back!');}
document.querySelectorAll('.build-item').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.build-item').forEach(item=>item.classList.remove('active'));button.classList.add('active');state.selected=button.dataset.tool;document.getElementById('mapStatus').textContent=state.selected==='bulldoze'?'Select equipment or a property to sell':state.selected==='house'?`Choose a home to purchase — $${baseCosts.house}`:state.selected==='server'?'Server racks can only be installed in a house you own':`Place ${state.selected==='router'?activeRouter().name:buildingNames[state.selected]} on a city parcel — $${selectedCost()}`;}));
document.getElementById('routerDesignForm')?.addEventListener('submit',event=>{event.preventDefault();const name=document.getElementById('routerName').value.trim(),range=Number(document.getElementById('routerRange').value),cost=Number(document.getElementById('routerCost').value);if(!name||name.length>24||!Number.isFinite(cost)||cost<100||cost>5000)return toast('Enter a router name and a cost from $100 to $5,000');const router={id:`router-${Date.now()}`,name,range,cost};state.routerDesigns.push(router);state.activeRouterId=router.id;document.getElementById('routerName').value='';renderDesignTools();saveGame(false);toast(`${name} design saved`);});
document.getElementById('routerDesignSelect')?.addEventListener('change',event=>{state.activeRouterId=event.target.value;renderDesignTools();saveGame(false);});
document.getElementById('packageForm')?.addEventListener('submit',event=>{event.preventDefault();const name=document.getElementById('packageName').value.trim(),monthly=Number(document.getElementById('packagePrice').value),addon=document.getElementById('packageAddon').value;if(!name||name.length>28||!Number.isFinite(monthly)||monthly<5||monthly>200)return toast('Enter a package name and price from $5 to $200');state.packages.push({id:`package-${Date.now()}`,name,monthly,addon});document.getElementById('packageName').value='';renderDesignTools();renderContracts();saveGame(false);toast(`${name} package created`);});
document.getElementById('saveBtn')?.addEventListener('click',()=>saveGame(true));
document.getElementById('menuBtn')?.addEventListener('click',()=>{saveGame(false);menuEl.classList.remove('menu-hidden');gameShell.hidden=true;refreshContinueButton();});
document.getElementById('newGameBtn')?.addEventListener('click',startNewGame);
document.getElementById('continueBtn')?.addEventListener('click',continueGame);
document.getElementById('endDayBtn')?.addEventListener('click',()=>{const packageIncome=state.customersActive.reduce((total,contract)=>{const pkg=state.packages.find(item=>item.id===contract.packageId);return total+(pkg?pkg.monthly*contract.customers/30:0);},0);const daily=Math.round(state.customers*7+packageIncome);state.cash+=daily;state.day++;state.selected='house';document.querySelectorAll('.build-item').forEach(button=>button.classList.toggle('active',button.dataset.tool==='house'));generateContracts();renderContracts();updateUI();saveGame(false);toast(`Day ${state.day} started — +$${daily} income`);});
buildMap();refreshContinueButton();renderDesignTools();
