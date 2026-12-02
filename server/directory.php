<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/validator.php';
require_once __DIR__ . '/submission.php';

function darts_handle_directory(): void
{
    darts_require_https();
    darts_add_security_headers();

    try {
        $config = darts_load_config();
        darts_start_session();
        $method = $_SERVER['REQUEST_METHOD'] ?? '';
        if ($method !== 'GET' && $method !== 'POST') {
            header('Allow: GET, POST');
            darts_json_response(405, ['error' => 'Only GET and POST requests are accepted.']);
        }
        if (empty($_SESSION['darts_authenticated'])) {
            darts_json_response(401, ['error' => 'Your recorder session has expired. Sign in again.']);
        }
        if ($method === 'POST') {
            if (!darts_origin_is_valid($config) || !darts_csrf_is_valid()) {
                darts_json_response(403, ['error' => 'Request verification failed. Reload the recorder and try again.']);
            }
            $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
            if ($contentType !== 'application/json') {
                darts_json_response(415, ['error' => 'Send the directory update as JSON.']);
            }
            $body = file_get_contents('php://input', false, null, 0, 4097);
            if (!is_string($body) || $body === '' || strlen($body) > 4096) {
                darts_json_response(400, ['error' => 'The directory update is empty or too large.']);
            }
            try {
                $input = json_decode($body, true, 16, JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                darts_json_response(400, ['error' => 'The directory update is not valid JSON.']);
            }
            if (!is_array($input)) {
                darts_json_response(400, ['error' => 'The directory update must be a JSON object.']);
            }
            try {
                $kind = $input['kind'] ?? null;
                if ($kind === 'player') {
                    $displayName = darts_text($input['displayName'] ?? null, 80);
                    $username = darts_username($input['username'] ?? null);
                } elseif ($kind === 'location') {
                    $location = darts_text($input['name'] ?? null, 120);
                } else {
                    darts_invalid('Choose a player or location to add.');
                }
            } catch (InvalidArgumentException $error) {
                darts_json_response(422, ['error' => $error->getMessage()]);
            }
        }

        $pdo = darts_open_database($config);
        if ($method === 'POST') {
            try {
                if ($kind === 'player') {
                    $statement = $pdo->prepare(
                        'INSERT INTO players (player_id, display_name, username) VALUES (?, ?, ?)',
                    );
                    $statement->execute([darts_new_uuid(), $displayName, $username]);
                } else {
                    $statement = $pdo->prepare('INSERT INTO locations (location_name) VALUES (?)');
                    $statement->execute([$location]);
                }
            } catch (PDOException $error) {
                if ((int) ($error->errorInfo[1] ?? 0) !== 1062) {
                    throw $error;
                }
                darts_json_response(409, ['error' => 'That entry already exists. Refresh the shared list and choose it there.']);
            }
        }

        $players = $pdo->query(
            'SELECT player_id AS id, display_name AS displayName, username
             FROM players WHERE is_active = 1 ORDER BY display_name, username',
        )->fetchAll();
        $locations = $pdo->query(
            'SELECT location_name FROM locations ORDER BY location_name',
        )->fetchAll(PDO::FETCH_COLUMN);
        darts_json_response(200, [
            'ok' => true,
            'players' => $players,
            'locations' => $locations,
            'teamSubmissionVersion' => function_exists('darts_team_validation_version')
                && function_exists('darts_team_submission_version')
                && darts_team_validation_version() === 1 && darts_team_submission_version() === 1 ? 1 : 0,
        ]);
    } catch (PDOException $error) {
        darts_log_failure($error);
        darts_json_response(503, ['error' => 'The shared directory is unavailable. Check the database service and try again.']);
    } catch (Throwable $error) {
        darts_log_failure($error);
        darts_json_response(500, ['error' => 'The shared directory could not be processed.']);
    }
}
