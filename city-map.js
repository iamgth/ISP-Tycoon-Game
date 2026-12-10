/* Original hand-crafted-feeling overhead city layouts. The map uses organic, uneven blocks and SVG streets; no basemap or grid is shown. */
(function(){
  const map=document.getElementById('map');
  const citySelect=document.getElementById('citySelect');
  const SIZE=12;
  const cities={
    prague:{name:'Prague',land:'#9cae8c',road:'#d7c6a4',major:'#f3dfb2',accent:'#bb7659',river:'#76b9c5',park:'#729b69',seed:17,style:'prague',landmark:'OLD TOWN SQUARE'},
    madrid:{name:'Madrid',land:'#c7b98d',road:'#e1d0a8',major:'#f4e1b5',accent:'#b9573e',river:'#83b8bd',park:'#75945a',seed:31,style:'madrid',landmark:'PLAZA CENTRAL'},
    london:{name:'London',land:'#9cae92',road:'#d0cfc0',major:'#f0e3c1',accent:'#a85c4c',river:'#68aebc',park:'#6f9d70',seed:47,style:'london',landmark:'RIVERSIDE COMMON'},
    washington:{name:'Washington D.C.',land:'#b6b99b',road:'#d4cdb7',major:'#f3e5c4',accent:'#b3714f',river:'#6aafbd',park:'#769764',seed:59,style:'washington',landmark:'CAPITOL GARDENS'},
    newyork:{name:'New York',land:'#9cae8c',road:'#cbc9b9',major:'#f3dfb2',accent:'#a55c4e',river:'#65aebd',park:'#719569',seed:73,style:'newyork',landmark:'GRAND CENTRAL PARK'},
    brasilia:{name:'Brasília',land:'#bdba8e',road:'#dbd0aa',major:'#f2e4bb',accent:'#b76043',river:'#70b8c0',park:'#78975b',seed:89,style:'brasilia',landmark:'MONUMENTAL PLAZA'},
    'cape-town':{name:'Cape Town',land:'#aeb88d',road:'#d8c9a6',major:'#f0dfb8',accent:'#bd7650',river:'#61b3c5',park:'#739760',seed:101,style:'capetown',landmark:'TABLE BAY GARDENS'}
  };
  let cityKey=citySelect?.value||'prague';
  function rng(seed){let n=seed>>>0;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
  function svgEl(tag,attrs={}){const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);return el;}
  function path(svg,d,stroke,width,extra={}){svg.appendChild(svgEl('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round',...extra}));}
  function drawBase(city){
    const svg=svgEl('svg',{class:'city-art-map',viewBox:'0 0 1200 800',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true'});
    svg.appendChild(svgEl('rect',{width:1200,height:800,fill:city.land}));
    const rand=rng(city.seed);
    // Small field texture and a few soft green courtyards make the aerial view feel lived-in.
    for(let i=0;i<95;i++){
      const x=rand()*1180,y=rand()*780,w=18+rand()*55,h=10+rand()*32;
      svg.appendChild(svgEl('rect',{x,y,width:w,height:h,rx:4,fill:i%4===0?city.park:'#e0d9bd',opacity:i%4===0?'.48':'.34'}));
    }
    const parks=city.style==='newyork'?[[410,195,245,340],[70,575,180,90]]:city.style==='london'?[[110,120,190,115],[790,535,230,110]]:city.style==='madrid'?[[510,125,170,110],[175,550,180,95]]:city.style==='washington'?[[455,330,250,140],[75,100,170,75]]:city.style==='brasilia'?[[470,110,210,120],[470,590,220,100]]:city.style==='capetown'?[[75,580,240,100],[840,115,190,80]]:[[105,520,185,115],[870,125,170,85]];
    parks.forEach(([x,y,w,h],i)=>{svg.appendChild(svgEl('rect',{x,y,width:w,height:h,rx:city.style==='brasilia'?12:35,fill:city.park,opacity:'.96'}));for(let t=0;t<14;t++){const tx=x+rand()*w,ty=y+rand()*h;svg.appendChild(svgEl('circle',{cx:tx,cy:ty,r:3+rand()*5,fill:t%2?'#527f50':'#a7bd78',opacity:'.85'}));}});
    if(city.style==='london'||city.style==='prague'||city.style==='newyork'||city.style==='capetown'){
      const d=city.style==='newyork'?'M 0 690 C 250 650 280 780 500 735 S 880 670 1200 720':city.style==='capetown'?'M 0 90 C 280 55 380 155 600 115 S 950 65 1200 120':'M 0 620 C 190 580 245 680 430 638 S 780 590 1200 650';
      path(svg,d,city.river,city.style==='capetown'?110:62,{opacity:'.96'});path(svg,d,'#c7e0d5',3,{opacity:'.65'});
    }
    // A nonuniform street plan. Curves, diagonals and loops vary by city rather than following a tile grid.
    const vertical=[110,245,395,555,720,890,1050];
    vertical.forEach((x,i)=>{
      const bend=(rand()-.5)*95,shift=(i%2?1:-1)*18;
      path(svg,`M ${x} -25 C ${x+bend} 155 ${x-shift} 295 ${x+bend*.55} 405 S ${x-bend*.6} 650 ${x+shift} 830`,i===3?city.major:city.road,i===3?25:13,{opacity:'.98'});
      path(svg,`M ${x} -25 C ${x+bend} 155 ${x-shift} 295 ${x+bend*.55} 405 S ${x-bend*.6} 650 ${x+shift} 830`,'#8e8777',1,{opacity:'.38'});
    });
    const horizontal=[105,235,370,515,665];
    horizontal.forEach((y,i)=>{
      const bend=(rand()-.5)*90,shift=(i%2?1:-1)*24;
      path(svg,`M -30 ${y} C 240 ${y+bend} 400 ${y-shift} 610 ${y+bend*.45} S 930 ${y-bend*.5} 1230 ${y+shift}`,i===2?city.major:city.road,i===2?27:13,{opacity:'.98'});
    });
    // Distinct diagonal boulevards/avenues give each hand-authored city its own character.
    const diagonals={prague:['M 80 760 C 255 590 410 530 560 390 S 900 190 1120 30','M 80 50 C 330 210 490 310 710 445 S 940 620 1120 770'],madrid:['M 90 770 C 220 560 480 455 600 380 S 880 220 1120 30','M 45 95 C 330 250 500 350 700 430 S 950 600 1170 710'],london:['M 55 770 C 240 630 320 450 520 390 S 820 280 1140 30','M 45 250 C 330 330 460 385 700 420 S 980 470 1175 555'],washington:['M 90 770 L 565 400 L 1110 40','M 80 70 L 600 400 L 1120 750'],newyork:['M 150 800 C 330 620 330 430 490 350 S 830 230 1050 -10','M 10 410 C 280 360 470 405 720 380 S 1010 360 1220 325'],brasilia:['M 100 760 C 330 620 400 450 600 400 S 850 250 1100 30','M 110 90 C 340 240 465 325 600 400 S 875 560 1100 730'],capetown:['M 40 720 C 260 590 390 420 580 390 S 920 280 1180 70','M 70 170 C 320 280 440 365 620 400 S 940 510 1140 640']};
    (diagonals[city.style]||[]).forEach(d=>path(svg,d,city.major,25,{opacity:'.98'}));
    if(city.style==='washington'||city.style==='brasilia')svg.appendChild(svgEl('circle',{cx:600,cy:400,r:135,fill:'none',stroke:city.road,'stroke-width':18,opacity:'.95'}));
    // Landmark plaza, drawn as open civic space, not a copied real map.
    svg.appendChild(svgEl('ellipse',{cx:city.style==='newyork'?535:600,cy:city.style==='newyork'?365:400,rx:city.style==='newyork'?58:75,ry:city.style==='newyork'?80:54,fill:'#c8b985',stroke:'#e9dcb7','stroke-width':8,opacity:'.94'}));
    for(let i=0;i<10;i++){const angle=Math.PI*2*i/10,cx=city.style==='newyork'?535:600,cy=city.style==='newyork'?365:400;svg.appendChild(svgEl('rect',{x:cx+Math.cos(angle)*46-5,y:cy+Math.sin(angle)*31-5,width:10,height:10,rx:2,fill:city.accent,transform:`rotate(${i*36} ${cx+Math.cos(angle)*46} ${cy+Math.sin(angle)*31})`}));}
    return svg;
  }
  function layoutParcels(city){
    const rand=rng(city.seed+300);const cols=8,rows=6;
    const x=[22];for(let c=0;c<cols;c++)x.push(x[c]+(1156/cols)+(rand()-.5)*33);x[cols]=1178;
    const y=[20];for(let r=0;r<rows;r++)y.push(y[r]+(760/rows)+(rand()-.5)*28);y[rows]=780;
    const parcels=[];let index=0;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const cellW=x[col+1]-x[col],cellH=y[row+1]-y[row];
      const marginX=cellW*(.18+rand()*.1),marginY=cellH*(.18+rand()*.1);
      const left=x[col]+marginX+(rand()-.5)*cellW*.08,top=y[row]+marginY+(rand()-.5)*cellH*.08;
      const width=cellW-marginX*2,height=cellH-marginY*2;
      const district=row<2&&col<2?['NORTH HILLS','residential']:row<2&&col>5?['RIVER MARKET','commercial']:row===3&&col>=3&&col<=4?[city.landmark.toUpperCase(),'civic']:row>3&&col<2?['GARDEN QUARTER','park']:col===7&&row>3?['EAST DOCKS','waterfront']:col<2?['OLD WORKS','industrial']:['CITY NEIGHBORHOOD','residential'];
      parcels.push({index:index++,left:left/1200*100,top:top/800*100,width:width/1200*100,height:height/800*100,angle:(rand()-.5)*(city.style==='newyork'?2:9),district:district[0],type:district[1],row,col});
    }
    return parcels;
  }
  function buildOrganicCity(){
    const city=cities[cityKey]||cities.prague;
    map.replaceChildren();map.className='map bespoke-city-map';map.dataset.city=cityKey;
    const art=drawBase(city);map.appendChild(art);
    const name=document.createElement('div');name.className='city-nameplate';name.textContent=`${city.name.toUpperCase()} · NETWORK DISTRICT`;map.appendChild(name);
    const landLabel=document.createElement('div');landLabel.className='city-landmark';landLabel.textContent=city.landmark;map.appendChild(landLabel);
    const parcels=layoutParcels(city);
    parcels.forEach(parcel=>{
      const tile=document.createElement('button');tile.type='button';tile.className=`tile ${parcel.type}`;tile.dataset.index=parcel.index;tile.title=`${parcel.district} · service area ${parcel.index+1}`;tile.setAttribute('aria-label',tile.title);
      tile.style.left=`${parcel.left}%`;tile.style.top=`${parcel.top}%`;tile.style.width=`${parcel.width}%`;tile.style.height=`${parcel.height}%`;tile.style.setProperty('--parcel-angle',`${parcel.angle}deg`);
      const buildings=document.createElement('span');buildings.className='city-art';buildings.setAttribute('aria-hidden','true');buildings.innerHTML='<i></i><i></i><i></i>';tile.appendChild(buildings);
      const districtTag=document.createElement('span');districtTag.className='parcel-caption';districtTag.textContent=parcel.district;tile.appendChild(districtTag);
      tile.addEventListener('click',()=>placeAt(parcel.index));map.appendChild(tile);
    });
    renderStructures();
  }
  const oldBuildMap=buildMap;
  buildMap=function(){buildOrganicCity();};
  citySelect?.addEventListener('change',()=>{
    cityKey=citySelect.value in cities?citySelect.value:'prague';
    try{localStorage.setItem('ispTycoonCity',cityKey);}catch(error){}
    if(!gameShell.hidden)buildOrganicCity();
    const status=document.getElementById('mapStatus');if(status)status.textContent=`${cities[cityKey].name} · choose a network asset and click a city block.`;
  });
  try{const savedCity=localStorage.getItem('ispTycoonCity');if(savedCity&&savedCity in cities){cityKey=savedCity;if(citySelect)citySelect.value=cityKey;}}catch(error){}
  buildOrganicCity();
})();
