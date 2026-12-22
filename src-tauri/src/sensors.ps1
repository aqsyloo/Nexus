$ErrorActionPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$ram = @(Get-CimInstance Win32_PhysicalMemory | Select-Object ConfiguredClockSpeed, SMBIOSMemoryType, Capacity)
$slots = (Get-CimInstance Win32_PhysicalMemoryArray | Measure-Object MemoryDevices -Sum).Sum
$disks = @(foreach ($d in Get-PhysicalDisk) {
    $reliability = $d | Get-StorageReliabilityCounter
    [PSCustomObject]@{name=$d.FriendlyName; health=[string]$d.HealthStatus; temp=$reliability.Temperature; wear=$reliability.Wear; size=$d.Size}
})
$design = (Get-CimInstance -Namespace root/wmi BatteryStaticData | Measure-Object DesignedCapacity -Sum).Sum
$full = (Get-CimInstance -Namespace root/wmi BatteryFullChargedCapacity | Measure-Object FullChargedCapacity -Sum).Sum
$report = [Windows.Devices.Power.Battery,Windows.Devices.Power,ContentType=WindowsRuntime]::AggregateBattery.GetReport()
if ($report.DesignCapacityInMilliwattHours -gt 0) { $design=$report.DesignCapacityInMilliwattHours; $full=$report.FullChargeCapacityInMilliwattHours }
@{ram=$ram;slots=$slots;disks=$disks;design=$design;full=$full;gpu=@(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name)} | ConvertTo-Json -Compress -Depth 4
