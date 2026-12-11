<?php
/**
 * OSP Hours Tracker - Students endpoint.
 * Actions: get_all, get_one, get_for_project, get_profile, create, update, bulk_import, deactivate
 *
 * @package OSPTracker
 * @author  OSP Tracker Development Team
 * @version 1.0.0
 * @see     cors.php        CORS headers, required first.
 * @see     db.php          DB connection, helper functions, required second.
 * @see     jwt_helpers.php JWT authentication and authorisation helpers.
 */

require_once __DIR__ . '/cors.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/jwt_helpers.php';

$jwtPayload = require_auth($config);
$action     = $data['action'] ?? '';

switch ($action) {

    /**
     * @action      get_all
     * @access      Any authenticated staff member.
     * @description Returns all active students ordered by surname, first_name.
     *              Inactive/deactivated students are excluded from this list.
     *
     * @param  void
     * @return array[] { id, candidate_number, cis_ref, surname, first_name,
     *   time_extension_percent, rest_breaks, is_active }
     */
    case 'get_all':
        $result = $mysqli->query(
            "SELECT id, candidate_number, cis_ref, surname, first_name,
                    time_extension_percent, rest_breaks, is_active
             FROM osp_students WHERE is_active=1 ORDER BY surname, first_name"
        );
        $rows = [];
        while ($row = $result->fetch_assoc()) $rows[] = $row;
        send_response($rows);
        break;

    /**
     * @action      get_one
     * @access      Any authenticated staff member.
     * @description Returns a single student record by primary key.
     *
     * @param  int $id  Primary key of the student.
     * @return array { id, candidate_number, cis_ref, surname, first_name,
     *   time_extension_percent, rest_breaks, is_active }
     * @throws 404  No student with that id.
     */
    case 'get_one':
        $id   = (int)($data['id'] ?? 0);
        $stmt = $mysqli->prepare(
            "SELECT id, candidate_number, cis_ref, surname, first_name,
                    time_extension_percent, rest_breaks, is_active
             FROM osp_students WHERE id=?"
        );
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if (!$row) send_response('Student not found.', 404);
        send_response($row);
        break;

    /**
     * @action      get_for_project
     * @access      Any authenticated staff member.
     * @description Returns all students enrolled on a given project, joined with
     *              their running time totals from the student_project_summary view.
     *              Used to populate attendance forms and the project detail page.
     *
     * @param  int $project_id  Primary key of the project.
     * @return array[] Each element: { project_student_id, student_id,
     *   candidate_number, cis_ref, surname, first_name,
     *   time_extension_percent, rest_breaks, notes,
     *   total_minutes_allowed, total_minutes_used, minutes_remaining }
     */
    case 'get_for_project':
        $projectId = (int)($data['project_id'] ?? 0);
        $stmt = $mysqli->prepare(
            "SELECT sps.project_student_id, sps.student_id, sps.candidate_number,
                    sps.cis_ref, sps.surname, sps.first_name,
                    sps.time_extension_percent, sps.rest_breaks, sps.notes,
                    sps.total_minutes_allowed, sps.total_minutes_used, sps.minutes_remaining
             FROM osp_student_project_summary sps
             WHERE sps.project_id = ?
             ORDER BY sps.surname, sps.first_name"
        );
        $stmt->bind_param('i', $projectId);
        $stmt->execute();
        $result = $stmt->get_result();
        $rows   = [];
        while ($row = $result->fetch_assoc()) $rows[] = $row;
        $stmt->close();
        send_response($rows);
        break;

    /**
     * @action      get_profile
     * @access      Any authenticated staff member.
     * @description Returns a student's own record plus every project they are
     *              enrolled on (across all projects, not just one), each with
     *              its own access arrangements and running totals. Used for
     *              the Student Profile view so an exam officer can see a
     *              student's full picture without navigating project by
     *              project.
     *
     * @param  int $student_id  Primary key of the student.
     * @return array {
     *   student: { id, candidate_number, cis_ref, surname, first_name,
     *     time_extension_percent, rest_breaks, is_active },
     *   projects: array[] { project_student_id, project_id, project_name,
     *     year, project_is_active, time_extension_percent, rest_breaks, notes,
     *     total_minutes_allowed, total_minutes_used, minutes_remaining }
     * }
     * @throws 404  No student with that id.
     */
    case 'get_profile':
        $studentId = (int)($data['student_id'] ?? 0);

        $stmt = $mysqli->prepare(
            "SELECT id, candidate_number, cis_ref, surname, first_name,
                    time_extension_percent, rest_breaks, is_active
             FROM osp_students WHERE id=?"
        );
        $stmt->bind_param('i', $studentId);
        $stmt->execute();
        $student = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if (!$student) send_response('Student not found.', 404);

        $projStmt = $mysqli->prepare(
            "SELECT sps.project_student_id, sps.project_id, sps.project_name, sps.year,
                    p.is_active AS project_is_active,
                    sps.time_extension_percent, sps.rest_breaks, sps.notes,
                    sps.total_minutes_allowed, sps.total_minutes_used, sps.minutes_remaining
             FROM osp_student_project_summary sps
             JOIN osp_projects p ON p.id = sps.project_id
             WHERE sps.student_id = ?
             ORDER BY sps.year DESC, sps.project_name"
        );
        $projStmt->bind_param('i', $studentId);
        $projStmt->execute();
        $result   = $projStmt->get_result();
        $projects = [];
        while ($row = $result->fetch_assoc()) $projects[] = $row;
        $projStmt->close();

        send_response(['student' => $student, 'projects' => $projects]);
        break;

    /**
     * @action      create
     * @access      Any authenticated staff member.
     * @description Creates a new student record. candidate_number must be unique
     *              across the system as it is the exam-board identifier.
     *
     * @param  string      $candidate_number  Exam board reference, e.g. LL-000020681.
     *                                        Required. Max 30 characters.
     * @param  string|null $cis_ref           Internal MIS/CIS reference. Optional.
     * @param  string      $surname           Student surname.
     * @param  string      $first_name        Student first name.
     * @param  int         $time_extension_percent  Default extra time for new
     *                                               enrolments: 0, 10, 20, or 25. Optional, default 0.
     * @param  int         $rest_breaks             Default rest breaks for new
     *                                               enrolments: 1 or 0. Optional, default 0.
     * @return array { id: int, message: string }
     * @throws 400  If candidate_number, surname or first_name are absent,
     *              candidate_number exceeds 30 characters, or time_extension_percent
     *              is not one of 0, 10, 20, 25.
     * @throws 409  If candidate_number already exists.
     */
    case 'create':
        $candidateNumber = trim(strip_tags($data['candidate_number'] ?? ''));
        $cisRef          = trim(strip_tags($data['cis_ref']          ?? '')) ?: null;
        $surname         = trim(strip_tags($data['surname']          ?? ''));
        $firstName       = trim(strip_tags($data['first_name']       ?? ''));
        $timeExtensionPercent = (int)($data['time_extension_percent'] ?? 0);
        $restBreaks           = (int)(bool)($data['rest_breaks']      ?? 0);

        if (!$candidateNumber || !$surname || !$firstName) {
            send_response('Candidate number, surname and first name are required.', 400);
        }
        if (strlen($candidateNumber) > 30) {
            send_response('Candidate number must be 30 characters or fewer.', 400);
        }
        if (!in_array($timeExtensionPercent, [0,10,20,25])) {
            send_response('time_extension_percent must be 0, 10, 20, or 25.', 400);
        }

        $stmt = $mysqli->prepare(
            "INSERT INTO osp_students (candidate_number, cis_ref, surname, first_name, time_extension_percent, rest_breaks)
             VALUES (?, ?, ?, ?, ?, ?)"
        );
        $stmt->bind_param('ssssii', $candidateNumber, $cisRef, $surname, $firstName, $timeExtensionPercent, $restBreaks);
        if (!$stmt->execute()) {
            log_info("Student create error: " . $stmt->error);
            send_response('Could not create student. Candidate number may already exist.', 409);
        }
        $newId = $stmt->insert_id;
        $stmt->close();
        send_response(['id' => $newId, 'message' => 'Student created.']);
        break;

    /**
     * @action      update
     * @access      Any authenticated staff member.
     * @description Updates a student's identifiers and name fields.
     *
     * @param  int         $id               Primary key.
     * @param  string      $candidate_number Updated exam board reference.
     * @param  string|null $cis_ref          Updated CIS reference (or empty to clear).
     * @param  string      $surname          Updated surname.
     * @param  string      $first_name       Updated first name.
     * @param  int         $time_extension_percent  Updated default for new
     *                                               enrolments: 0, 10, 20, or 25.
     * @param  int         $rest_breaks             Updated default for new enrolments.
     * @return array { message: string }
     * @throws 400  Validation failure.
     */
    case 'update':
        $id              = (int)($data['id']               ?? 0);
        $candidateNumber = trim(strip_tags($data['candidate_number'] ?? ''));
        $cisRef          = trim(strip_tags($data['cis_ref']          ?? '')) ?: null;
        $surname         = trim(strip_tags($data['surname']          ?? ''));
        $firstName       = trim(strip_tags($data['first_name']       ?? ''));
        $timeExtensionPercent = (int)($data['time_extension_percent'] ?? 0);
        $restBreaks           = (int)(bool)($data['rest_breaks']      ?? 0);

        if (!$candidateNumber || !$surname || !$firstName) {
            send_response('Candidate number, surname and first name are required.', 400);
        }
        if (!in_array($timeExtensionPercent, [0,10,20,25])) {
            send_response('time_extension_percent must be 0, 10, 20, or 25.', 400);
        }

        $stmt = $mysqli->prepare(
            "UPDATE osp_students SET candidate_number=?, cis_ref=?, surname=?, first_name=?,
             time_extension_percent=?, rest_breaks=? WHERE id=?"
        );
        $stmt->bind_param('ssssiii', $candidateNumber, $cisRef, $surname, $firstName, $timeExtensionPercent, $restBreaks, $id);
        $stmt->execute();
        $stmt->close();
        send_response(['message' => 'Student updated.']);
        break;

    /**
     * @action      bulk_import
     * @access      Any authenticated staff member.
     * @description Creates multiple student records in one call, e.g. from a
     *              CSV/Excel file parsed client-side. Each row is validated and
     *              inserted independently — one bad or duplicate row does not
     *              abort the rest of the batch. A row whose candidate_number
     *              already exists is skipped (never overwritten); use the
     *              regular update action to change an existing student.
     *
     * @param  array $students  Array of { candidate_number: string,
     *                          cis_ref?: string, surname: string,
     *                          first_name: string } objects. Max 1000 rows.
     * @return array {
     *   inserted: int, skipped: int, failed: int,
     *   results: array[] { row: int, candidate_number: string,
     *                       status: 'created'|'skipped'|'error', message?: string }
     * }
     * @throws 400  students is absent, not an array, or exceeds 1000 rows.
     */
    case 'bulk_import':
        $rows = $data['students'] ?? [];

        if (!is_array($rows) || count($rows) === 0) {
            send_response('students array is required.', 400);
        }
        if (count($rows) > 1000) {
            send_response('Too many rows in one import (max 1000).', 400);
        }

        $insStmt = $mysqli->prepare(
            "INSERT INTO osp_students (candidate_number, cis_ref, surname, first_name)
             VALUES (?, ?, ?, ?)"
        );

        $results  = [];
        $inserted = 0;
        $skipped  = 0;
        $failed   = 0;

        foreach ($rows as $i => $row) {
            $rowNum          = $i + 1;
            $candidateNumber = trim(strip_tags((string)($row['candidate_number'] ?? '')));
            $cisRef          = trim(strip_tags((string)($row['cis_ref']          ?? ''))) ?: null;
            $surname         = trim(strip_tags((string)($row['surname']          ?? '')));
            $firstName       = trim(strip_tags((string)($row['first_name']       ?? '')));

            if (!$candidateNumber || !$surname || !$firstName || strlen($candidateNumber) > 30) {
                $failed++;
                $results[] = [
                    'row' => $rowNum, 'candidate_number' => $candidateNumber, 'status' => 'error',
                    'message' => 'Candidate number (max 30 chars), surname and first name are required.',
                ];
                continue;
            }

            $insStmt->bind_param('ssss', $candidateNumber, $cisRef, $surname, $firstName);
            if ($insStmt->execute()) {
                $inserted++;
                $results[] = ['row' => $rowNum, 'candidate_number' => $candidateNumber, 'status' => 'created'];
            } elseif ($insStmt->errno === 1062) {
                $skipped++;
                $results[] = [
                    'row' => $rowNum, 'candidate_number' => $candidateNumber, 'status' => 'skipped',
                    'message' => 'Candidate number already exists.',
                ];
            } else {
                $failed++;
                log_info("Bulk import row $rowNum error: " . $insStmt->error);
                $results[] = [
                    'row' => $rowNum, 'candidate_number' => $candidateNumber, 'status' => 'error',
                    'message' => 'Could not create student.',
                ];
            }
        }
        $insStmt->close();

        log_info("Bulk student import: inserted=$inserted skipped=$skipped failed=$failed by staff_id={$jwtPayload['sub']}");
        send_response(['inserted' => $inserted, 'skipped' => $skipped, 'failed' => $failed, 'results' => $results]);
        break;

    /**
     * @action      deactivate
     * @access      Admin only.
     * @description Soft-deactivates a student (sets is_active = 0). The student
     *              record and all historical attendance data are preserved.
     *              Deactivated students no longer appear in enrolment or
     *              attendance lists.
     *
     * @param  int $id  Primary key of the student to deactivate.
     * @return array { message: string }
     * @throws 403  If caller is not an admin.
     */
    case 'deactivate':
        require_admin($jwtPayload);
        $id   = (int)($data['id'] ?? 0);
        $stmt = $mysqli->prepare("UPDATE osp_students SET is_active=0 WHERE id=?");
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $stmt->close();
        send_response(['message' => 'Student deactivated.']);
        break;

    default:
        send_response('Unknown action.', 400);
}
