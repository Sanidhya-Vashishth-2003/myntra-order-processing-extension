param(
    [string]$SourceImage = ".\source_icon.png"
)

if (-not (Test-Path $SourceImage)) {
    Write-Error "Provide a valid source icon PNG via -SourceImage <path>"
    exit 1
}

Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile((Resolve-Path $SourceImage))

foreach ($size in @(16, 48, 128)) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.DrawImage($src, 0, 0, $size, $size)
    $g.Dispose()
    $outPath = "icons\icon-$size.png"
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Created $outPath"
}

$src.Dispose()
Write-Host "All icons created!"
