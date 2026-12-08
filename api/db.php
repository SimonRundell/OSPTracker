<?php
/**
 * OSP Hours Tracker - Database bootstrap.
 *
 * Required second, after cors.php, in every endpoint. Reads .config.json,
 * opens the DB connection, parses the JSON request body, and provides
 * shared helper functions used by every endpoint.
 *
 * @package OSPTracker
 */

// Load configuration
$configFile = __DIR__ . '/.config.json';
if (!file_exists($configFile)) {
    http_response_code(500);
    echo json_encode(['error' => 'Configuration file not found.']);
    exit();
}
$config = json_decode(file_get_contents($configFile), true);

// Database connection
// dbport is optional — most hosts (Hostinger, Dreamhost) use the MySQL/MariaDB
// default of 3306, but a local dev stack may run on a different port.
$mysqli = new mysqli(
    $config['servername'],
    $config['username'],
    $config['password'],
    $config['dbname'],
    (int)($config['dbport'] ?? 3306)
);

if ($mysqli->connect_error) {
    log_info('DB connection failed: ' . $mysqli->connect_error);
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed.']);
    exit();
}
$mysqli->set_charset('utf8mb4');

// Read request body
$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput, true) ?? [];

/**
 * Send a JSON response and exit.
 *
 * @param mixed $payload  Data to encode, or a plain string message.
 * @param int   $status   HTTP status code (default 200).
 * @return void
 */
function send_response($payload, int $status = 200): void
{
    http_response_code($status);
    if (is_string($payload)) {
        echo json_encode(['message' => $payload]);
    } else {
        echo json_encode($payload);
    }
    exit();
}

/**
 * Write a line to server.log in the current working directory.
 *
 * @param string $log  Message to log.
 * @return void
 */
function log_info(string $log): void
{
    $currentDirectory = getcwd();
    $file = $currentDirectory . '/server.log';
    $currentDateTime = date('Y-m-d H:i:s');
    file_put_contents($file, $currentDateTime . ' : ' . $log . PHP_EOL, FILE_APPEND);
}

log_info('Request: ' . ($_SERVER['REQUEST_METHOD'] ?? '') . ' ' . ($_SERVER['REQUEST_URI'] ?? ''));
