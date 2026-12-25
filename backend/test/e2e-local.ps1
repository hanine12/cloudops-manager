# Runs the integration tests against a throwaway PostgreSQL container.
# Usage, from the backend folder: npm run test:e2e:local
$name = 'cloudops-pg-test'
$url = 'postgresql://postgres:test@localhost:5433/cloudops_test'
$code = 1

docker rm -f $name 2>&1 | Out-Null
docker run -d --name $name -p 5433:5432 -e POSTGRES_PASSWORD=test -e POSTGRES_DB=cloudops_test postgres:16-alpine | Out-Null

try {
  $ready = $false
  for ($i = 0; $i -lt 40; $i++) {
    docker exec $name pg_isready -U postgres -d cloudops_test 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'PostgreSQL did not start in time' }
  Start-Sleep -Seconds 3   # the image restarts the server once after its first start

  $env:DATABASE_URL = $url
  npx prisma migrate deploy
  if ($LASTEXITCODE -ne 0) { throw 'prisma migrate deploy failed' }
  npm run test:e2e
  $code = $LASTEXITCODE
}
catch {
  Write-Host $_ -ForegroundColor Red
}
finally {
  docker rm -f $name 2>&1 | Out-Null
}
exit $code