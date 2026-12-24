<?php
// The passcode lock on the dashboard with the streamer's panel (dashboard.html?streamer).
// .htaccess sends dashboard.html here whenever its address has a ?something; without ?streamer
// the page is handed over as usual.
//
//   - A passcode's time starts the first time it's typed. When it runs out the server stops
//     handing the page over, and a page that's already open locks itself.
//   - passes.php lists the passcodes, scrambled (bcrypt): this code is public, so the real ones
//     are never written here. Make one: htpasswd -nbB -C 11 x THECODE  (the part after "x:")
//   - When each one was first used is kept in ss-passes/, beside public_html, off the web.
//   - On the test site it only locks with &passtest as well, so the page can be worked on there.

function asked(string $want): bool {
  foreach (explode('&', $_SERVER['QUERY_STRING'] ?? '') as $part) {
    if (urldecode(explode('=', $part, 2)[0]) === $want) return true;
  }
  return false;
}

$onTest = (bool) preg_match('/^test\./i', $_SERVER['HTTP_HOST'] ?? '');
$page = __DIR__ . '/dashboard.html';
header('Content-Type: text/html; charset=utf-8');

if (!asked('streamer') || ($onTest && !asked('passtest'))) {
  header('Cache-Control: no-cache');
  readfile($page);
  exit;
}

header('Cache-Control: no-store, private');
header('X-LiteSpeed-Cache-Control: no-cache');
header('X-Robots-Tag: noindex, nofollow');

$passes = require __DIR__ . '/passes.php';
$dir = preg_replace('#/public_html(/.*)?$#', '', __DIR__) . '/ss-passes';
const COOKIE = 'ssPass';

// Reads a pass's start time and key; with $start, starts its clock if it hasn't begun.
function passState(string $dir, string $id, bool $start): ?array {
  if (!is_dir($dir) && !@mkdir($dir, 0700, true)) return null;
  $f = @fopen("$dir/$id.json", 'c+');
  if (!$f || !flock($f, LOCK_EX)) return null;
  $s = json_decode(stream_get_contents($f), true);
  if (!is_array($s) && $start) {
    $s = ['at' => time(), 'key' => bin2hex(random_bytes(24))];
    $json = json_encode($s);
    rewind($f);
    if (fwrite($f, $json) !== strlen($json) || !fflush($f)) $s = null;
  }
  fclose($f);
  return is_array($s) ? $s : null;
}

$say = '';
$left = 0;

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $typed = $_POST['code'] ?? '';
  $typed = is_string($typed) ? strtoupper(preg_replace('/[^A-Za-z0-9]/', '', substr($typed, 0, 40))) : '';
  $say = "That passcode isn't right. Check it and try again.";
  foreach ($passes as $id => $p) {
    if ($typed === '' || !password_verify($typed, $p['hash'])) continue;
    $s = passState($dir, $id, true);
    if (!$s) { $say = "Something went wrong on our side. Try again in a minute."; break; }
    if (time() >= $s['at'] + $p['seconds']) { $say = 'That passcode has run out.'; break; }
    setcookie(COOKIE, "$id.{$s['key']}", ['expires' => $s['at'] + $p['seconds'] + 86400, 'path' => '/',
      'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
    header('Location: ' . '/dashboard.html?' . ($onTest ? 'streamer&passtest' : 'streamer'), true, 303);
    exit;
  }
} else {
  $had = $_COOKIE[COOKIE] ?? '';
  [$id, $key] = array_pad(explode('.', is_string($had) ? $had : '', 2), 2, '');
  if (isset($passes[$id]) && ($s = passState($dir, $id, false)) && hash_equals($s['key'], $key)) {
    $left = $s['at'] + $passes[$id]['seconds'] - time();
    if ($left <= 0) $say = "Time's up. This passcode has run out.";
  }
}

if ($left > 0) {
  $lock = '<script>(() => { const end = Date.now() + ' . $left * 1000 . '; setInterval(() => { '
    . 'if (Date.now() >= end) { document.documentElement.remove(); location.reload(); } }, 1000); })();</script>';
  echo preg_replace('/<head>/', '<head>' . $lock, file_get_contents($page), 1);
  exit;
}
http_response_code($say && $_SERVER['REQUEST_METHOD'] === 'POST' ? 403 : 401);
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<link rel="icon" href="/brand/mark.svg" type="image/svg+xml">
<title>Passcode · StreamSpace</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #04060c; color: #d9d9e3; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  form { width: min(340px, calc(100vw - 40px)); display: grid; gap: 14px; }
  h1 { margin: 0; font-size: 26px; line-height: 1.2; color: #fff; }
  p { margin: 0; color: #ff9d9d; }
  label { color: #b9b9c8; }
  div { display: flex; }
  input, button { font: inherit; border: 0; padding: 12px 14px; }
  input { flex: 1; min-width: 0; color: #fff; background: rgba(255, 255, 255, .08); border-radius: 3px 0 0 3px; letter-spacing: .08em; text-transform: uppercase; }
  button { font-weight: 600; color: #fff; background: #7a5ad8; border-radius: 0 3px 3px 0; cursor: pointer; }
  input:focus-visible, button:focus-visible { outline: 2px solid #b9a6ff; outline-offset: 2px; }
</style>
</head>
<body>
<form method="post">
  <h1>StreamSpace dashboard</h1>
  <label for="code">Type your passcode to open it.</label>
  <div><input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" required autofocus><button>Open</button></div>
  <?php if ($say) echo '<p role="alert">' . htmlspecialchars($say) . '</p>'; ?>
</form>
</body>
</html>
