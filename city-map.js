/* Interactive OpenStreetMap buildings with physical-radius network coverage. */
(function(){
  const mapEl=document.getElementById('map');
  const citySelect=document.getElementById('citySelect');
  const statusEl=document.getElementById('mapStatus');
  const CITY={
    prague:{name:'Prague · Old Town',center:[50.0838,14.4212],bounds:[[50.066,14.394],[50.101,14.449]]},
    madrid:{name:'Madrid · Centro',center:[40.4178,-3.7038],bounds:[[40.399,-3.728],[40.438,-3.678]]},
    london:{name:'London · Westminster',center:[51.5073,-0.1337],bounds:[[51.489,-0.165],[51.526,-0.101]]},
    washington:{name:'Washington D.C. · National Mall',center:[38.9007,-77.0323],bounds:[[38.881,-77.061],[38.922,-77.003]]},
    newyork:{name:'New York · Manhattan',center:[40.7549,-73.9855],bounds:[[40.735,-74.006],[40.775,-73.962]]},
    brasilia:{name:'Brasília · Plano Piloto',center:[-15.7939,-47.8828],bounds:[[-15.817,-47.911],[-15.771,-47.851]]},
    'cape-town':{name:'Cape Town · City Bowl',center:[-33.9217,18.4184],bounds:[[-33.941,18.397],[-33.901,18.447]]}
  };
  const OVERPASS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
  const DISTANCE={server:100,router:250,tower:1000,cable:0};
  const legacyBuildMap=buildMap;
  const legacyPlaceAt=placeAt;
  let leafletMap=null,activeCity='',request=0,buildings=[],buildingMarkers=new Map(),rangeLayers=[];
  const style=document.createElement('style');
  style.textContent=`
    #map.osm-city-map{position:relative;display:block;width:100%;height:min(68vh,780px);min-height:440px;max-height:none;aspect-ratio:auto;padding:0;overflow:hidden;border:3px solid #354447;background:#e6e2d4;isolation:isolate;z-index:0}
    #map.osm-city-map .leaflet-container{width:100%;height:100%;font-family:Arial,sans-serif;background:#e6e2d4}
    #map.osm-city-map .leaflet-control-attribution{font-size:10px}
    .osm-real-building-icon{background:transparent!important;border:0!important}
    .osm-real-building{position:relative!important;display:block!important;width:13px!important;height:13px!important;min-width:13px!important;min-height:13px!important;margin:0!important;padding:0!important;border:1px solid #795822!important;border-radius:3px!important;background:#f4d379dd!important;box-shadow:0 1px 3px #14221c99!important;cursor:pointer!important;transform:none!important}
    .osm-real-building:hover{z-index:9999!important;background:#ffe69a!important;box-shadow:0 0 0 2px white,0 1px 5px #14221c!important}
    .osm-real-building.owned-property{border:2px solid #137948!important;background:#78d894!important}
    .osm-real-building.rented-property{border:2px solid #167997!important;background:#82d8e9!important}
    .osm-real-building.covered{outline:2px solid #1fb66b;outline-offset:1px}
    .osm-real-building .structure{position:absolute!important;left:50%!important;top:50%!important;width:7px!important;height:7px!important;min-width:0!important;transform:translate(-50%,-50%)!important;pointer-events:none!important;border:1px solid #13252a!important;border-radius:1px!important;background:#263a47!important;z-index:5!important}
    .osm-real-building .structure.router{border-radius:50%!important;background:#31a875!important}
    .osm-real-building .structure.tower{width:3px!important;height:12px!important;background:#394a50!important}
    .osm-real-building .structure.cable{width:10px!important;height:2px!important;background:#efcd64!important}
    .osm-city-label{position:absolute;z-index:1000;left:10px;top:10px;padding:5px 8px;border:1px solid #39483e;background:#fffdf0ed;color:#27372e;font:900 10px ui-monospace,monospace;letter-spacing:.7px;pointer-events:none}
    .network-range-circle{pointer-events:none!important}
    .real-range-legend{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:5px 0;color:#43524c;font:700 10px/1.3 Arial,sans-serif}
    .real-range-legend span{display:inline-flex;align-items:center;gap:4px}.range-swatch{display:inline-block;width:11px;height:11px;border:2px solid;border-radius:50%}
    @media(max-width:800px){#map.osm-city-map{height:60vh;min-height:350px}.osm-city-label{font-size:8px;left:6px;top:6px}}
  `;
  document.head.appendChild(style);
  function cityKey(){return state.city&&CITY[state.city]?state.city:(citySelect?.value&&CITY[citySelect.value]?citySelect.value:'prague');}
  function showStatus(text){if(statusEl)statusEl.textContent=text;}
  function loadLeaflet(){
    if(window.L)return Promise.resolve();
    if(window.__tycoonLeaflet)return window.__tycoonLeaflet;
    window.__tycoonLeaflet=new Promise((resolve,reject)=>{
      if(!document.querySelector('link[data-tycoon-leaflet]')){const link=document.createElement('link');link.rel='stylesheet';link.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';link.dataset.tycoonLeaflet='1';document.head.appendChild(link);}
      const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.onload=resolve;script.onerror=reject;document.head.appendChild(script);
    });return window.__tycoonLeaflet;
  }
  function closeRing(geometry){if(!Array.isArray(geometry)||geometry.length<4)return null;const ring=geometry.map(point=>[Number(point.lat),Number(point.lon)]);return ring.every(point=>Number.isFinite(point[0])&&Number.isFinite(point[1]))?ring:null;}
  function centroid(ring){let lat=0,lon=0,n=Math.max(1,ring.length-1);for(let i=0;i<n;i++){lat+=ring[i][0];lon+=ring[i][1];}return[lat/n,lon/n];}
  function occupancy(index){const byCity=state.propertyHoldings||{};return byCity[cityKey()]?.[index]||null;}
  function setOccupancy(index,value){state.propertyHoldings||={};state.propertyHoldings[cityKey()]||={};if(value)state.propertyHoldings[cityKey()][index]=value;else delete state.propertyHoldings[cityKey()][index];}
  function toolButton(){return state.selected||'server';}
  function addPropertyControls(){
    const list=document.querySelector('.build-list');if(!list||document.getElementById('realPropertyTool'))return;
    const button=document.createElement('button');button.type='button';button.id='realPropertyTool';button.className='build-item';button.dataset.tool='property';button.innerHTML='<span class="pixel-icon house-icon" aria-hidden="true"></span><div><strong>Buy / Rent Building</strong><small>Own an actual mapped footprint</small></div>';
    button.addEventListener('click',()=>{document.querySelectorAll('.build-item').forEach(item=>item.classList.remove('active'));button.classList.add('active');state.selected='property';showStatus('Click a real building footprint to buy or rent it.');});list.prepend(button);
    const market=document.createElement('section');market.className='real-range-legend';market.id='realRangeLegend';market.innerHTML='<span><i class="range-swatch" style="border-color:#268ad1"></i>Router: 250 m × design range</span><span><i class="range-swatch" style="border-color:#ea8d30"></i>Tower: 1 km</span><span><i class="range-swatch" style="border-color:#25a66a"></i>Server: 100 m</span>';
    list.after(market);
    if(!document.getElementById('propertyMode')){const mode=document.createElement('label');mode.className='real-property-mode';mode.innerHTML='Property purchase <select id="propertyMode"><option value="buy">Buy · $900</option><option value="rent">Rent · $250 + $12/day</option></select>';market.after(mode);}
  }
  function buildingIcon(id){
    const button=document.createElement('button');button.type='button';button.className='tile osm-real-building';button.dataset.index=String(id);button.setAttribute('aria-label',`Mapped OpenStreetMap building ${id+1}. Select to buy, rent, or place network equipment.`);
    const held=occupancy(id);if(held)button.classList.add(held.tenure==='rented'?'rented-property':'owned-property');
    button.title=held?`${held.name||'Mapped building'} · ${held.tenure}`:`OpenStreetMap building · click to ${toolButton()==='property'?'buy or rent':'select'}`;
    button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();placeAt(id);});
    const icon=L.divIcon({className:'osm-real-building-icon',html:button,iconSize:[13,13],iconAnchor:[6,6]});return{button,icon};
  }
  function clearRanges(){rangeLayers.forEach(layer=>layer.remove());rangeLayers=[];}
  function radiusFor(structure){const base=DISTANCE[structure.type]||0;return structure.type==='router'?base*Math.max(1,Number(structure.range)||1):base;}
  function renderRealStructures(){
    if(!leafletMap||!buildings.length)return;
    clearRanges();
    buildings.forEach(building=>{const held=occupancy(building.index),view=buildingMarkers.get(building.index);if(view){view.button.classList.toggle('owned-property',Boolean(held&&held.tenure==='owned'));view.button.classList.toggle('rented-property',Boolean(held&&held.tenure==='rented'));view.button.classList.remove('covered');view.button.replaceChildren();}});
    const structures=state.structures||[],active=[];
    structures.forEach(structure=>{const building=buildings[Number(structure.index)];if(!building)return;const radius=radiusFor(structure);if(!radius)return;const color=structure.type==='tower'?'#ea8d30':structure.type==='router'?'#268ad1':'#25a66a';const circle=L.circle(building.center,{radius,color,weight:2,opacity:.9,fillColor:color,fillOpacity:.11,className:'network-range-circle',interactive:false}).addTo(leafletMap);circle.bindTooltip(`${structure.type==='tower'?'Tower':structure.type==='router'?'Router':'Server'} coverage · ${radius>=1000?`${(radius/1000).toFixed(radius%1000?1:0)} km`:`${radius} m`}`,{sticky:true});rangeLayers.push(circle);active.push({building,radius});const marker=buildingMarkers.get(Number(structure.index));if(marker){const iconView=buildingIcon(Number(structure.index));iconView.button.classList.add('has-equipment');const glyph=document.createElement('span');glyph.className=`structure ${structure.type}`;iconView.button.appendChild(glyph);marker.setIcon(iconView.icon);buildingMarkers.set(Number(structure.index),{...marker._tycoonRef,button:iconView.button,marker});}});
    active.forEach(({building,radius})=>buildings.forEach(target=>{const view=buildingMarkers.get(target.index);if(view&&leafletMap.distance(building.center,target.center)<=radius)view.button.classList.add('covered');}));
    (state.cables||[]).forEach(index=>{const view=buildingMarkers.get(Number(index));if(view){const glyph=document.createElement('span');glyph.className='structure cable';view.button.appendChild(glyph);}});
    if(typeof updateHealth==='function')updateHealth();
  }
  function updatePropertyBadge(){const h=state.propertyHoldings?.[cityKey()]||{},values=Object.values(h),owned=values.filter(x=>x.tenure==='owned').length,rented=values.filter(x=>x.tenure==='rented').length;let badge=document.getElementById('realPropertyCount');if(!badge){badge=document.createElement('span');badge.id='realPropertyCount';badge.className='property-count';document.getElementById('realRangeLegend')?.appendChild(badge);}badge.textContent=`${owned} owned · ${rented} rented`;}
  window.renderStructures=renderRealStructures;
  window.buildMap=async function(){await buildRealMap();};
  window.placeAt=function(index){
    index=Number(index);const building=buildings[index];if(!building)return showStatus('This mapped building has not loaded yet.');
    const held=occupancy(index),tool=toolButton();
    if(tool==='property'||tool==='house'){
      if(held)return showStatus('You already own or rent this building.');
      const mode=document.getElementById('propertyMode')?.value||'buy',price=mode==='rent'?250:900;
      if(state.cash<price){toast?.(`Not enough cash: property costs $${price}`);return;}
      state.cash-=price;setOccupancy(index,{tenure:mode==='rent'?'rented':'owned',name:building.name||`Building ${index+1}`,rentPerDay:12,osmId:building.osmId});
      if(mode==='rent')state.rentedProperties=(state.rentedProperties||[]).concat([{city:cityKey(),index,perDay:12}]);
      renderRealStructures();updatePropertyBadge();updateUI();saveGame(false);toast?.(mode==='rent'?'Building rented · $12 daily':'Mapped building purchased');return;
    }
    if(tool==='bulldoze'&&held){setOccupancy(index,null);state.rentedProperties=(state.rentedProperties||[]).filter(item=>!(item.city===cityKey()&&item.index===index));if(held.tenure==='owned')state.cash+=Math.round(900*.35);renderRealStructures();updatePropertyBadge();updateUI();saveGame(false);toast?.(held.tenure==='rented'?'Lease ended':'Property sold for partial refund');return;}
    if(['server','router','tower','cable'].includes(tool)&&!held){toast?.('Buy or rent this real building before placing equipment.');return;}
    legacyPlaceAt(index);renderRealStructures();updatePropertyBadge();
  };
  async function buildRealMap(){
    addPropertyControls();const key=cityKey(),city=CITY[key],ticket=++request;activeCity=key;buildings=[];buildingMarkers.clear();clearRanges();
    mapEl.replaceChildren();mapEl.className='map osm-city-map';mapEl.dataset.city=key;
    if(leafletMap){leafletMap.remove();leafletMap=null;}
    const heading=document.getElementById('cityHeading');if(heading)heading.textContent=`${city.name.toUpperCase()} · NETWORK`;
    showStatus(`Loading mapped buildings and street data for ${city.name}…`);
    try{await loadLeaflet();}catch(error){if(ticket===request){showStatus('The map could not load. Check your internet connection and reload.');}return;}
    if(ticket!==request)return;
    leafletMap=L.map(mapEl,{zoomControl:true,attributionControl:true,preferCanvas:true,minZoom:12,maxZoom:20,maxBounds:city.bounds,maxBoundsViscosity:.95}).setView(city.center,16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'}).addTo(leafletMap);
    const label=document.createElement('div');label.className='osm-city-label';label.textContent=`${city.name.toUpperCase()} · REAL STREETS & BUILDINGS`;mapEl.appendChild(label);
    const [[south,west],[north,east]]=city.bounds,query=`[out:json][timeout:35];way["building"](${south},${west},${north},${east});out body geom;`;
    for(const endpoint of OVERPASS){try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:`data=${encodeURIComponent(query)}`,signal:AbortSignal.timeout(38000)});if(!response.ok)continue;const data=await response.json();if(ticket!==request)return;
      const ways=(data.elements||[]).filter(item=>item.type==='way'&&item.tags?.building).map(item=>({item,ring:closeRing(item.geometry)})).filter(item=>item.ring).sort((a,b)=>Number(a.item.id)-Number(b.item.id));
      ways.forEach(({item,ring},index)=>{const center=centroid(ring),name=item.tags.name||item.tags['addr:street']||`Mapped building ${index+1}`,view=buildingIcon(index),marker=L.marker(center,{icon:view.icon,title:name,keyboard:true,zIndexOffset:100}).addTo(leafletMap);const footprint=L.polygon(ring,{color:'#455c49',weight:1,opacity:.85,fillColor:'#d9c897',fillOpacity:.12,interactive:true}).addTo(leafletMap);footprint.bindTooltip(name,{sticky:true});footprint.on('click',()=>placeAt(index));marker.on('click',()=>placeAt(index));buildings.push({index,osmId:item.id,center,ring,name,tags:item.tags});buildingMarkers.set(index,{marker,button:view.button});});
      if(!ways.length)continue;
      renderRealStructures();updatePropertyBadge();showStatus(`${city.name} · ${ways.length.toLocaleString()} mapped buildings. Click a footprint to buy/rent; equipment coverage uses real metre distances. OSM may omit unmapped buildings.`);requestAnimationFrame(()=>leafletMap?.invalidateSize());return;
    }catch(error){if(ticket!==request)return;}}
    if(ticket===request){showStatus(`${city.name} · Real streets are shown, but building data is temporarily unavailable. No placement grid is used; retry later.`);requestAnimationFrame(()=>leafletMap?.invalidateSize());}
  }
  legacyBuildMap();
  buildRealMap();
  citySelect?.addEventListener('change',()=>setTimeout(()=>{if(citySelect.value===state.city||!state.city)buildRealMap();},0));
  document.getElementById('endDayBtn')?.addEventListener('click',()=>setTimeout(()=>{const rent=Object.values(state.propertyHoldings||{}).flatMap(Object.values).filter(item=>item.tenure==='rented').reduce((sum,item)=>sum+(item.rentPerDay||12),0);state.cash-=rent;if(rent){updateUI();saveGame(false);toast?.(`Paid $${rent} property rent`);}},0));
  window.addEventListener('resize',()=>leafletMap?.invalidateSize());
})();
