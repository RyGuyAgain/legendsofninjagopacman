$ErrorActionPreference = 'Stop'

# Add GitHub Desktop's bundled git to PATH if git isn't already on PATH
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  $ghDesktopGit = Get-ChildItem -Path "$env:LOCALAPPDATA\GitHubDesktop\app-*\resources\app\git\cmd" -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    Select-Object -First 1 -ExpandProperty FullName
  if ($ghDesktopGit) {
    $env:PATH = "$ghDesktopGit;$env:PATH"
  }
}

$remote = git remote get-url origin
if (-not $remote) {
  throw 'No git origin remote configured.'
}

Push-Location dist
try {
  New-Item -ItemType File -Force -Path .nojekyll | Out-Null
  if (Test-Path .git) { Remove-Item -Recurse -Force .git }
  git init -b gh-pages | Out-Null
  git add -A
  git commit -m "Deploy Legends of Ninjago Pac-Man to GitHub Pages" | Out-Null
  git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -f $remote gh-pages:gh-pages
} finally {
  if (Test-Path .git) { Remove-Item -Recurse -Force .git }
  Pop-Location
}

Write-Host 'Deployed live to https://ryguyagain.github.io/legendsofninjagopacman/'
