const fs = require('node:fs');
const html = fs.readFileSync(require.resolve('../generator/index.html'), 'utf8');
test('style dropdown pins Rensselaer Union and keeps the other styles alphabetical within their groups', () => {
  const seen = [];
  const groups = [...html.matchAll(/<optgroup label="(Dynamic|Static|Organizations)">([\s\S]*?)<\/optgroup>/g)];
  expect(groups.map(group => group[1])).toEqual(['Dynamic', 'Static', 'Organizations']);
  for (const match of groups) {
    const options = [...match[2].matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)];
    const [first, ...rest] = options;
    if (match[1] === 'Organizations') {
      expect(first.slice(1)).toEqual(['union', 'RENSSELAER UNION']);
    }
    const alphabetized = match[1] === 'Organizations' ? rest : options;
    const names = alphabetized.map(option => option[2]);
    expect(names).toEqual([...names].sort((a,b)=>a.localeCompare(b,'en')));
    seen.push(...options.map(option=>option[1]));
    expect(options.map(option=>option[1])).not.toContain('gradient');
    if (match[1] === 'Dynamic') {
      expect(options.map(option=>option[1])).toContain('circles-gradient');
      expect(options.map(option=>option[1])).not.toContain('gradient');
      expect(options.map(option=>option[1])).toContain('triangle-grid');
    }
  }
  expect(new Set(seen).size).toBe(seen.length);
});
