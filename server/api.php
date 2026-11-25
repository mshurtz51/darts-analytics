<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/validator.php';
require_once __DIR__ . '/submission.php';

function darts_handle_game_submission(): void
{
    darts_require_https();
    darts_add_security_headers();

    try {
        $config = darts_load_config();
        darts_start_session();
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            header('Allow: POST');
            darts_json_response(405, ['error' => 'Only POST requests are accepted.']);
        }
        if (empty($_SESSION['darts_authenticated'])) {
            darts_json_response(401, ['error' => 'Your recorder session has expired. Sign in again.']);
        }
        if (!darts_origin_is_valid($config)) {
            darts_json_response(403, ['error' => 'The request origin was not accepted.']);
        }
        if (!darts_csrf_is_valid()) {
            darts_json_response(403, ['error' => 'Request verification failed. Reload the recorder and try again.']);
        }

        $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
        if ($contentType !== 'application/json') {
            darts_json_response(415, ['error' => 'Submit the game as JSON.']);
        }
        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($contentLength > 1_000_000) {
            darts_json_response(413, ['error' => 'The game submission is too large.']);
        }
        $body = file_get_contents('php://input', false, null, 0, 1_000_001);
        if (!is_string($body) || $body === '' || strlen($body) > 1_000_000) {
            darts_json_response(400, ['error' => 'The game submission is empty or too large.']);
        }
        try {
            $input = json_decode($body, true, 64, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            darts_json_response(400, ['error' => 'The game submission is not valid JSON.']);
        }
        if (!is_array($input)) {
            darts_json_response(400, ['error' => 'The game submission must be a JSON object.']);
        }

        try {
            $game = darts_validate_submission($input);
        } catch (InvalidArgumentException $error) {
            darts_json_response(422, ['error' => $error->getMessage()]);
        }

        $pdo = darts_open_database($config);
        $result = darts_store_submission($pdo, $game);
        darts_json_response(200, [
            'ok' => true,
            'duplicate' => $result['duplicate'],
            'gameId' => $result['game_id'],
            'submittedAt' => $result['submitted_at'],
        ]);
    } catch (DartsIdempotencyConflict $error) {
        darts_json_response(409, ['error' => $error->getMessage()]);
    } catch (PDOException $error) {
        darts_log_failure($error);
        darts_json_response(503, ['error' => 'The game could not be saved. Check the database service and try again.']);
    } catch (Throwable $error) {
        darts_log_failure($error);
        darts_json_response(500, ['error' => 'The game could not be processed. No success was recorded.']);
    }
}
