const nodemailer = require("nodemailer");

const DELIVERY_TIMEOUT_MS = 10_000;

const getEnv = (name) => (process.env[name] || "").trim();

const createDeliveryError = (channel, safeMessage, providerCode) => {
  const error = new Error(safeMessage);
  error.channel = channel;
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

const getMissingVariables = (names) => names.filter((name) => !getEnv(name));

const getDeliveryConfigurationErrors = () => {
  const errors = [];
  const missingEmailVariables = getMissingVariables([
    "SMTP_HOST",
    "SMTP_FROM",
    "SMTP_USER",
    "SMTP_PASS",
  ]);
  const missingSmsVariables = getMissingVariables([
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_FROM_NUMBER",
  ]);

  if (missingEmailVariables.length) {
    errors.push({
      channel: "email",
      message: `Email delivery is not configured. Set ${missingEmailVariables.join(", ")}.`,
    });
  }
  if (missingSmsVariables.length) {
    errors.push({
      channel: "sms",
      message: `SMS delivery is not configured. Set ${missingSmsVariables.join(", ")}.`,
    });
  }

  if (!missingEmailVariables.length) {
    const port = Number(getEnv("SMTP_PORT") || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      errors.push({
        channel: "email",
        message: "SMTP_PORT must be a valid TCP port from 1 to 65535.",
      });
    }

    const secure = getEnv("SMTP_SECURE").toLowerCase();
    if (secure && secure !== "true" && secure !== "false") {
      errors.push({
        channel: "email",
        message: 'SMTP_SECURE must be either "true" or "false".',
      });
    } else if (port === 465 && secure !== "true") {
      errors.push({
        channel: "email",
        message: "SMTP_PORT 465 requires SMTP_SECURE=true.",
      });
    }
  }

  return errors;
};

const assertDeliveryConfigured = () => {
  const errors = getDeliveryConfigurationErrors();
  if (!errors.length) return;

  const error = new Error(errors.map(({ message }) => message).join(" "));
  error.status = 503;
  error.deliveryFailures = errors;
  throw error;
};

const assertEmailConfigured = () => {
  const missing = getMissingVariables([
    "SMTP_HOST",
    "SMTP_FROM",
    "SMTP_USER",
    "SMTP_PASS",
  ]);
  if (missing.length) {
    throw createDeliveryError(
      "email",
      `Email delivery is not configured. Set ${missing.join(", ")}.`
    );
  }
};

const assertSmsConfigured = () => {
  const missing = getMissingVariables([
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_FROM_NUMBER",
  ]);
  if (missing.length) {
    throw createDeliveryError(
      "sms",
      `SMS delivery is not configured. Set ${missing.join(", ")}.`
    );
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
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw createDeliveryError(
        "email",
        "Email delivery configuration is invalid: SMTP_PORT must be a valid TCP port."
      );
    }

    const secure = getEnv("SMTP_SECURE").toLowerCase() === "true";
    if (port === 465 && !secure) {
      throw createDeliveryError(
        "email",
        "Email delivery configuration is invalid: SMTP_PORT 465 requires SMTP_SECURE=true."
      );
    }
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
      text: `Your CivicTrack verification code is ${code}. It expires in 10 minutes.`,
    });
  } catch (error) {
    if (error.channel === "email") throw error;
    throw createDeliveryError("email", describeSmtpError(error), getSafeErrorCode(error));
  }
};

const toE164PhoneNumber = (phone) => {
  const trimmedPhone = phone.trim();
  const digits = trimmedPhone.replace(/\D/g, "");
  let e164Phone;

  if (trimmedPhone.startsWith("+")) {
    e164Phone = `+${digits}`;
  } else if (digits.length === 10) {
    const countryCode = getEnv("OTP_DEFAULT_COUNTRY_CODE") || "+91";
    if (!/^\+[1-9]\d{0,2}$/.test(countryCode)) {
      throw createDeliveryError(
        "sms",
        "SMS delivery configuration is invalid: OTP_DEFAULT_COUNTRY_CODE must be an E.164 country code."
      );
    }
    e164Phone = `${countryCode}${digits}`;
  } else {
    e164Phone = `+${digits}`;
  }

  if (!/^\+[1-9]\d{9,14}$/.test(e164Phone)) {
    throw createDeliveryError(
      "sms",
      "SMS delivery failed: the phone number is not a valid E.164 number."
    );
  }
  return e164Phone;
};

const describeTwilioError = (status, providerCode) => {
  const messages = {
    20003:
      "SMS delivery failed: Twilio authentication was rejected; check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.",
    21211:
      "SMS delivery failed: Twilio rejected the destination; provide a valid E.164 phone number.",
    21606:
      "SMS delivery failed: Twilio rejected the sender; check TWILIO_FROM_NUMBER.",
    21608:
      "SMS delivery failed: this Twilio trial account can only message verified recipients.",
    21614:
      "SMS delivery failed: Twilio rejected the destination; provide a valid E.164 phone number.",
  };
  if (providerCode && messages[providerCode]) return messages[providerCode];
  if (status === 401 || status === 403) {
    return "SMS delivery failed: Twilio authentication or account authorization was rejected; check the Twilio credentials.";
  }
  if (status >= 500) {
    return `SMS delivery failed: Twilio returned a temporary server error (HTTP ${status}).`;
  }
  return `SMS delivery failed: Twilio rejected the request (HTTP ${status}${providerCode ? `, error ${providerCode}` : ""}).`;
};

const sendPhoneOtp = async (phone, code) => {
  assertSmsConfigured();
  if (typeof fetch !== "function" || typeof AbortController !== "function") {
    throw createDeliveryError(
      "sms",
      "SMS delivery requires a Node.js runtime with fetch and AbortController; use Node.js 18 or newer."
    );
  }

  const accountSid = getEnv("TWILIO_ACCOUNT_SID");
  const credentials = Buffer.from(
    `${accountSid}:${getEnv("TWILIO_AUTH_TOKEN")}`
  ).toString("base64");
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
  const body = new URLSearchParams({
    To: toE164PhoneNumber(phone),
    From: getEnv("TWILIO_FROM_NUMBER"),
    Body: `Your CivicTrack verification code is ${code}. It expires in 10 minutes.`,
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);
  let response;
  let providerCode;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      signal: controller.signal,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      providerCode =
        payload && Number.isInteger(payload.code) ? payload.code : undefined;
    }
  } catch (error) {
    if (controller.signal.aborted || error.name === "AbortError") {
      throw createDeliveryError(
        "sms",
        "SMS delivery failed: the request to Twilio timed out."
      );
    }
    const code = getSafeErrorCode(error) || getSafeErrorCode(error?.cause);
    throw createDeliveryError(
      "sms",
      `SMS delivery failed: could not connect to Twilio${code ? ` (${code})` : ""}.`,
      code
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw createDeliveryError(
      "sms",
      describeTwilioError(response.status, providerCode),
      providerCode ? String(providerCode) : undefined
    );
  }
};

module.exports = {
  assertDeliveryConfigured,
  assertDevelopmentModeAllowed,
  isDevelopmentOtpMode,
  sendEmailOtp,
  sendPhoneOtp,
  toE164PhoneNumber,
};
