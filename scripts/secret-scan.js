/**
 * Escaner basico de secretos para demostracion DevSecOps en consola local.
 * En el pipeline de GitHub Actions ademas se ejecuta Gitleaks.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const IGNORE_DIRS = new Set(['node_modules', '.git', '.github']);
const IGNORE_FILES = new Set(['.env', '.env.example', 'secret-scan.js']);

const PATTERNS = [
  { name: 'GitHub Token', regex: /ghp_[A-Za-z0-9]{20,}/g },
  { name: 'AWS Access Key', regex: /AKIA[0-9A-Z]{16}/g },
  { name: 'Private Key', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  {
    name: 'Hardcoded Secret Assignment',
    regex: /\b(API_KEY|SECRET_KEY|DB_PASSWORD|TOKEN)\s*[:=]\s*['"][^'"]{8,}['"]/g
  }
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
    } else if (!IGNORE_FILES.has(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

const findings = [];
for (const file of walk(ROOT)) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const rule of PATTERNS) {
      rule.regex.lastIndex = 0;
      if (rule.regex.test(line)) {
        findings.push({
          file: path.relative(ROOT, file),
          line: idx + 1,
          rule: rule.name
        });
      }
    }
  });
}

if (findings.length > 0) {
  console.error('❌ Se detectaron posibles secretos expuestos en el codigo:');
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line} [${f.rule}]`);
  }
  process.exit(1);
}

console.log('✅ Escaneo de secretos limpio: no se encontraron credenciales hardcodeadas.');
