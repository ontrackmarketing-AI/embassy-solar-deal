const d = require('../data/uaeEmbassyScene.json');
console.log('Objects:', d.objects.length);
console.log('Lights:', d.lights.length);
console.log('Camera:', JSON.stringify(d.camera));
const types = {};
d.objects.forEach(o => { types[o.type] = (types[o.type]||0)+1; });
console.log('By type:', JSON.stringify(types));
const mats = {};
d.objects.forEach(o => { if(o.material) mats[o.material] = (mats[o.material]||0)+1; });
console.log('By material:', JSON.stringify(mats));
const ids = d.objects.map(o => o.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
console.log('Duplicate IDs:', dupes.length > 0 ? dupes : 'none');
// Check all have required fields
let issues = [];
d.objects.forEach(o => {
  if (!o.id) issues.push('Missing id');
  if (!o.type) issues.push('Missing type for ' + o.id);
  if (!o.position || o.position.length !== 3) issues.push('Bad position for ' + o.id);
  if (!o.dimensions) issues.push('Missing dimensions for ' + o.id);
});
console.log('Issues:', issues.length > 0 ? issues : 'none');
