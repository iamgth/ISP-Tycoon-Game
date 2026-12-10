/* District layout and block names for New Echo City. */
(function () {
  const SIZE = 6;
  const districts = [
    ['residential','residential','commercial','commercial','waterfront','waterfront'],
    ['residential','park','commercial','downtown','downtown','waterfront'],
    ['residential','civic','downtown','downtown','commercial','residential'],
    ['industrial','industrial','civic','downtown','residential','residential'],
    ['industrial','industrial','residential','residential','park','residential'],
    ['waterfront','waterfront','residential','residential','residential','residential']
  ];
  const names = {
    residential:'Homes', commercial:'Market', downtown:'Downtown',
    industrial:'Works', civic:'Civic', park:'Park', waterfront:'Harbor'
  };
  const map = document.getElementById('map');

  function decorateCityMap() {
    if (!map) return;
    const tiles = Array.from(map.querySelectorAll('.tile'));
    tiles.forEach((tile, index) => {
      const row = Math.floor(index / SIZE);
      const col = index % SIZE;
      const district = districts[row][col];
      tile.classList.remove('residential','commercial','industrial','park','downtown','civic','waterfront');
      tile.classList.add(district);
      tile.style.gridColumn = String(col * 2 + 1);
      tile.style.gridRow = String(row * 2 + 1);
      tile.title = `${names[district]} district — block ${row + 1}-${col + 1}`;
      tile.setAttribute('aria-label', tile.title);
      let badge = tile.querySelector('.district-name');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'district-name';
        tile.appendChild(badge);
      }
      badge.textContent = names[district];
    });

    map.querySelectorAll('.street-segment').forEach(road => road.remove());
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (col < SIZE - 1) {
          const road = document.createElement('span');
          road.className = `street-segment street-vertical${col === 2 ? ' avenue' : ''}`;
          road.style.gridColumn = String(col * 2 + 2);
          road.style.gridRow = String(row * 2 + 1);
          road.setAttribute('aria-hidden', 'true');
          map.appendChild(road);
        }
        if (row < SIZE - 1) {
          const road = document.createElement('span');
          road.className = `street-segment street-horizontal${row === 2 ? ' avenue' : ''}`;
          road.style.gridColumn = String(col * 2 + 1);
          road.style.gridRow = String(row * 2 + 2);
          road.setAttribute('aria-hidden', 'true');
          map.appendChild(road);
        }
        if (row < SIZE - 1 && col < SIZE - 1) {
          const junction = document.createElement('span');
          junction.className = `street-segment junction${row === 2 || col === 2 ? ' avenue-junction' : ''}`;
          junction.style.gridColumn = String(col * 2 + 2);
          junction.style.gridRow = String(row * 2 + 2);
          junction.setAttribute('aria-hidden', 'true');
          map.appendChild(junction);
        }
      }
    }
  }

  // Keep the road layer whenever the original game rebuilds the 6×6 board.
  const originalBuildMap = buildMap;
  buildMap = function () {
    originalBuildMap();
    decorateCityMap();
  };
  decorateCityMap();
})();
