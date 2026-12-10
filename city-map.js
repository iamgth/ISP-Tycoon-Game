/* OpenStreetMap city-centre maps with every building footprint returned by the mapped-data query. */
(function(){
  const mapEl=document.getElementById('map'),citySelect=document.getElementById('citySelect');
  const cities={prague:{name:'Prague · Old Town',center:[50.0838,14.4212],bounds:[[50.066,14.394],[50.101,14.449]]},madrid:{name:'Madrid · Centro',center:[40.4178,-3.7038],bounds:[[40.399,-3.728],[40.438,-3.678]]},london:{name:'London · Westminster',center:[51.5073,-0.1337],bounds:[[51.489,-0.165],[51.526,-0.101]]},washington:{name:'Washington D.C. · National Mall',center:[38.9007,-77.0323],bounds:[[38.881,-77.061],[38.922,-77.003]]},newyork:{name:'New York · Manhattan',center:[40.7549,-73.9855],bounds:[[40.735,-74.006],[40.775,-73.962]]},brasilia:{name:'Brasília · Plano Piloto',center:[-15.7939,-47.8828],bounds:[[-15.817,-47.911],[-15.771,-47.851]]},'cape-town':{name:'Cape Town · City Bowl',center:[-33.9217,18.4184],bounds:[[-33.941,18.397],[-33.901,18.447]]}};
  const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];let streetMap=null,activeKey='',token=0;
  const oldBuildMap=buildMap;
  function coords(geometry){if(!Array.isArray(geometry)||geometry.length<4)return null;const result=geometry.map(point=>[Number(point.lat),Number(point.lon)]);return result.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]))?result:null;}
  function centre(ring){let lat=0,lon=0,n=Math.max(1,ring.length-1);for(let i=0;i<n;i++){lat+=ring[i][0];lon+=ring[i][1];}return[lat/n,lon/n];}
  function icon(tile,owned=false){return L.divIcon({className:'osm-property-marker',html:tile,iconSize:owned?[21,21]:[10,10],iconAnchor:owned?[10,10]:[5,5]});}
  function makeTile(index,point,label){const tile=document.createElement('button');tile.type='button';tile.className='tile real-house-lot';tile.dataset.index=index;tile.dataset.lat=point[0];tile.dataset.lon=point[1];tile.setAttribute('aria-label',label||`Mapped building ${index+1}`);tile.title=label||`OpenStreetMap building ${index+1} · select to buy or rent`;tile.addEventListener('click',event=>{event.stopPropagation();placeAt(index);});return tile;}
  function createMap(){
    const key=state.city in cities?state.city:'prague',city=cities[key];activeKey=key;const thisToken=++token;
    if(streetMap){streetMap.remove();streetMap=null;}
    oldBuildMap();const fallback=[...mapEl.querySelectorAll('.tile')];mapEl.replaceChildren();mapEl.className='map osm-city-map';mapEl.dataset.city=key;
    streetMap=L.map(mapEl,{zoomControl:true,attributionControl:true,preferCanvas:true,minZoom:12,maxZoom:19,maxBounds:city.bounds,maxBoundsViscosity:.95}).setView(city.center,14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'}).addTo(streetMap);
    const info=document.createElement('div');info.className='osm-city-label';info.textContent=`${city.name.toUpperCase()} · CITY CORE`;mapEl.appendChild(info);
    document.getElementById('cityHeading').textContent=`${city.name.toUpperCase()} NETWORK`;
    document.getElementById('mapStatus').textContent=`Loading mapped buildings in ${city.name}…`;
    const [[south,west],[north,east]]=city.bounds;
    const query=`[out:json][timeout:25];way["building"](${south},${west},${north},${east});out body geom;`;
    let loaded=false;
    for(const endpoint of endpoints){
      try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:`data=${encodeURIComponent(query)}`,signal:AbortSignal.timeout(28000)});if(!response.ok)continue;const data=await response.json();if(thisToken!==token||state.city!==key)return;
        const buildings=(data.elements||[]).filter(item=>item.type==='way'&&item.tags?.building).map(item=>({item,ring:coords(item.geometry)})).filter(b=>b.ring).sort((a,b)=>a.item.id-b.item.id);
        if(!buildings.length)continue;
        fallback.forEach(tile=>tile.remove());
        buildings.forEach(({item,ring},index)=>{const point=centre(ring),label=item.tags.name||item.tags['addr:street']||`Mapped building ${index+1}`;const tile=makeTile(index,point,label);const marker=L.marker(point,{icon:icon(tile),keyboard:true,zIndexOffset:100}).addTo(streetMap);tile._marker=marker;const footprint=L.polygon(ring,{color:'#596d56',weight:1,opacity:.75,fillColor:'#d8c99a',fillOpacity:.18,interactive:true});footprint.on('click',()=>placeAt(index));footprint.bindTooltip(label,{sticky:true});footprint.addTo(streetMap);});
        renderStructures();document.getElementById('mapStatus').textContent=`${city.name} · ${buildings.length.toLocaleString()} mapped buildings loaded. Select a building to buy or rent.`;loaded=true;break;
      }catch(error){if(thisToken!==token||state.city!==key)return;}
    }
    if(!loaded&&thisToken===token){fallback.forEach((tile,index)=>{const r=Math.floor(index/8),c=index%8,point=[north-(r+.5)*(north-south)/6,west+(c+.5)*(east-west)/8];tile.dataset.lat=point[0];tile.dataset.lon=point[1];tile.classList.add('real-house-lot');tile.title=`Available mapped city location ${index+1}`;L.marker(point,{icon:icon(tile),keyboard:true}).addTo(streetMap);});renderStructures();document.getElementById('mapStatus').textContent=`${city.name} · Building data is temporarily unavailable; sample locations remain playable.`;}
    requestAnimationFrame(()=>streetMap?.invalidateSize());setTimeout(()=>streetMap?.invalidateSize(),180);
  }
  buildMap=createMap;
  citySelect.addEventListener('change',()=>setTimeout(()=>{if(state.city===citySelect.value)createMap();},0));
  createMap();
})();
