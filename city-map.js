/* Interactive OpenStreetMap basemap with buildable service blocks for real cities. */
(function(){
  const SIZE=12;
  const mapEl=document.getElementById('map');
  const citySelect=document.getElementById('citySelect');
  const places={
    manhattan:{name:'New York · Manhattan',center:[40.7484,-73.9857],zoom:13},
    london:{name:'London · Westminster',center:[51.5072,-0.1276],zoom:13},
    paris:{name:'Paris · Centre',center:[48.8566,2.3522],zoom:13},
    tokyo:{name:'Tokyo · Chiyoda',center:[35.6762,139.6503],zoom:13}
  };
  let streetMap=null,blocks=[];

  function districtFor(row,col){
    if(row<3&&col<4)return ['NORTH RESIDENTIAL','residential'];
    if(row<4&&col>=4&&col<8)return ['OLD TOWN','civic'];
    if(row>=3&&row<8&&col>=3&&col<9)return ['CITY CENTRE','downtown'];
    if(col>=9&&row<6)return ['RIVER MARKET','commercial'];
    if(col>=9&&row>=6)return ['EAST DOCKS','waterfront'];
    if(row>=8&&col<4)return ['SOUTH GARDENS','park'];
    if(col<3&&row>=4&&row<9)return ['WEST WORKS','industrial'];
    if(row>=8&&col>=4&&col<9)return ['UNIVERSITY','civic'];
    return ['NEIGHBORHOOD','residential'];
  }
  function mapBounds(center){
    const latSpan=.038;
    const lngSpan=.045/Math.cos(center[0]*Math.PI/180);
    return [[center[0]+latSpan/2,center[1]-lngSpan/2],[center[0]-latSpan/2,center[1]+lngSpan/2]];
  }
  function makeBlockBounds(index,center){
    const row=Math.floor(index/SIZE),col=index%SIZE;
    const bounds=mapBounds(center);
    const north=bounds[0][0]-(bounds[0][0]-bounds[1][0])*row/SIZE;
    const south=bounds[0][0]-(bounds[0][0]-bounds[1][0])*(row+1)/SIZE;
    const west=bounds[0][1]+(bounds[1][1]-bounds[0][1])*col/SIZE;
    const east=bounds[0][1]+(bounds[1][1]-bounds[0][1])*(col+1)/SIZE;
    return {north,south,west,east,center:[(north+south)/2,(west+east)/2]};
  }
  function addBasemap(){
    if(!window.L){mapEl.classList.add('map-fallback');document.getElementById('mapStatus').textContent='Map tiles need internet access; the city block board is available offline.';return false;}
    const selected=places[citySelect?.value]||places.manhattan;
    streetMap=L.map(mapEl,{zoomControl:true,attributionControl:true,preferCanvas:true}).setView(selected.center,selected.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,
      attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
    }).addTo(streetMap);
    mapEl.classList.add('real-city-map');
    blocks=Array.from({length:SIZE*SIZE},(_,index)=>{
      const tile=document.createElement('button');tile.type='button';tile.className='tile';tile.dataset.index=index;
      const [district,type]=districtFor(Math.floor(index/SIZE),index%SIZE);tile.classList.add(type);tile.title=`${district} — service block ${Math.floor(index/SIZE)+1}-${index%SIZE+1}`;tile.setAttribute('aria-label',tile.title);
      tile.addEventListener('click',()=>placeAt(index));
      const bounds=makeBlockBounds(index,selected.center);
      const icon=L.divIcon({className:'city-block-marker',html:tile,iconSize:[80,80],iconAnchor:[40,40]});
      const marker=L.marker(bounds.center,{icon,keyboard:false,riseOnHover:true}).addTo(streetMap);
      marker.on('click',()=>placeAt(index));
      tile.addEventListener('click',event=>{event.stopPropagation();placeAt(index);});
      const label=document.createElement('span');label.className='district-label';label.textContent=(index%12===5||index%12===6)?district:'';tile.appendChild(label);
      tile._bounds=bounds;tile._marker=marker;
      return tile;
    });
    function resizeBlocks(){
      blocks.forEach(tile=>{
        const b=tile._bounds;
        const nw=streetMap.latLngToLayerPoint([b.north,b.west]);
        const se=streetMap.latLngToLayerPoint([b.south,b.east]);
        const width=Math.max(18,Math.abs(se.x-nw.x)-3),height=Math.max(18,Math.abs(se.y-nw.y)-3);
        tile._marker.setIcon(L.divIcon({className:'city-block-marker',html:tile,iconSize:[width,height],iconAnchor:[width/2,height/2]}));
      });
    }
    streetMap.on('zoomend moveend resize',resizeBlocks);
    resizeBlocks();
    citySelect?.addEventListener('change',()=>{
      const place=places[citySelect.value]||places.manhattan;
      blocks.forEach(tile=>{tile._bounds=makeBlockBounds(Number(tile.dataset.index),place.center);});
      streetMap.setView(place.center,place.zoom);resizeBlocks();
      document.getElementById('mapStatus').textContent=`Viewing ${place.name}. Select a network asset, then click a map block.`;
    });
    return true;
  }
  const originalBuildMap=buildMap;
  buildMap=function(){
    if(streetMap){streetMap.remove();streetMap=null;}
    mapEl.classList.remove('real-city-map','map-fallback');
    mapEl.innerHTML='';blocks=[];
    originalBuildMap();
    addBasemap();
  };
  // game.js creates the initial board before this map-enhancement script runs.
  const existingTiles=Array.from(mapEl.querySelectorAll('.tile'));
  if(existingTiles.length){
    const original=buildMap;
    mapEl.innerHTML='';
    existingTiles.forEach(tile=>mapEl.appendChild(tile));
    addBasemap();
    buildMap=original;
  }else addBasemap();
})();
