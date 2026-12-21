$ErrorActionPreference = "Stop"

$workerUrl = (Read-Host "URL Worker, contoh https://studio-plan-api.iamhere-devone.workers.dev").Trim().TrimEnd('/')
if ($workerUrl -notmatch '^https?://') { $workerUrl = "https://$workerUrl" }
$workerUri = [Uri]$workerUrl
if (-not $workerUri.IsAbsoluteUri -or @('http', 'https') -notcontains $workerUri.Scheme) {
  throw "URL Worker tidak valid. Gunakan https://studio-plan-api.iamhere-devone.workers.dev"
}
$setupUri = "$($workerUri.GetLeftPart([UriPartial]::Authority))/api/setup"
$setupTokenSecure = Read-Host "SETUP_TOKEN yang tadi dibuat" -AsSecureString
$setupTokenPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($setupTokenSecure)
$setupToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($setupTokenPtr)

$accountIds = @("ilham", "adha", "deby", "junin", "yoga", "head", "superadmin")
$passwords = @{}
try {
  foreach ($id in $accountIds) {
    $securePassword = Read-Host "Buat password untuk $id (minimal 12 karakter)" -AsSecureString
    $passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
      $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
      if ($password.Length -lt 12) { throw "Password $id harus minimal 12 karakter." }
      $passwords[$id] = $password
    } finally {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr)
    }
  }

  $payload = @{ passwords = $passwords } | ConvertTo-Json -Depth 4
  $headers = @{ Authorization = "Bearer $setupToken" }
  $request = @{
    Method = "Post"
    Uri = $setupUri
    Headers = $headers
    ContentType = "application/json"
    Body = $payload
  }
  if ($PSVersionTable.PSVersion.Major -le 5) { $request.UseBasicParsing = $true }
  $response = Invoke-RestMethod @request
  Write-Host "Akun berhasil dibuat: $($response.created -join ', ')" -ForegroundColor Green
} finally {
  foreach ($id in @($passwords.Keys)) { $passwords[$id] = $null }
  $payload = $null
  $setupToken = $null
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($setupTokenPtr)
}
