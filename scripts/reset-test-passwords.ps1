# Run locally in PowerShell. Never paste the service-role key into chat.
# This script changes only the four explicitly approved test-account passwords.
$ErrorActionPreference = 'Stop'
$baseUrl = 'https://mozcipkcvztwdjcxdinp.supabase.co/auth/v1/admin/users'
$accounts = @(
    @{ Name = 'Akash'; Email = 'akash@jecrc.edu.in'; Id = 'fe4011fc-1d6d-4c48-b6b5-7e6af5ec555e' },
    @{ Name = 'Shubham'; Email = 'shubham@jecrc.edu.in'; Id = '0eec4721-183c-4ddc-a91b-916cc1fdccfe' },
    @{ Name = 'Sumit'; Email = 'sumit@jecrc.edu.in'; Id = '861bd2e9-a81d-4157-8f95-c503611e1017' },
    @{ Name = 'Vatsal'; Email = 'vatsal@jecrc.edu.in'; Id = '4010de9c-8c29-4fab-9b4b-78a828484af2' }
)
$secret = Read-Host 'Paste the Skill Shetra legacy service_role key (input hidden), then press Enter' -AsSecureString
$secretPtr = [IntPtr]::Zero
$headers = $null
$adminKey = $null
try {
    $secretPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    $adminKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPtr).Trim()
    if ([string]::IsNullOrWhiteSpace($adminKey)) { throw 'No key supplied. No changes made.' }
    $headers = @{ apikey = $adminKey; Authorization = "Bearer $adminKey" }
    # Disable redirects so credentials can only go to the fixed project endpoint.
    $requestOptions = @{ Headers = $headers; MaximumRedirection = 0; TimeoutSec = 30; ErrorAction = 'Stop' }
    Write-Host 'Checking all four account identities before any password changes...'
    foreach ($account in $accounts) {
        try {
            $record = Invoke-RestMethod @requestOptions -Method Get -Uri "$baseUrl/$($account.Id)"
        } catch {
            throw "Could not check $($account.Name). Verify the project key and connection. No passwords changed."
        }
        if ($record.id -cne $account.Id -or $record.email -ine $account.Email) {
            throw "Account identity mismatch for $($account.Name). No passwords changed."
        }
    }
    foreach ($account in $accounts) {
        $payload = @{ password = ($account.Name + '@SS') } | ConvertTo-Json -Compress
        try {
            $updated = Invoke-RestMethod @requestOptions -Method Put -Uri "$baseUrl/$($account.Id)" -ContentType 'application/json' -Body $payload
            if ($updated.id -cne $account.Id) { throw 'Unexpected response' }
            Write-Host "SUCCESS: $($account.Email) password reset."
        } catch {
            Write-Host "STOPPED at $($account.Email). Its result is unconfirmed; earlier SUCCESS lines remain valid."
            Write-Host 'Check connectivity and the project password policy. No remaining accounts were attempted.'
            exit 1
        } finally {
            $payload = $null
            $updated = $null
        }
    }
    Write-Host 'All four password resets succeeded. Test login in a private browser window.'
} finally {
    if ($headers) { $headers.Clear() }
    $adminKey = $null
    $secret.Dispose()
    if ($secretPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPtr) }
}
