/* OpenStreetMap-based playable city-core replicas for the game's seven cities. */
(function(){
  const mapEl=document.getElementById('map');
  const citySelect=document.getElementById('citySelect');
  const cityHeading=document.getElementById('cityHeading');
  const mapStatus=document.getElementById('mapStatus');
  const CITY={
    prague:{name:'Prague · Old Town & New Town',center:[50.0838,14.4212],bounds:[[50.066,14.394],[50.101,14.449]]},
    madrid:{name:'Madrid · Centro',center:[40.4178,-3.7038],bounds:[[40.399,-3.728],[40.438,-3.678]]},
    london:{name:'London · Westminster & West End',center:[51.5073,-0.1337],bounds:[[51.489,-0.165],[51.526,-0.101]]},
    washington:{name:'Washington D.C. · Downtown & National Mall',center:[38.9007,-77.0323],bounds:[[38.881,-77.061],[38.922,-77.003]]},
    newyork:{name:'New York · Midtown Manhattan',center:[40.7549,-73.9855],bounds:[[40.735,-74.006],[40.775,-73.962]]},
    brasilia:{name:'Brasília · Plano Piloto',center:[-15.7939,-47.8828],bounds:[[-15.817,-47.911],[-15.771,-47.851]]},
    'cape-town':{name:'Cape Town · City Bowl & Foreshore',center:[-33.9217,18.4184],bounds:[[-33.941,18.397],[-33.901,18.447]]}
  };
  const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
  const originalBuildMap=buildMap;
  let streetMap=null, activeCity='', requestToken=0;
  function cityKey(){
    const selected=typeof state!=='undefined'&&state.city?state.city:citySelect?.value;
    return selected&&CITY[selected]?selected:'prague';
  }
  function fallbackLocations(bounds,count){
    const [[south,west],[north,east]]=bounds,locations=[];
    for(let i=0;i<count;i++){
      const row=Math.floor(i/8),col=i%8;
      locations.push([north-(row+.5)*(north-south)/6,west+(col+.5)*(east-west)/8]);
    }
    return locations;
  }
  function setStatus(message){if(mapStatus)mapStatus.textContent=message;}
  function makeLocationButton(tile){
    tile.classList.add('real-house-lot');
    tile.setAttribute('aria-label',`City property ${Number(tile.dataset.index)+1}. Select to buy, rent, or build.`);
    tile.title='OpenStreetMap building plot · Select to buy or rent';
    return L.divIcon({className:'osm-property-marker',html:tile,iconSize:[24,24],iconAnchor:[12,12]});
  }
  function addPropertyMarkers(tiles,locations){
    tiles.forEach((tile,index)=>{
      const point=locations[index]||locations[index%locations.length];
      tile._osmMarker=L.marker(point,{icon:makeLocationButton(tile),keyboard:true,title:`Property ${index+1}`}).addTo(streetMap);
    });
  }
  function polygonCoordinates(geometry){
    if(!Array.isArray(geometry)||geometry.length<4)return null;
    const coords=geometry.map(point=>[Number(point.lon),Number(point.lat)]);
    return coords.every(point=>Number.isFinite(point[0])&&Number.isFinite(point[1]))?coords:null;
  }
  function centroid(points){
    let x=0,y=0;points.slice(0,-1).forEach(point=>{x+=point[0];y+=point[1];});
    const n=Math.max(1,points.length-1);return [y/n,x/n];
  }
  function chooseCityBuildings(elements,bounds,count){
    const [[south,west],[north,east]]=bounds;
    const candidates=elements.filter(item=>item.type==='way'&&item.tags?.building&&Array.isArray(item.geometry))
      .map(item=>({item,coords:polygonCoordinates(item.geometry)})).filter(item=>item.coords)
      .map(entry=>({...entry,center:centroid(entry.coords)}))
      .filter(entry=>entry.center[0]>south&&entry.center[0]<north&&entry.center[1]>west&&entry.center[1]<east)
      .sort((a,b)=>Number(a.item.id)-Number(b.item.id));
    if(!candidates.length)return [];
    // Pick real building footprints evenly over the central-city viewport so the playable lots
    // follow actual buildings instead of painting a regular placement grid over the map.
    const selected=[],used=new Set();
    for(let row=0;row<6;row++)for(let col=0;col<8;col++){
      const targetLat=north-(row+.5)*(north-south)/6,targetLon=west+(col+.5)*(east-west)/8;
      let best=-1,bestScore=Infinity;
      candidates.forEach((candidate,index)=>{
        if(used.has(index))return;
        const latScale=Math.cos(targetLat*Math.PI/180);
        const score=Math.pow((candidate.center[0]-targetLat)*111000,2)+Math.pow((candidate.center[1]-targetLon)*111000*latScale,2);
        if(score<bestScore){bestScore=score;best=index;}
      });
      if(best>=0){used.add(best);selected.push(candidates[best]);}
    }
    return selected.slice(0,count);
  }
  async function loadRealBuildings(city,tiles,bounds,token){
    const [[south,west],[north,east]]=bounds;
    const query=`[out:json][timeout:20];way["building"](${south},${west},${north},${east});out body geom;`;
    for(const endpoint of endpoints){
      try{
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:`data=${encodeURIComponent(query)}`,signal:AbortSignal.timeout(24000)});
        if(!response.ok)continue;
        const data=await response.json();
        if(token!==requestToken||activeCity!==city)return;
        const selected=chooseCityBuildings(data.elements||[],bounds,tiles.length);
        if(!selected.length)continue;
        selected.forEach((building,index)=>{
          const tile=tiles[index],point=building.center;
          tile._osmMarker.setLatLng(point);
          tile._osmMarker.setIcon(makeLocationButton(tile));
          const footprint=L.polygon(building.coords,{color:'#596d56',weight:1,opacity:.8,fillColor:'#f3d795',fillOpacity:.42,interactive:true});
          footprint.bindTooltip(`${building.item.tags.name||building.item.tags['addr:street']||'City building'} · property ${index+1}`,{direction:'top',sticky:true});
          footprint.on('click',()=>placeAt(Number(tile.dataset.index)));
          footprint.addTo(streetMap);
        });
        setStatus(`${city.name} · Real OpenStreetMap buildings loaded. Click a marked building to buy or rent it.`);
        return;
      }catch(error){if(token!==requestToken||activeCity!==city)return;}
    }
    if(token===requestToken&&activeCity===city)setStatus(`${city.name} · OpenStreetMap streets are live. Building footprints could not load; click a marked property to continue.`);
  }
  function buildRealCity(){
    if(!window.L){mapEl.className='map map-fallback';setStatus('The map library did not load. Check your internet connection and reload.');return;}
    const key=cityKey(),city=CITY[key];activeCity=key;const token=++requestToken;
    if(streetMap){streetMap.remove();streetMap=null;}
    // Keep game.js's property indices and click handlers, but position those lots using real OSM buildings.
    originalBuildMap();
    const tiles=[...mapEl.querySelectorAll('.tile')];mapEl.replaceChildren();mapEl.className='map osm-city-map';mapEl.dataset.city=key;
    if(cityHeading)cityHeading.textContent=`${CITY_LABELS?.[key]||city.name.split(' · ')[0]} · REAL CITY MAP`;
    setStatus(`${city.name} · Loading street tiles and real building footprints…`);
    streetMap=L.map(mapEl,{zoomControl:true,attributionControl:true,preferCanvas:true,scrollWheelZoom:true,minZoom:12,maxZoom:19,maxBounds:city.bounds,maxBoundsViscosity:.92}).setView(city.center,14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{minZoom:12,maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',crossOrigin:true}).addTo(streetMap);
    const plate=document.createElement('div');plate.className='osm-city-label';plate.textContent=`${city.name.toUpperCase()} · CITY CORE`;mapEl.appendChild(plate);
    addPropertyMarkers(tiles,fallbackLocations(city.bounds,tiles.length));
    requestAnimationFrame(()=>streetMap?.invalidateSize());setTimeout(()=>streetMap?.invalidateSize(),180);
    loadRealBuildings(city,tiles,city.bounds,token);
  }
  buildMap=buildRealCity;
  // The operating-city selector is validated by game.js. Rebuild only after it accepts the city.
  citySelect?.addEventListener('change',()=>setTimeout(()=>{if(typeof state!=='undefined'&&state.city===citySelect.value)buildRealCity();},0));
  buildRealCity();
})();
