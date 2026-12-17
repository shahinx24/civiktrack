const test = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");
const otpDelivery = require("../src/services/otpDelivery");

const EMAIL_ENV_VARS = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_FROM",
  "SMTP_USER",
  "SMTP_PASS",
];
const SMS_ENV_VARS = [
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_FROM_NUMBER",
  "OTP_DEFAULT_COUNTRY_CODE",
];

const saveEnvironment = (names) =>
  Object.fromEntries(names.map((name) => [name, process.env[name]]));

const restoreEnvironment = (saved) => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
};

const clearEnvironment = (names) => {
  names.forEach((name) => delete process.env[name]);
};

test("delivery configuration errors identify channels and required variable names", () => {
  const saved = saveEnvironment([...EMAIL_ENV_VARS, ...SMS_ENV_VARS]);
  clearEnvironment([...EMAIL_ENV_VARS, ...SMS_ENV_VARS]);

  try {
    assert.throws(otpDelivery.assertDeliveryConfigured, (error) => {
      assert.equal(error.status, 503);
      assert.match(error.message, /Email delivery is not configured/);
      assert.match(error.message, /SMTP_HOST/);
      assert.match(error.message, /SMS delivery is not configured/);
      assert.match(error.message, /TWILIO_ACCOUNT_SID/);
      assert.equal(error.message.includes("token-value"), false);
      return true;
    });
  } finally {
    restoreEnvironment(saved);
  }
});

test("SMTP port 465 requires implicit TLS", () => {
  const saved = saveEnvironment(EMAIL_ENV_VARS);
  Object.assign(process.env, {
    SMTP_HOST: "smtp.test.invalid",
    SMTP_PORT: "465",
    SMTP_SECURE: "false",
    SMTP_FROM: "CivicTrack <no-reply@example.com>",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-password",
  });

  try {
    assert.throws(
      otpDelivery.assertDeliveryConfigured,
      /SMTP_PORT 465 requires SMTP_SECURE=true/
    );
  } finally {
    restoreEnvironment(saved);
  }
});

test("SMTP authentication failures are channel-specific and redact provider text", async () => {
  const saved = saveEnvironment(EMAIL_ENV_VARS);
  const originalCreateTransport = nodemailer.createTransport;
  Object.assign(process.env, {
    SMTP_HOST: "smtp.test.invalid",
    SMTP_PORT: "587",
    SMTP_SECURE: "false",
    SMTP_FROM: "CivicTrack <no-reply@example.com>",
    SMTP_USER: "private-smtp-user",
    SMTP_PASS: "private-smtp-password",
  });
  nodemailer.createTransport = () => ({
    sendMail: async () => {
      const error = new Error("private-smtp-password included in provider text");
      error.code = "EAUTH";
      throw error;
    },
  });

  try {
    await assert.rejects(
      otpDelivery.sendEmailOtp("resident@example.com", "123456"),
      (error) => {
        assert.equal(error.channel, "email");
        assert.match(error.safeMessage, /SMTP authentication was rejected/);
        assert.equal(error.safeMessage.includes("private-smtp-password"), false);
        assert.equal(error.safeMessage.includes("private-smtp-user"), false);
        return true;
      }
    );
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    restoreEnvironment(saved);
  }
});

test("SMTP network timeouts identify the channel without exposing provider text", async () => {
  const saved = saveEnvironment(EMAIL_ENV_VARS);
  const originalCreateTransport = nodemailer.createTransport;
  Object.assign(process.env, {
    SMTP_HOST: "smtp.test.invalid",
    SMTP_PORT: "587",
    SMTP_SECURE: "false",
    SMTP_FROM: "CivicTrack <no-reply@example.com>",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-password",
  });
  nodemailer.createTransport = () => ({
    sendMail: async () => {
      const error = new Error("private provider response");
      error.code = "ETIMEDOUT";
      throw error;
    },
  });

  try {
    await assert.rejects(
      otpDelivery.sendEmailOtp("resident@example.com", "123456"),
      (error) => {
        assert.equal(error.channel, "email");
        assert.match(error.safeMessage, /could not connect to the SMTP server/);
        assert.equal(error.safeMessage.includes("private provider response"), false);
        return true;
      }
    );
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    restoreEnvironment(saved);
  }
});

test("Twilio errors identify authentication failures without exposing provider text", async () => {
  const saved = saveEnvironment(SMS_ENV_VARS);
  const originalFetch = global.fetch;
  Object.assign(process.env, {
    TWILIO_ACCOUNT_SID: "AC00000000000000000000000000000000",
    TWILIO_AUTH_TOKEN: "private-twilio-token",
    TWILIO_FROM_NUMBER: "+15555550100",
  });
  global.fetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({
      code: 20003,
      message: "private-twilio-token included in provider text",
    }),
  });

  try {
    await assert.rejects(
      otpDelivery.sendPhoneOtp("+15555550101", "123456"),
      (error) => {
        assert.equal(error.channel, "sms");
        assert.match(error.safeMessage, /Twilio authentication was rejected/);
        assert.equal(error.safeMessage.includes("private-twilio-token"), false);
        return true;
      }
    );
  } finally {
    global.fetch = originalFetch;
    restoreEnvironment(saved);
  }
});

test("ten-digit phone numbers use the configured international country code", () => {
  const saved = saveEnvironment(SMS_ENV_VARS);
  process.env.OTP_DEFAULT_COUNTRY_CODE = "+1";

  try {
    assert.equal(
      otpDelivery.toE164PhoneNumber("2125550100"),
      "+12125550100"
    );
    process.env.OTP_DEFAULT_COUNTRY_CODE = "+1234";
    assert.throws(
      () => otpDelivery.toE164PhoneNumber("2125550100"),
      /E\.164 country code/
    );
    assert.throws(
      () => otpDelivery.toE164PhoneNumber("123"),
      /valid E\.164 number/
    );
  } finally {
    restoreEnvironment(saved);
  }
});
