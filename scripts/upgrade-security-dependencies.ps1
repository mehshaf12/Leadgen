# Run from project root on a TEST branch with a known-good backup.
# Registry access is required. This updates package.json AND package-lock.json.
$ErrorActionPreference = 'Stop'
npm install --save-exact next@16.4.6 eslint-config-next@16.4.6
if ($LASTEXITCODE -ne 0) { throw 'Dependency upgrade failed' }
npm audit --omit=dev --audit-level=high
if ($LASTEXITCODE -ne 0) { Write-Warning 'Inspect and resolve npm audit findings before production.' }
npx prisma generate
if ($LASTEXITCODE -ne 0) { throw 'Prisma generation failed' }
npx tsc --noEmit
if ($LASTEXITCODE -ne 0) { throw 'TypeScript validation failed' }
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Production build failed' }
Write-Host 'Upgrade succeeded locally. Review git diff and re-test auth, scraping, chat, and mobile.'
