<?php
/**
 * OSP Hours Tracker - Audit log viewer endpoint.
 * Actions: get_recent
 *
 * @package OSPTracker
 */

require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/jwt_helpers.php';

$jwtPayload = require_auth($config);
$action     = $data['action'] ?? '';

switch ($action) {

    /**
     * @action      get_recent
     * @access      Admin only.
     * @description Reads api/server.log (one line per entry, format
     *              "YYYY-MM-DD HH:MM:SS : message", written by log_info())
     *              and returns the most recent entries first, optionally
     *              filtered by a case-insensitive substring search, with
     *              offset/limit pagination.
     *
     *              To bound memory use on an unrotated, unboundedly-growing
     *              log file, at most the last 2MB of the file is read; if
     *              the file is bigger than that, `truncated` is true and
     *              older entries are not available through this endpoint
     *              (read server.log directly on the server for full history).
     *
     * @param  string $search  Optional case-insensitive substring filter.
     * @param  int    $limit   Max entries to return (default 50, max 200).
     * @param  int    $offset  Entries to skip, after filtering (default 0).
     * @return array {
     *   entries: array[] { timestamp: string, message: string },
     *   total: int,       Count after filtering, before offset/limit.
     *   truncated: bool   True if older entries were cut off by the 2MB cap.
     * }
     * @throws 403  If caller is not an admin.
     */
    case 'get_recent':
        require_admin($jwtPayload);
        $search = trim($data['search'] ?? '');
        $limit  = min((int)($data['limit'] ?? 50), 200);
        if ($limit <= 0) $limit = 50;
        $offset = max((int)($data['offset'] ?? 0), 0);

        $logFile   = __DIR__ . '/server.log';
        $entries   = [];
        $truncated = false;

        if (file_exists($logFile)) {
            $maxBytes = 2 * 1024 * 1024;
            $size     = filesize($logFile);
            $handle   = fopen($logFile, 'r');
            if ($size > $maxBytes) {
                fseek($handle, -$maxBytes, SEEK_END);
                fgets($handle); // discard partial first line
                $truncated = true;
            }
            $raw   = stream_get_contents($handle);
            fclose($handle);
            $lines = array_filter(explode("\n", $raw), function ($l) { return trim($l) !== ''; });
            $lines = array_reverse($lines);

            foreach ($lines as $line) {
                if ($search !== '' && stripos($line, $search) === false) continue;
                if (preg_match('/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}) : (.*)$/', $line, $m)) {
                    $entries[] = ['timestamp' => $m[1], 'message' => $m[2]];
                } else {
                    $entries[] = ['timestamp' => '', 'message' => $line];
                }
            }
        }

        $total = count($entries);
        $page  = array_slice($entries, $offset, $limit);

        send_response(['entries' => $page, 'total' => $total, 'truncated' => $truncated]);
        break;

    default:
        send_response('Unknown action.', 400);
}
