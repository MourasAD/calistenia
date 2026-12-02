// Genera THIRD_PARTY_LICENSES.md con las licencias de las dependencias que
// se incluyen en la app (dependencias de producción y sus subdependencias).
// Uso: npm run licenses
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const tree = JSON.parse(execSync('npm ls --omit=dev --all --json', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
const seen = new Map();
(function walk(deps) {
  for (const [name, info] of Object.entries(deps ?? {})) {
    const key = `${name}@${info.version}`;
    if (!seen.has(key)) {
      seen.set(key, { name, version: info.version });
      walk(info.dependencies);
    }
  }
})(tree.dependencies);

const rows = [];
for (const { name, version } of [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const dir = join('node_modules', name);
  if (!existsSync(join(dir, 'package.json'))) continue;
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? 'Ver repositorio';
  const file = readdirSync(dir).find((f) => /^(licen[sc]e|copying)(\.|$)/i.test(f));
  const text = file ? readFileSync(join(dir, file), 'utf8').trim() : '';
  const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url ?? pkg.homepage ?? '';
  rows.push({ name, version, license, text, repo });
}

let md = '# Licencias de terceros\n\nEsta aplicación incluye los siguientes paquetes de código abierto.\n\n';
md += '| Paquete | Versión | Licencia |\n|---|---|---|\n';
for (const r of rows) md += `| ${r.name} | ${r.version} | ${r.license} |\n`;
md += '\n---\n';
for (const r of rows) {
  md += `\n## ${r.name} ${r.version}\n\nLicencia: ${r.license}${r.repo ? `  \nOrigen: ${r.repo.replace(/^git\+/, '')}` : ''}\n`;
  if (r.text) md += `\n\`\`\`\n${r.text}\n\`\`\`\n`;
}
md += '\nLas fuentes Barlow Condensed e Inter se distribuyen bajo SIL Open Font License 1.1.\n';
writeFileSync('THIRD_PARTY_LICENSES.md', md);
console.log(`THIRD_PARTY_LICENSES.md: ${rows.length} paquetes`);
