Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class ArcadiaQaExecutionState { [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags); }
'@
try {
  $taskQaState = [ArcadiaQaExecutionState]::SetThreadExecutionState([uint32]2147483649)
  if ($taskQaState -eq 0) { throw 'Execution-state request failed' }
  Write-Output 'Process-only system wake request active; no global power-policy mutation.'
  Start-Sleep -Seconds 2400
} finally {
  [void][ArcadiaQaExecutionState]::SetThreadExecutionState([uint32]2147483648)
}
