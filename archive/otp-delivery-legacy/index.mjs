const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

async function sendBrevo(env, to, subject, textContent) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { email: env.EMAIL_FROM || "contactcenpaya@gmail.com", name: env.EMAIL_FROM_NAME || "CenPaya" },
      to: [{ email: to }],
      subject,
      textContent
    })
  });
  if (!response.ok) throw new Error("Brevo delivery failed (" + response.status + ")");
}

async function sendResend(env, to, subject, text) {
  if (!env.RESEND_FROM) throw new Error("Resend fallback sender is not configured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.RESEND_FROM, to: [to], subject, text })
  });
  if (!response.ok) throw new Error("Resend delivery failed (" + response.status + ")");
}

function messageFor(purpose, code) {
  const label = purpose === "password_reset" ? "password reset" :
    purpose === "verify_email" ? "email verification" : "account verification";
  return {
    subject: "Your CenPaya " + label + " code",
    text: "Your CenPaya " + label + " code is " + code + ". It expires in 10 minutes. If you did not request this code, you can ignore this email."
  };
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
    if (!env.D1_INTERNAL_CALL_SECRET || request.headers.get("X-CenPaya-Internal-Secret") !== env.D1_INTERNAL_CALL_SECRET) {
      return json({ success: false, error: "Unauthorized" }, 401);
    }
    if (!env.BREVO_API_KEY && !env.RESEND_API_KEY) return json({ success: false, error: "Email provider is not configured" }, 503);

    let payload;
    try { payload = await request.json(); } catch { return json({ success: false, error: "Invalid JSON" }, 400); }
    const { channel, destination, code, purpose } = payload || {};
    if (channel !== "email" || typeof destination !== "string" || destination.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination) ||
        typeof code !== "string" || !/^\d{6}$/.test(code) ||
        !["verify_email", "password_reset", "verify_phone"].includes(purpose)) {
      return json({ success: false, error: "Invalid delivery request" }, 400);
    }
    if (purpose === "verify_phone") return json({ success: false, error: "SMS delivery is not configured" }, 501);

    const message = messageFor(purpose, code);
    if (env.BREVO_API_KEY) {
      try {
        await sendBrevo(env, destination, message.subject, message.text);
        return json({ success: true, provider: "brevo" });
      } catch (error) {
        console.error("Brevo delivery failed", error instanceof Error ? error.message : "unknown");
      }
    }
    if (env.RESEND_API_KEY && env.RESEND_FROM) {
      try {
        await sendResend(env, destination, message.subject, message.text);
        return json({ success: true, provider: "resend" });
      } catch (error) {
        console.error("Resend delivery failed", error instanceof Error ? error.message : "unknown");
      }
    }
    return json({ success: false, error: "Email delivery failed" }, 502);
  }
};
