<?php
declare(strict_types=1);

function darts_require_https(): void
{
    $https = isset($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off';
    if (!$https && (int) ($_SERVER['SERVER_PORT'] ?? 0) !== 443) {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo 'The darts recorder is unavailable until HTTPS is active.';
        exit;
    }
}

function darts_load_config(): array
{
    $configuredPath = getenv('DARTS_CONFIG_FILE');
    $path = is_string($configuredPath) && $configuredPath !== ''
        ? $configuredPath
        : dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'darts-analytics-config.php';

    if (!is_file($path) || !is_readable($path)) {
        throw new RuntimeException('Darts application configuration is missing.');
    }

    $config = require $path;
    $required = [
        'database_dsn',
        'database_user',
        'database_password',
        'recorder_password_hash',
        'site_origin',
    ];
    if (!is_array($config)) {
        throw new RuntimeException('Darts application configuration is invalid.');
    }
    foreach ($required as $key) {
        if (!isset($config[$key]) || !is_string($config[$key]) || $config[$key] === '') {
            throw new RuntimeException('Darts application configuration is incomplete.');
        }
    }
    if (!str_starts_with($config['database_dsn'], 'mysql:')
        || !str_starts_with($config['site_origin'], 'https://')) {
        throw new RuntimeException('Darts application configuration is invalid.');
    }
    $config['_config_path'] = $path;

    return $config;
}

function darts_login_rate_limited(array $config, bool $recordFailure = false, bool $clear = false): bool
{
    $path = dirname($config['_config_path']) . DIRECTORY_SEPARATOR . '.darts-login-attempts.json';
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        throw new RuntimeException('Could not open private login rate-limit storage.');
    }

    try {
        if (!chmod($path, 0600)) {
            throw new RuntimeException('Could not secure private login rate-limit storage.');
        }
        if (!flock($handle, LOCK_EX)) {
            throw new RuntimeException('Could not lock private login rate-limit storage.');
        }
        rewind($handle);
        $contents = stream_get_contents($handle);
        if (!is_string($contents)) {
            throw new RuntimeException('Could not read private login rate-limit storage.');
        }
        $attemptsByClient = $contents === ''
            ? []
            : json_decode($contents, true, 16, JSON_THROW_ON_ERROR);
        if (!is_array($attemptsByClient)) {
            throw new RuntimeException('Private login rate-limit storage is invalid.');
        }

        $now = time();
        $cutoff = $now - 900;
        foreach ($attemptsByClient as $clientKey => $attempts) {
            if (!is_array($attempts)) {
                unset($attemptsByClient[$clientKey]);
                continue;
            }
            $attemptsByClient[$clientKey] = array_values(array_filter(
                $attempts,
                static fn (mixed $timestamp): bool => is_int($timestamp) && $timestamp >= $cutoff,
            ));
            if ($attemptsByClient[$clientKey] === []) {
                unset($attemptsByClient[$clientKey]);
            }
        }

        $address = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        $clientKey = hash('sha256', $config['recorder_password_hash'] . "\0" . $address);
        $attempts = $attemptsByClient[$clientKey] ?? [];
        if ($clear) {
            unset($attemptsByClient[$clientKey]);
            $blocked = false;
        } else {
            $blocked = count($attempts) >= 5;
            if ($recordFailure && !$blocked) {
                $attempts[] = $now;
                $attemptsByClient[$clientKey] = $attempts;
                $blocked = count($attempts) >= 5;
            }
        }

        if (count($attemptsByClient) > 2000) {
            $attemptsByClient = array_slice($attemptsByClient, -2000, null, true);
        }
        $serialized = json_encode($attemptsByClient, JSON_THROW_ON_ERROR);
        rewind($handle);
        if (!ftruncate($handle, 0) || fwrite($handle, $serialized) !== strlen($serialized)) {
            throw new RuntimeException('Could not update private login rate-limit storage.');
        }
        return $blocked;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

function darts_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    if (ini_set('session.use_strict_mode', '1') === false
        || ini_set('session.use_only_cookies', '1') === false) {
        throw new RuntimeException('Could not apply secure recorder session settings.');
    }
    session_name('darts_recorder');
    if (!session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/analytics/darts/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Strict',
    ])) {
        throw new RuntimeException('Could not apply secure recorder cookie settings.');
    }
    if (!session_start()) {
        throw new RuntimeException('Could not start the recorder session.');
    }
    if (!isset($_SESSION['darts_csrf_token'])) {
        $_SESSION['darts_csrf_token'] = bin2hex(random_bytes(32));
    }
}

function darts_add_security_headers(): void
{
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    header('Content-Security-Policy: default-src \'self\'; base-uri \'none\'; form-action \'self\'; frame-ancestors \'none\'; object-src \'none\'; script-src \'self\'; style-src \'self\'; connect-src \'self\'');
}

function darts_origin_is_valid(array $config): bool
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    return is_string($origin) && hash_equals($config['site_origin'], $origin);
}

function darts_csrf_is_valid(): bool
{
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $expected = $_SESSION['darts_csrf_token'] ?? '';
    return is_string($provided)
        && is_string($expected)
        && $provided !== ''
        && hash_equals($expected, $provided);
}

function darts_open_database(array $config): PDO
{
    return new PDO(
        $config['database_dsn'],
        $config['database_user'],
        $config['database_password'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    );
}

function darts_json_response(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function darts_log_failure(Throwable $error): void
{
    error_log('Darts recorder error: ' . $error->getMessage());
}
