<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

function darts_render_login(string $csrfToken, string $message = ''): void
{
    $safeMessage = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $safeToken = htmlspecialchars($csrfToken, ENT_QUOTES, 'UTF-8');
    header('Content-Type: text/html; charset=utf-8');
    $html = <<<'HTML'
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Darts Recorder Sign In</title>
  <link rel="stylesheet" href="/darts-recorder/styles.css">
</head>
<body>
  <main class="page-shell">
    <section class="intro">
      <p class="eyebrow">DARTS ANALYTICS</p>
      <h1>Protected recorder</h1>
      <p>Enter the shared recorder password to continue.</p>
    </section>
    <section class="panel setup-panel">
      <form class="recorder-login-form" method="post" action="/analytics/darts/input">
        <input type="hidden" name="action" value="login">
        <input type="hidden" name="csrf_token" value="{{token}}">
        <label>Shared password
          <input type="password" name="password" autocomplete="current-password" maxlength="1024" required>
        </label>
        <p class="status-message is-error" role="alert">{{message}}</p>
        <button class="button button-primary" type="submit">Continue</button>
      </form>
    </section>
  </main>
</body>
</html>
HTML;
    echo str_replace(['{{token}}', '{{message}}'], [$safeToken, $safeMessage], $html);
}

function darts_render_protected_recorder(string $csrfToken): void
{
    $htmlPath = __DIR__ . '/../web/index.html';
    $html = file_get_contents($htmlPath);
    if (!is_string($html)) {
        throw new RuntimeException('Recorder interface could not be loaded.');
    }
    if (!str_contains($html, '<link rel="stylesheet" href="styles.css">')
        || !str_contains($html, '<script src="app.js" defer></script>')
        || !str_contains($html, '<span class="prototype-label">')
        || !str_contains($html, '</header>')) {
        throw new RuntimeException('Recorder interface does not match the protected page template.');
    }

    $token = htmlspecialchars($csrfToken, ENT_QUOTES, 'UTF-8');
    $html = str_replace(
        '<link rel="stylesheet" href="styles.css">',
        '<link rel="stylesheet" href="/darts-recorder/styles.css?v=8">',
        $html,
    );
    $html = str_replace(
        '<script src="app.js" defer></script>',
        '<meta name="darts-api-url" content="/analytics/darts/api/games"><meta name="darts-directory-url" content="/analytics/darts/api/directory"><meta name="darts-csrf-token" content="' . $token . '"><script src="/darts-recorder/app.js?v=11" defer></script>',
        $html,
    );
    $html = preg_replace(
        '/<span class="prototype-label">.*?<\/span>/s',
        '<span class="prototype-label">Protected recorder</span>',
        $html,
        1,
    );
    if (!is_string($html)) {
        throw new RuntimeException('Protected recorder markup could not be prepared.');
    }
    $signoutForm = '<form method="post" action="/analytics/darts/input" class="recorder-signout">'
        . '<input type="hidden" name="action" value="logout">'
        . '<input type="hidden" name="csrf_token" value="' . $token . '">'
        . '<button class="button button-tertiary" type="submit">Sign out</button></form></header>';
    $html = str_replace('</header>', $signoutForm, $html);
    header('Content-Type: text/html; charset=utf-8');
    echo $html;
}

function darts_serve_recorder(): void
{
    darts_require_https();
    darts_add_security_headers();

    try {
        $config = darts_load_config();
        darts_start_session();
        $message = '';

        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
            if (!darts_origin_is_valid($config)) {
                http_response_code(403);
                echo 'Request origin was not accepted.';
                return;
            }
            $providedToken = $_POST['csrf_token'] ?? '';
            $expectedToken = $_SESSION['darts_csrf_token'] ?? '';
            if (!is_string($providedToken) || !is_string($expectedToken)
                || !hash_equals($expectedToken, $providedToken)) {
                http_response_code(403);
                echo 'Request verification failed. Reload the page and try again.';
                return;
            }

            $action = $_POST['action'] ?? '';
            if ($action === 'logout' && !empty($_SESSION['darts_authenticated'])) {
                $_SESSION = [];
                if (!session_regenerate_id(true)) {
                    throw new RuntimeException('Could not rotate the recorder session on sign-out.');
                }
                $_SESSION['darts_csrf_token'] = bin2hex(random_bytes(32));
                header('Location: /analytics/darts/input', true, 303);
                return;
            }
            if ($action !== 'login') {
                http_response_code(400);
                echo 'Unsupported recorder action.';
                return;
            }

            if (darts_login_rate_limited($config)) {
                $message = 'Too many attempts from this connection. Try again after 15 minutes.';
                darts_render_login($_SESSION['darts_csrf_token'], $message);
                return;
            }
            $password = $_POST['password'] ?? '';
            if (is_string($password)
                && strlen($password) <= 1024
                && password_verify($password, $config['recorder_password_hash'])) {
                if (!session_regenerate_id(true)) {
                    throw new RuntimeException('Could not rotate the recorder session after sign-in.');
                }
                darts_login_rate_limited($config, clear: true);
                $_SESSION['darts_authenticated'] = true;
                $_SESSION['darts_csrf_token'] = bin2hex(random_bytes(32));
                header('Location: /analytics/darts/input', true, 303);
                return;
            }

            $blocked = darts_login_rate_limited($config, recordFailure: true);
            $message = $blocked
                ? 'Too many attempts from this connection. Try again after 15 minutes.'
                : 'The password was not accepted.';
        } elseif (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
            header('Allow: GET, POST');
            http_response_code(405);
            echo 'Method not allowed.';
            return;
        }

        if (!empty($_SESSION['darts_authenticated'])) {
            darts_render_protected_recorder($_SESSION['darts_csrf_token']);
            return;
        }
        darts_render_login($_SESSION['darts_csrf_token'], $message);
    } catch (Throwable $error) {
        darts_log_failure($error);
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'The darts recorder is temporarily unavailable.';
    }
}
