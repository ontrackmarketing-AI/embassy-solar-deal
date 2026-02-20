const http = require('http');
http.get('http://localhost:3001/api/3d-data/saudi', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const j = JSON.parse(data);
    console.log('Has outline:', !!j.geometry.outline);
    console.log('Has sections:', !!j.geometry.sections);
    console.log('Has height:', !!j.geometry.height);
    console.log('Outline length:', j.geometry.outline ? j.geometry.outline.length : 'N/A');
    console.log('Keys:', Object.keys(j.geometry).join(', '));
  });
}).on('error', e => console.error(e.message));
