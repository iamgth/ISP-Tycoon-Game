/* Procedural top-down aerial city. Re-decorates every time the game rebuilds its tiles. */
(function(){
  const size=12, map=document.getElementById('map');
  const names=['NORTH HILLS','OLD TOWN','CENTRAL AVENUE','RIVER MARKET','EAST DOCKS','SOUTH GARDENS','WEST WORKS','CIVIC QUARTER','MIDTOWN','LAKESIDE','UNIVERSITY','AIRPORT'];
  const types=['residential','residential','downtown','commercial','waterfront','park','industrial','civic','downtown','waterfront','civic','industrial'];
  function decorate(){
    if(!map)return;
    map.querySelectorAll('.street-segment').forEach(e=>e.remove());
    [...map.querySelectorAll('.tile')].forEach((tile,i)=>{
      const row=Math.floor(i/size), col=i%size, district=Math.min(11,Math.floor(row/4)*4+Math.floor(col/3));
      tile.className=`tile ${types[district]}`;
      if([14,27,42,65,88,103,119,132].includes(i))tile.classList.add('demand-cell');
      tile.style.gridColumn=String(col*2+1); tile.style.gridRow=String(row*2+1);
      tile.title=`${names[district]} district — block ${row+1}-${col+1}`;
      tile.setAttribute('aria-label',tile.title);
      let label=tile.querySelector('.district-label');
      if(!label){label=document.createElement('span');label.className='district-label';tile.appendChild(label);}
      label.textContent=(row%4===1&&col%3===1)?names[district]:'';
      // The base game already assigns one placement handler to each tile.
    });
    for(let r=0;r<size;r++)for(let c=0;c<size;c++){
      if(c<size-1)addRoad('vertical',c*2+2,r*2+1,c===5||c===8);
      if(r<size-1)addRoad('horizontal',c*2+1,r*2+2,r===5||r===8);
      if(r<size-1&&c<size-1)addRoad('junction',c*2+2,r*2+2,r===5||r===8||c===5||c===8);
    }
  }
  function addRoad(kind,col,row,major){const road=document.createElement('span');road.className=`street-segment ${kind}${major?' major':''}`;road.style.gridColumn=col;road.style.gridRow=row;road.setAttribute('aria-hidden','true');map.appendChild(road);}
  const originalBuildMap=buildMap;
  buildMap=function(){originalBuildMap();decorate();};
  decorate();
})();
