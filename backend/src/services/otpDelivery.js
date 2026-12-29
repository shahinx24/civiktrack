const nodemailer = require("nodemailer");

const DELIVERY_TIMEOUT_MS = 10_000;

const getEnv = (name) => (process.env[name] || "").trim();

const createDeliveryError = (safeMessage, providerCode) => {
  const error = new Error(safeMessage);
  error.safeMessage = safeMessage;
  if (providerCode) error.providerCode = providerCode;
  return error;
};

const isDevelopmentOtpMode = () =>
  getEnv("OTP_DEV_MODE").toLowerCase() === "true";

const assertDevelopmentModeAllowed = () => {
  const mode = getEnv("OTP_DEV_MODE").toLowerCase();
  if (mode && mode !== "true" && mode !== "false") {
    const error = new Error('OTP_DEV_MODE must be either "true" or "false".');
    error.status = 503;
    throw error;
  }
  if (
    mode === "true" &&
    getEnv("NODE_ENV").toLowerCase() === "production"
  ) {
    const error = new Error("OTP_DEV_MODE cannot be enabled in production.");
    error.status = 503;
    throw error;
  }
  if (mode === "true" && getEnv("NODE_ENV").toLowerCase() !== "development") {
    const error = new Error(
      "OTP_DEV_MODE may only be enabled when NODE_ENV=development."
    );
    error.status = 503;
    throw error;
  }
};

const verifyEmailTransport = async () => {
  const transporter = nodemailer.createTransport({
    host: getEnv("SMTP_HOST"),
    port: Number(getEnv("SMTP_PORT") || 587),
    secure: false,
    requireTLS: true,
    auth: {
      user: getEnv("SMTP_USER"),
      pass: getEnv("SMTP_PASS"),
    },
  });

  await transporter.verify();
  console.log("SMTP authentication successful!");
};

const getMissingEmailVariables = () =>
  ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASS"].filter(
    (name) => !getEnv(name)
  );

const assertEmailConfigured = () => {
  const missing = getMissingEmailVariables();
  if (missing.length) {
    const error = new Error(
      `Email delivery is not configured. Set ${missing.join(", ")}.`
    );
    error.status = 503;
    error.deliveryFailures = [{ channel: "email", message: error.message }];
    throw error;
  }

  const port = Number(getEnv("SMTP_PORT") || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    const error = new Error(
      "SMTP_PORT must be a valid TCP port from 1 to 65535."
    );
    error.status = 503;
    throw error;
  }

  const secure = getEnv("SMTP_SECURE").toLowerCase();
  if (secure && secure !== "true" && secure !== "false") {
    const error = new Error('SMTP_SECURE must be either "true" or "false".');
    error.status = 503;
    throw error;
  }
  if (port === 465 && secure !== "true") {
    const error = new Error("SMTP_PORT 465 requires SMTP_SECURE=true.");
    error.status = 503;
    throw error;
  }
};

const getSafeErrorCode = (error) =>
  typeof error?.code === "string" && /^[A-Z0-9_-]{1,32}$/.test(error.code)
    ? error.code
    : "";

const describeSmtpError = (error) => {
  const code = getSafeErrorCode(error) || getSafeErrorCode(error?.cause);
  if (code === "EAUTH") {
    return "Email delivery failed: SMTP authentication was rejected; check SMTP_USER and SMTP_PASS.";
  }
  if (
    ["ECONNECTION", "ETIMEDOUT", "ESOCKET", "ECONNREFUSED", "ENOTFOUND"].includes(
      code
    )
  ) {
    return `Email delivery failed: could not connect to the SMTP server (${code}); check SMTP_HOST, SMTP_PORT, TLS settings, and network access.`;
  }
  if (Number.isInteger(error?.responseCode)) {
    return `Email delivery failed: the SMTP server rejected the message (response ${error.responseCode}).`;
  }
  return `Email delivery failed: an SMTP error occurred${code ? ` (${code})` : ""}.`;
};

const sendEmailOtp = async (email, code) => {
  assertEmailConfigured();

  try {
    const port = Number(getEnv("SMTP_PORT") || 587);
    const secure = getEnv("SMTP_SECURE").toLowerCase() === "true";
    const transporter = nodemailer.createTransport({
      host: getEnv("SMTP_HOST"),
      port,
      secure,
      requireTLS: !secure,
      connectionTimeout: DELIVERY_TIMEOUT_MS,
      greetingTimeout: DELIVERY_TIMEOUT_MS,
      socketTimeout: DELIVERY_TIMEOUT_MS,
      auth: {
        user: getEnv("SMTP_USER"),
        pass: getEnv("SMTP_PASS"),
      },
    });

    await transporter.sendMail({
      from: getEnv("SMTP_FROM"),
      to: email,
      subject: "CivicTrack verification code",
      text: `Your CivicTrack verification code is ${code}. It expires in 10 minutes. If you did not request this code, you can safely ignore this email. Do not share your code with anyone.`,
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#f1f7f7;font-family:Arial,Helvetica,sans-serif;color:#173b57;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f7f7;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #dcebea;border-radius:12px;overflow:hidden;">
          <tr><td style="padding:22px 28px;background-color:#0f766e;color:#ffffff;font-size:20px;font-weight:bold;letter-spacing:0.2px;">CivicTrack</td></tr>
          <tr><td style="padding:32px 28px 12px;font-size:24px;line-height:1.3;font-weight:bold;color:#173b57;">Verify your email address</td></tr>
          <tr><td style="padding:0 28px 22px;font-size:15px;line-height:1.6;color:#526777;">Use the verification code below to finish verifying your CivicTrack account.</td></tr>
          <tr><td align="center" style="padding:0 28px 22px;"><div style="display:inline-block;padding:16px 28px;border:1px solid #b8e2dc;border-radius:12px;background-color:#effaf8;color:#0f766e;font-family:Arial,Helvetica,sans-serif;font-size:34px;line-height:1.2;font-weight:bold;letter-spacing:8px;">${code}</div></td></tr>
          <tr><td style="padding:0 28px 20px;font-size:14px;line-height:1.6;color:#526777;">This code expires in <strong style="color:#173b57;">10 minutes</strong>.</td></tr>
          <tr><td style="padding:18px 28px 24px;border-top:1px solid #e6eeee;font-size:13px;line-height:1.6;color:#667985;">If you did not request this code, you can safely ignore this email. Do not share your verification code with anyone.</td></tr>
        </table>
        <div style="padding:16px 12px 0;font-size:12px;line-height:1.5;color:#778993;">CivicTrack account security</div>
      </td></tr>
    </table>
  </body>
</html>`,
    });
  } catch (error) {
    if (error.status) throw error;
    throw createDeliveryError(describeSmtpError(error), getSafeErrorCode(error));
  }
};

module.exports = {
  assertDevelopmentModeAllowed,
  assertEmailConfigured,
  isDevelopmentOtpMode,
  sendEmailOtp,
  verifyEmailTransport,
};
