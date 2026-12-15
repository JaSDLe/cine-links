# 把本目录 junction 到各家 agent 的 skills 目录（Windows，无需管理员权限）。
# 用法: .\install.ps1 [-All]
param([switch]$All)

$Src = (Resolve-Path $PSScriptRoot).Path
$Name = Split-Path $Src -Leaf
$HomeDir = $env:USERPROFILE

function Link-Skill([string]$DetectDir, [string]$SkillsDir) {
  if (-not (Test-Path $DetectDir) -and -not $All) {
    Write-Host "skip  $SkillsDir (未检测到 $DetectDir)"
    return
  }
  if (-not (Test-Path $SkillsDir)) {
    New-Item -ItemType Directory -Path $SkillsDir -Force | Out-Null
  }
  $dst = Join-Path $SkillsDir $Name
  if (Test-Path $dst) {
    $item = Get-Item $dst -Force
    if ($item.LinkType) {
      Write-Host "ok    $dst -> $($item.Target)"
    } else {
      Write-Host "skip  $dst 已存在(不是链接)，未改动"
    }
    return
  }
  New-Item -ItemType Junction -Path $dst -Target $Src | Out-Null
  Write-Host "link  $dst -> $Src"
}

Link-Skill $HomeDir (Join-Path $HomeDir ".agents\skills")
foreach ($d in ".claude", ".codex", ".workbuddy", ".cursor", ".copilot", ".gemini") {
  Link-Skill (Join-Path $HomeDir $d) (Join-Path $HomeDir "$d\skills")
}
Link-Skill (Join-Path $HomeDir ".config\opencode") (Join-Path $HomeDir ".config\opencode\skills")
