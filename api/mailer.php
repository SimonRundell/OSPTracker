<?php
/**
 * OSP Hours Tracker - Outbound email via PHPMailer.
 *
 * PHPMailer is vendored directly under api/lib/PHPMailer/ (no Composer —
 * matches the project's hand-rolled-dependencies convention), pinned at
 * v7.5.0. Only the three required source files are included.
 *
 * @package OSPTracker
 */

require_once __DIR__ . '/lib/PHPMailer/src/Exception.php';
require_once __DIR__ . '/lib/PHPMailer/src/PHPMailer.php';
require_once __DIR__ . '/lib/PHPMailer/src/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as PHPMailerException;

/**
 * Email a staff member's temporary password, using the smtp_* settings in
 * api/.config.json. Controlled by the `mail_enabled` config flag — false
 * (or missing) by default so a dev machine with no SMTP configured never
 * attempts to send and fail on every staff create/reset.
 *
 * Never throws — a misconfigured mail server must not block account
 * creation or password reset, both of which already return the plain
 * temporary password in the API response as a fallback.
 *
 * @param array  $config        App config (smtp_host, smtp_port,
 *                              smtp_username, smtp_password,
 *                              smtp_encryption, smtp_from_email,
 *                              smtp_from_name, mail_enabled).
 * @param string $toEmail       Recipient email address. If empty, returns
 *                              false without attempting to send.
 * @param string $toName        Recipient display name.
 * @param string $tempPassword  Plain temporary password to include.
 * @param string $context       'created' or 'reset' — selects wording.
 * @return bool True if the message was accepted for delivery.
 */
function send_temp_password_email(array $config, string $toEmail, string $toName, string $tempPassword, string $context = 'created'): bool
{
    if (empty($config['mail_enabled']) || !$toEmail) {
        return false;
    }

    $appName = $config['smtp_from_name'] ?? 'OSP Hours Tracker';
    $mail    = new PHPMailer(true);

    try {
        $mail->isSMTP();
        $mail->Host       = $config['smtp_host']       ?? '';
        $mail->SMTPAuth   = true;
        $mail->Username   = $config['smtp_username']   ?? '';
        $mail->Password   = $config['smtp_password']   ?? '';
        $mail->SMTPSecure = $config['smtp_encryption']  ?? PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = (int)($config['smtp_port'] ?? 587);

        $mail->setFrom($config['smtp_from_email'] ?? $config['smtp_username'] ?? '', $appName);
        $mail->addAddress($toEmail, $toName);

        $mail->isHTML(false);
        $mail->Subject = $context === 'reset'
            ? "$appName — your password has been reset"
            : "$appName — your account has been created";
        $mail->Body = "Hello $toName,\n\n"
            . ($context === 'reset'
                ? "Your $appName password has been reset."
                : "An $appName account has been created for you.")
            . "\n\nTemporary password: $tempPassword\n\n"
            . "You will be asked to set your own password the first time you log in.\n\n"
            . "If you weren't expecting this, please contact your administrator.";

        $mail->send();
        return true;
    } catch (PHPMailerException $e) {
        log_info("Email send failed to $toEmail: " . $mail->ErrorInfo);
        return false;
    }
}
