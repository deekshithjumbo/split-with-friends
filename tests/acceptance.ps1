# Runs docs/ACCEPTANCE.md in a visible Edge window with real mouse clicks and key presses.
# Code is only used to READ the page (where things are, what it says), never to fill or press anything.
# Each run gets new file names, so older results are never overwritten.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$rs = [string][char]0x20B9

$date = Get-Date -Format "yyyy-MM-dd"
$run = 1
while ((Test-Path "$PSScriptRoot\results-$date$(if($run -gt 1){"-$run"}).md") -or (Test-Path "$PSScriptRoot\screenshots\$date-run$run")) { $run++ }
$results = "$PSScriptRoot\results-$date$(if($run -gt 1){"-$run"}).md"
$shots = "$PSScriptRoot\screenshots\$date-run$run"
New-Item -ItemType Directory -Force $shots | Out-Null

$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$profileDir = Join-Path $env:TEMP "swf-acceptance-$(Get-Random)"
$url = ([uri]"$root\index.html").AbsoluteUri
$browser = Start-Process $edge -PassThru -ArgumentList "--remote-debugging-port=9333", "--user-data-dir=$profileDir", "--no-first-run", "--no-default-browser-check", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding","--window-size=460,900", "--window-position=40,20", $url

$page = $null
for ($i = 0; $i -lt 40 -and -not $page; $i++) {
  Start-Sleep -Milliseconds 500
  try { $page = (Invoke-RestMethod "http://127.0.0.1:9333/json") | ForEach-Object { $_ } | Where-Object { $_.type -eq "page" -and $_.url -like "*index.html*" } | Select-Object -First 1 } catch {}
}
if (-not $page) { throw "Could not connect to the test browser." }
$socket = New-Object Net.WebSockets.ClientWebSocket
$none = [Threading.CancellationToken]::None
$socket.ConnectAsync([uri]$page.webSocketDebuggerUrl, $none).Wait()
$script:msgId = 0

$script:opened = New-Object Collections.ArrayList   # links the page asked to open
$script:dialogs = New-Object Collections.ArrayList  # messages from browser pop-ups
$script:promptText = ""                             # what to type into the next one

function Send-Message($method, $params) {
  $script:msgId++
  $bytes = [Text.Encoding]::UTF8.GetBytes((@{ id = $script:msgId; method = $method; params = $params } | ConvertTo-Json -Depth 8 -Compress))
  $socket.SendAsync((New-Object ArraySegment[byte] -ArgumentList @(,$bytes)), "Text", $true, $none).Wait()
  return $script:msgId
}

function Send-Cdp($method, $params = @{}) {
  $wanted = Send-Message $method $params
  $buffer = New-Object byte[] 65536
  while ($true) {
    $stream = New-Object IO.MemoryStream
    do {
      $task = $socket.ReceiveAsync((New-Object ArraySegment[byte] -ArgumentList @(,$buffer)), $none)
      if (-not $task.Wait(30000)) { throw "Browser did not answer ($method)." }
      $stream.Write($buffer, 0, $task.Result.Count)
    } while (-not $task.Result.EndOfMessage)
    $reply = [Text.Encoding]::UTF8.GetString($stream.ToArray()) | ConvertFrom-Json
    if ($reply.method -eq "Page.frameRequestedNavigation") { [void]$script:opened.Add($reply.params.url) }
    # The browser's own pop-up (used by Rename) pauses the page until it is answered.
    if ($reply.method -eq "Page.javascriptDialogOpening") {
      [void]$script:dialogs.Add($reply.params.message)
      Start-Sleep -Milliseconds 800
      [void](Send-Message "Page.handleJavaScriptDialog" @{ accept = $true; promptText = $script:promptText })
    }
    if ($reply.id -eq $wanted) { if ($reply.error) { throw $reply.error.message }; return $reply.result }
  }
}

# Read-only look at the page.
function Read-Page($js) { (Send-Cdp "Runtime.evaluate" @{ expression = $js; returnByValue = $true }).result.value }

function Find-Spot($selector, $text) {
  $js = "(function(){var e=Array.prototype.find.call(document.querySelectorAll('$selector'),function(x){return (x.closest('label,button,a')||x).textContent.indexOf('$text')!==-1});if(!e)return null;var r=e.getBoundingClientRect();var x=r.left+r.width/2,y=r.top+r.height/2,top=document.elementFromPoint(x,y);return {x:x,y:y,h:innerHeight,clear:!!top&&(e===top||e.contains(top))}})()"
  Read-Page $js
}

# Waits until the target has stopped moving (scrolling is animated).
function Wait-Still($selector, $text) {
  $last = Find-Spot $selector $text
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 150
    $now = Find-Spot $selector $text
    if ($now -and $last -and $now.y -eq $last.y) { return $now }
    $last = $now
  }
  return $last
}

function Invoke-Click($selector, $text = "") {
  for ($try = 0; $try -lt 30; $try++) {
    $spot = Wait-Still $selector $text
    if (-not $spot) { Start-Sleep -Milliseconds 200; continue }
    # Scroll with the mouse wheel, like a person, until it is comfortably in view.
    if ($spot.y -lt 40 -or $spot.y -gt ($spot.h - 110)) {
      $fixed = Read-Page "!!(document.querySelector('$selector') && document.querySelector('$selector').closest('.bottom,dialog'))"
      if (-not $fixed) {
        Send-Cdp "Input.dispatchMouseEvent" @{ type = "mouseWheel"; x = 200; y = 300; deltaX = 0; deltaY = [int]($spot.y - $spot.h / 2) } | Out-Null
        $spot = Wait-Still $selector $text
      }
    }
    # Never click if something else is on top of the target.
    if (-not $spot.clear) { Start-Sleep -Milliseconds 200; continue }
    Send-Cdp "Input.dispatchMouseEvent" @{ type = "mouseMoved"; x = $spot.x; y = $spot.y } | Out-Null
    Send-Cdp "Input.dispatchMouseEvent" @{ type = "mousePressed"; x = $spot.x; y = $spot.y; button = "left"; clickCount = 1 } | Out-Null
    Send-Cdp "Input.dispatchMouseEvent" @{ type = "mouseReleased"; x = $spot.x; y = $spot.y; button = "left"; clickCount = 1 } | Out-Null
    Start-Sleep -Milliseconds 350
    return
  }
  throw "Could not find '$text' ($selector)"
}

function Write-Keys($selector, $value) {
  Invoke-Click $selector
  foreach ($c in $value.ToCharArray()) {
    Send-Cdp "Input.dispatchKeyEvent" @{ type = "keyDown"; text = [string]$c } | Out-Null
    Send-Cdp "Input.dispatchKeyEvent" @{ type = "keyUp" } | Out-Null
    Start-Sleep -Milliseconds 40
  }
}

function Get-Text { Read-Page "document.body.innerText" }
function Get-Payments { @(Read-Page "Array.prototype.map.call(document.querySelectorAll('.card:not(.plus) .pay-row'),function(r){return r.innerText.replace(/\s+/g,' ').trim()})") | Sort-Object }
function Test-Payments($expected) { (@(Get-Payments) -join "; ") -eq (@($expected | Sort-Object) -join "; ") }

function Save-Shot($name, $fullPage = $true) {
  Start-Sleep -Milliseconds 400
  $png = Send-Cdp "Page.captureScreenshot" @{ format = "png"; captureBeyondViewport = $fullPage }
  [IO.File]::WriteAllBytes("$shots\$name.png", [Convert]::FromBase64String($png.data))
}

function Open-NewTrip($name, $friends) {
  if (Find-Spot "a" "All trips") { Invoke-Click "a" "All trips" }
  # Wait for either the home screen (click New trip) or the empty-start form.
  for ($i = 0; $i -lt 25; $i++) {
    if (Find-Spot "#you" "") { break }
    if (Find-Spot "a" "New trip") { Invoke-Click "a" "New trip"; break }
    Start-Sleep -Milliseconds 300
  }
  Write-Keys "#you" "Asha"
  Write-Keys "#trip-name" $name
  foreach ($f in $friends) { Write-Keys "#friend" $f; Invoke-Click ".add-row button" }
  Invoke-Click "button" "Create trip"
}

function Press-Key($name, $code) {
  Send-Cdp "Input.dispatchKeyEvent" @{ type = "rawKeyDown"; key = $name; windowsVirtualKeyCode = $code } | Out-Null
  Send-Cdp "Input.dispatchKeyEvent" @{ type = "keyUp"; key = $name; windowsVirtualKeyCode = $code } | Out-Null
}
function Clear-Box($selector, $length) {
  Invoke-Click $selector
  Press-Key "End" 35
  for ($i = 0; $i -lt $length; $i++) { Press-Key "Backspace" 8 }
}
function Get-Count($selector) { [int](Read-Page "Array.prototype.filter.call(document.querySelectorAll('$selector'),function(e){return e.getClientRects().length}).length") }

function Add-Expense($amount, $what, $payer, $leaveOut = @(), $category = "") {
  Invoke-Click "main a.btn" "expense"
  Write-Keys "#amount" $amount
  Write-Keys "#what" $what
  if ($category) { Invoke-Click "button.choice" $category }
  Invoke-Click "button.choice" $payer
  foreach ($n in $leaveOut) { Invoke-Click "label.split-row input" $n }
  Invoke-Click "button" "Save expense"
}

$lines = New-Object Collections.ArrayList
function Invoke-Check($number, $title, [scriptblock]$steps) {
  try { $ok = & $steps | Select-Object -Last 1; $why = "" } catch { $ok = $false; $why = " ($($_.Exception.GetBaseException().Message))" }
  if (-not $ok) { try { Save-Shot "check-$number-failed" } catch {} }
  $line = "$number. $(if($ok){'PASS'}else{'FAIL'}) - $title$why"
  [void]$lines.Add($line)
  Write-Output $line
}

$three = @("Ravi", "Meera")

try {
  Send-Cdp "Page.enable" | Out-Null
  Invoke-Check 1 "Goa: Meera pays Asha 1200, Ravi pays Asha 600" {
    Open-NewTrip "Goa" $three
    Add-Expense "3000" "Hotel" "Asha"
    Add-Expense "600" "Dinner" "Ravi"
    Invoke-Click "a" "Settle up"
    Save-Shot "check-1"
    Test-Payments @("Meera pays Asha ${rs}1,200", "Ravi pays Asha ${rs}600")
  }
  Invoke-Check 6 "Refresh keeps the trip, expenses and payments" {
    $before = Get-Text
    Send-Cdp "Page.reload" | Out-Null
    Start-Sleep -Seconds 4
    Save-Shot "check-6"
    (Get-Text) -eq $before -and (Test-Payments @("Meera pays Asha ${rs}1,200", "Ravi pays Asha ${rs}600"))
  }
  Invoke-Check 7 "Mark as paid on every payment shows All settled" {
    Invoke-Click "button.paid"
    Invoke-Click "button.paid"
    Save-Shot "check-7"
    (Get-Text) -like "*All settled*" -and @(Get-Payments).Count -eq 0
  }
  Invoke-Check 2 "Empty trip" {
    Invoke-Click "a.back"
    Open-NewTrip "Empty test" $three
    Save-Shot "check-2"
    $t = Get-Text
    $t -like "*${rs}0*" -and $t -like "*No expenses yet*" -and $t -like "*Add first expense*" -and $t -notlike "*Settle up*"
  }
  Invoke-Check 3 "Split between only some friends" {
    Open-NewTrip "Some test" $three
    Add-Expense "500" "Cab" "Asha" @("Meera")
    $meera = (Get-Text) -match "Meera\s+M?\s*Settled\s+${rs}0"
    Invoke-Click "a" "Settle up"
    Save-Shot "check-3"
    $meera -and (Test-Payments @("Ravi pays Asha ${rs}250"))
  }
  Invoke-Check 4 "Leftover rupee goes to the payer" {
    Invoke-Click "a.back"
    Open-NewTrip "Rupee test" $three
    Add-Expense "100" "Chai" "Asha"
    Invoke-Click "a" "Settle up"
    Save-Shot "check-4"
    Test-Payments @("Meera pays Asha ${rs}33", "Ravi pays Asha ${rs}33")
  }
  Invoke-Check 5 "Unequal shares that do not add up are blocked" {
    Invoke-Click "a.back"
    Open-NewTrip "Unequal test" $three
    Invoke-Click "main a.btn" "expense"
    Write-Keys "#amount" "900"
    Write-Keys "#what" "Lunch"
    Invoke-Click "button.choice" "Asha"
    Invoke-Click "button.choice" "Unequally"
    Write-Keys "label.split-row:nth-child(1) input" "100"
    Write-Keys "label.split-row:nth-child(2) input" "200"
    Invoke-Click "button" "Save expense"
    Save-Shot "check-5"
    $blocked = (Get-Text) -like "*must add up*"
    Invoke-Click "a.back"
    $blocked -and (Get-Text) -like "*No expenses yet*"
  }
  Invoke-Check 8 "Delete trip: Cancel keeps it, Delete removes it" {
    Invoke-Click "button.delete-trip"
    Invoke-Click "dialog button" "Cancel"
    $kept = (Get-Text) -like "*Unequal test*"
    Invoke-Click "button.delete-trip"
    Save-Shot "check-8-popup"
    Invoke-Click "dialog button.confirm"
    Save-Shot "check-8"
    # Deleted trips move to "Recently deleted" and can still be opened and restored.
    $moved = (Get-Text) -like "*Recently deleted*"
    Invoke-Click "a.trip-link" "Unequal test"
    $viewOnly = (Get-Text) -like "*This trip was deleted*" -and (Get-Count ".delete-trip") -eq 0
    Save-Shot "check-8-deleted-view"
    Invoke-Click "button.restore"
    Start-Sleep -Seconds 3
    $restored = (Get-Text) -notlike "*This trip was deleted*" -and (Get-Count ".delete-trip") -eq 1
    $kept -and $moved -and $viewOnly -and $restored
  }

  Invoke-Check 9 "Who are you is asked, and You is shown on the balance card" {
    if (Find-Spot "a" "All trips") { Invoke-Click "a" "All trips" }
    Invoke-Click "a" "New trip"
    Write-Keys "#trip-name" "You test"
    Write-Keys "#friend" "Ravi"; Invoke-Click ".add-row button"
    Invoke-Click "button" "Create trip"
    $asked = (Get-Text) -like "*Tell us who you are*"
    Write-Keys "#you" "Asha"
    Invoke-Click "button" "Create trip"
    Add-Expense "400" "Snacks" "Asha"
    Save-Shot "check-9"
    $asked -and (Read-Page "document.querySelector('.tile-head span').textContent") -eq "Asha (You)"
  }
  Invoke-Check 10 "Rename a friend; a taken name is refused" {
    $script:promptText = "Ravindra"
    Invoke-Click "button.rename[aria-label=`"Rename Ravi`"]"
    Start-Sleep -Seconds 3
    $onCard = (Get-Text) -like "*Ravindra*"
    Save-Shot "check-10"
    $script:dialogs.Clear()
    $script:promptText = "asha"
    Invoke-Click "button.rename[aria-label=`"Rename Ravindra`"]"
    Start-Sleep -Seconds 3
    Start-Sleep -Seconds 2
    $refused = (@($script:dialogs) -join " ") -like "*already in the list*" -and (Get-Text) -like "*Ravindra*"
    Invoke-Click "a" "Settle up"
    $onSettle = Test-Payments @("Ravindra pays Asha ${rs}200")
    Save-Shot "check-10-settle"
    Invoke-Click "a.back"
    $onCard -and $refused -and $onSettle
  }
  Invoke-Check 11 "Are you sure only above 50,000" {
    Invoke-Click "a" "All trips"
    Open-NewTrip "Big test" $three
    Add-Expense "50000" "Villa" "Asha"
    Start-Sleep -Seconds 3
    $noAsk = (Get-Count "dialog") -eq 0 -and (Get-Count ".expense") -eq 1
    Add-Expense "50001" "Boat" "Asha"
    Start-Sleep -Seconds 3
    $asked = (Get-Count "dialog") -eq 1
    Save-Shot "check-11-popup"
    Invoke-Click "dialog button" "Cancel"
    Start-Sleep -Seconds 1
    Invoke-Click "a.back"
    $cancelled = (Get-Count ".expense") -eq 1
    Add-Expense "50001" "Boat" "Asha"
    Start-Sleep -Seconds 3
    Invoke-Click "dialog button.confirm"
    Start-Sleep -Seconds 3
    Save-Shot "check-11"
    $noAsk -and $asked -and $cancelled -and (Get-Count ".expense") -eq 2
  }
  Invoke-Check 12 "WhatsApp opens with the message typed" {
    Invoke-Click "a" "All trips"
    Open-NewTrip "Chat test" $three
    Add-Expense "900" "Taxi" "Asha"
    Invoke-Click "a" "Settle up"
    Save-Shot "check-12"
    Invoke-Click "a.remind"
    $tab = $null
    for ($i = 0; $i -lt 20 -and -not $tab; $i++) {
      Start-Sleep -Milliseconds 500
      $tab = (Invoke-RestMethod "http://127.0.0.1:9333/json") | ForEach-Object { $_ } | Where-Object { $_.type -eq "page" -and $_.url -match "wa\.me|whatsapp\.com" } | Select-Object -First 1
    }
    if (-not $tab) { throw "WhatsApp did not open" }
    $typed = [uri]::UnescapeDataString($tab.url.Replace("+", " "))
    Start-Sleep -Seconds 2
    Invoke-RestMethod "http://127.0.0.1:9333/json/close/$($tab.id)" | Out-Null
    Send-Cdp "Page.bringToFront" | Out-Null
    $typed -like "*You owe me ${rs}300 for Chat test*"
  }
  Invoke-Check 13 "UPI asks for the ID, then opens a link with the amount" {
    $script:opened.Clear()
    Invoke-Click "button.upi"
    Write-Keys "#upi-id" "wrong"
    Invoke-Click "dialog button.confirm"
    $refused = (Get-Text) -like "*looks like name@bank*"
    Clear-Box "#upi-id" 5
    Write-Keys "#upi-id" "asha@okbank"
    Save-Shot "check-13-popup"
    Invoke-Click "dialog button.confirm"
    Start-Sleep -Seconds 1
    Save-Shot "check-13"
    $link = @($script:opened) | Where-Object { $_ -like "upi://*" } | Select-Object -First 1
    $refused -and $link -like "upi://pay?pa=asha%40okbank*" -and $link -like "*&am=300&cu=INR*"
  }
  Invoke-Check 14 "Category labels and totals" {
    Invoke-Click "a.back"
    Invoke-Click "a" "All trips"
    Open-NewTrip "Category test" $three
    Add-Expense "100" "Masala Chai" "Asha" @() "Food"
    Add-Expense "200" "Train" "Asha" @() "Travel"
    Add-Expense "300" "Hostel" "Asha" @() "Stay"
    Add-Expense "40" "Tips" "Asha"
    Save-Shot "check-14"
    $totals = Read-Page "Array.prototype.map.call(document.querySelectorAll('.total-tile strong'),function(e){return e.textContent}).join(' ')"
    $labels = Read-Page "Array.prototype.map.call(document.querySelectorAll('.expense .tag'),function(e){return e.textContent}).join(' ')"
    $totals -eq "${rs}100 ${rs}200 ${rs}300 ${rs}40" -and $labels -eq "Other Stay Travel Food"
  }
  Invoke-Check 15 "Search expenses by name" {
    Write-Keys "#search" "chai"
    $one = (Get-Count ".expense") -eq 1
    Save-Shot "check-15"
    Clear-Box "#search" 4
    Write-Keys "#search" "zzz"
    $none = (Get-Count ".expense") -eq 0 -and (Get-Text) -like "*No expenses match*"
    Clear-Box "#search" 3
    Start-Sleep -Seconds 1
    Save-Shot "check-15-cleared" $false
    $one -and $none -and (Get-Count ".expense") -eq 4
  }

  # The test browser is thrown away at the end. The trips it made online are removed
  # from the database in a separate step (they use the names Goa, Empty test, and so on).
  $left = "Test trips were left in the database for the separate clean-up step."
  Write-Output $left
}
finally {
  $header = @("# Acceptance results - $date (run $run)", "", "Checks: docs/ACCEPTANCE.md. Screenshots: tests/screenshots/$date-run$run/", "")
  Set-Content -Path $results -Value ($header + ($lines | Sort-Object { [int]($_ -split '\.')[0] }) + @("", "$left")) -Encoding UTF8
  try { Send-Cdp "Browser.close" | Out-Null } catch {}
  Write-Output "Saved: $results"
}
