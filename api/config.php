<?php
/**
 * OSP Hours Tracker - Frontend config endpoint
 * Returns a safe subset of settings for the React app.
 */

require_once __DIR__ . '/cors.php';

$configFile = __DIR__ . '/.config.json';
if (!file_exists($configFile)) {
    http_response_code(500);
    echo json_encode(['error' => 'Configuration file not found.']);
    exit();
}

$config = json_decode(file_get_contents($configFile), true);
$apiBase = $config['apiBase'] ?? null;

if (!$apiBase) {
    http_response_code(500);
    echo json_encode(['error' => 'apiBase is missing from configuration.']);
    exit();
}

echo json_encode(['apiBase' => $apiBase]);
