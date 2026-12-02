<?php
declare(strict_types=1);

return [
    'database_dsn' => 'mysql:host=localhost;dbname=REPLACE_WITH_DEDICATED_DATABASE;charset=utf8mb4',
    'database_user' => 'REPLACE_WITH_DEDICATED_DATABASE_USER',
    'database_password' => 'REPLACE_WITH_DATABASE_PASSWORD',
    'recorder_password_hash' => 'REPLACE_WITH_PASSWORD_HASH',
    'site_origin' => 'https://madisynshurtz.com',
    'public_dashboard_from_utc' => null, // Set after test submissions, before publishing real games.
];
