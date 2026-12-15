export function createPasswordResetMailer(env = process.env) {
  return async function sendPasswordResetEmail({ email, resetUrl }) {
    const apiKey = env.RESEND_API_KEY?.trim();
    const from = env.EMAIL_FROM?.trim();

    if (!apiKey || !from) {
      throw new Error("RESEND_API_KEY y EMAIL_FROM deben estar configurados.");
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Recuperación de contraseña del CRM",
        text: `Para crear una nueva contraseña, abrí este enlace (vence en una hora):\n\n${resetUrl}\n\nSi no solicitaste el cambio, ignorá este mensaje.`,
        html: `<p>Recibimos una solicitud para cambiar tu contraseña.</p><p><a href="${resetUrl}">Crear una nueva contraseña</a></p><p>El enlace vence en una hora. Si no solicitaste el cambio, ignorá este mensaje.</p>`,
      }),
    });
    await response.body?.cancel();

    if (!response.ok) {
      throw new Error(`El proveedor de email respondió con el estado ${response.status}.`);
    }
  };
}
