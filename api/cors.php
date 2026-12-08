<?php
/**
 * OSP Hours Tracker - CORS bootstrap.
 *
 * Required first, before db.php, in every endpoint. Reflects the request
 * Origin back when it is localhost on any port (so the Vite dev server is
 * accepted regardless of which port it is running on), sets the JSON
 * content type, and handles OPTIONS preflight.
 *
 * @package OSPTracker
 */

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (preg_match('#^https?://localhost(:\d+)?$#', $origin) || preg_match('#^https?://127\.0\.0\.1(:\d+)?$#', $origin)) {
    header("Access-Control-Allow-Origin: $origin");
} else {
    header('Access-Control-Allow-Origin: ' . ($_SERVER['HTTP_HOST'] ?? '*'));
}
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type');
header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit();
}
