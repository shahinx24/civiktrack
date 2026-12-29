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

const saveEnvironment = () =>
  Object.fromEntries(EMAIL_ENV_VARS.map((name) => [name, process.env[name]]));

const restoreEnvironment = (saved) => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
};

const setValidEmailEnvironment = () => {
  Object.assign(process.env, {
    SMTP_HOST: "smtp.test.invalid",
    SMTP_PORT: "587",
    SMTP_SECURE: "false",
    SMTP_FROM: "CivicTrack <no-reply@example.com>",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-password",
  });
};

test("email delivery configuration lists missing SMTP variables", () => {
  const saved = saveEnvironment();
  EMAIL_ENV_VARS.forEach((name) => delete process.env[name]);

  try {
    assert.throws(otpDelivery.assertEmailConfigured, (error) => {
      assert.equal(error.status, 503);
      assert.match(error.message, /SMTP_HOST/);
      assert.match(error.message, /SMTP_USER/);
      return true;
    });
  } finally {
    restoreEnvironment(saved);
  }
});

test("SMTP port 465 requires implicit TLS", () => {
  const saved = saveEnvironment();
  setValidEmailEnvironment();
  process.env.SMTP_PORT = "465";
  process.env.SMTP_SECURE = "false";

  try {
    assert.throws(
      otpDelivery.assertEmailConfigured,
      /SMTP_PORT 465 requires SMTP_SECURE=true/
    );
  } finally {
    restoreEnvironment(saved);
  }
});

test("SMTP authentication failures are redacted", async () => {
  const saved = saveEnvironment();
  const originalCreateTransport = nodemailer.createTransport;
  setValidEmailEnvironment();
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
        assert.match(error.safeMessage, /SMTP authentication was rejected/);
        assert.equal(error.safeMessage.includes("private-smtp-password"), false);
        assert.equal(error.safeMessage.includes("smtp-user"), false);
        return true;
      }
    );
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    restoreEnvironment(saved);
  }
});

test("email OTP is sent through the configured Nodemailer transport", async () => {
  const saved = saveEnvironment();
  const originalCreateTransport = nodemailer.createTransport;
  setValidEmailEnvironment();
  let transportOptions;
  let message;
  nodemailer.createTransport = (options) => {
    transportOptions = options;
    return {
      sendMail: async (outgoingMessage) => {
        message = outgoingMessage;
      },
    };
  };

  try {
    await otpDelivery.sendEmailOtp("resident@example.com", "123456");
    assert.equal(transportOptions.host, "smtp.test.invalid");
    assert.equal(transportOptions.port, 587);
    assert.equal(transportOptions.secure, false);
    assert.equal(message.to, "resident@example.com");
    assert.match(message.text, /123456/);
    assert.match(message.text, /expires in 10 minutes/);
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    restoreEnvironment(saved);
  }
});
