import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type Server, type Socket } from "node:net";
import { createInterface } from "node:readline";
import { expect, test } from "@playwright/test";
import { login, register, uniqueEmail } from "./helpers";

const host = "127.0.0.1";

async function listen(server: Server) {
  server.listen(0, host);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing test port");
  return address.port;
}

function close(server: Server) {
  return new Promise<void>((resolve, reject) =>
    server.close((error) => error ? reject(error) : resolve()),
  );
}

// Minimal SMTP capture: binds only to loopback and never forwards mail.
function mailSink() {
  const messages: { recipient: string; body: string }[] = [];
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    socket.on("error", () => socket.destroy());
    socket.write("220 localhost ESMTP test sink\r\n");
    const lines = createInterface({ input: socket, crlfDelay: Infinity });
    let data: string[] | undefined;
    let recipient = "";
    lines.on("line", (line) => {
      if (data) {
        if (line === ".") {
          messages.push({ recipient, body: data.join("\r\n") });
          data = undefined;
          socket.write("250 OK\r\n");
        } else {
          data.push(line.startsWith("..") ? line.slice(1) : line);
        }
      } else if (line.startsWith("MAIL FROM:")) {
        recipient = "";
        socket.write("250 OK\r\n");
      } else if (line.startsWith("RCPT TO:")) {
        recipient = line;
        socket.write("250 OK\r\n");
      } else if (line === "DATA") {
        data = [];
        socket.write("354 End with a single dot\r\n");
      } else if (line === "QUIT") {
        socket.end("221 Bye\r\n");
      } else if (/^(EHLO|HELO) /.test(line)) {
        socket.write("250 localhost\r\n");
      } else {
        socket.write("502 Not implemented\r\n");
      }
    });
  });
  return { server, messages, async close() {
    for (const socket of sockets) socket.destroy();
    await close(server);
  } };
}

test.describe("account email delivery through the standalone server", () => {
  test.skip(process.env.E2E_MAIL_TESTS !== "true", "Requires a standalone build and disposable local DB");

  for (const driver of ["console", "smtp"] as const) {
    test(`${driver}: verify an account and reset its password`, async ({ browser }) => {
      const database = new URL(process.env.TEST_DATABASE_URL ?? "");
      expect(["127.0.0.1", "localhost", "[::1]"]).toContain(database.hostname);
      const reservation = createServer();
      const port = await listen(reservation);
      await close(reservation);
      const origin = `http://${host}:${port}`;
      const smtp = mailSink();
      const smtpPort = await listen(smtp.server);
      const server = spawn(process.execPath, ["server.js"], {
        cwd: ".next/standalone",
        env: {
          ...process.env,
          DATABASE_URL: database.href,
          PORT: String(port), HOSTNAME: host, APP_URL: origin,
          COOKIE_SECURE: "false", REQUIRE_EMAIL_VERIFICATION: "true",
          ALLOWED_EMAIL_DOMAINS: "", STORAGE_DRIVER: "local", EMAIL_DRIVER: driver,
          SMTP_HOST: host, SMTP_PORT: String(smtpPort), SMTP_SECURE: "false",
          SMTP_USER: "", SMTP_PASSWORD: "", EMAIL_FROM: "LetGo Test <sender@example.test>",
        },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const stopped = once(server, "close");
      let output = "";
      server.stdout.setEncoding("utf8").on("data", (chunk: string) => { output += chunk; });
      server.stderr.resume();

      const context = await browser.newContext({ baseURL: origin });
      try {
        await expect.poll(async () => {
          const res = await fetch(`${origin}/api/health`).catch(() => null);
          return res?.status;
        }).toBe(200);
        const page = await context.newPage();
        const email = uniqueEmail(`mail-${driver}`);
        const password = "MailTest123!";
        const replacement = "MailTest456!";

        async function capturedLink(path: string) {
          const re = new RegExp(`${path}\\?token=[A-Za-z0-9_-]+`);
          const read = () => {
            const text = driver === "console"
              ? output
              : smtp.messages.filter(({ recipient }) => recipient.includes(`<${email}>`))
                .map(({ body }) => body.replace(/=\r?\n/g, "").replace(/=3D/g, "=")).join("\n");
            return text.match(re)?.[0];
          };
          await expect.poll(read).toBeTruthy();
          return read()!;
        }

        await register(page, { name: "Email Test", email, password });
        await expect(page).toHaveURL(/\/verify-email\?/);
        await page.goto("/login");
        await page.getByLabel("Email address").fill(email);
        await page.getByLabel(/^Password/).fill(password);
        await page.getByRole("button", { name: "Sign in" }).click();
        await expect(page.getByText("Please verify your email address before signing in.", { exact: false })).toBeVisible();
        await page.goto(await capturedLink("/verify-email"));
        await page.getByRole("button", { name: "Verify my email" }).click();
        await expect(page).toHaveURL(/\/login\?verified=1/);
        await login(page, email, password);
        await expect(page).toHaveURL(/\/dashboard/);

        // Request and consume the reset link from a separate guest session.
        const guest = await browser.newContext({ baseURL: origin });
        try {
          const resetPage = await guest.newPage();
          await resetPage.goto("/forgot-password");
          await resetPage.getByLabel("Email address").fill(email);
          await resetPage.getByRole("button", { name: "Send reset link" }).click();
          const resetLink = await capturedLink("/reset-password");
          await resetPage.goto(resetLink);
          await resetPage.getByLabel(/^New password/).fill(replacement);
          await resetPage.getByLabel("Confirm new password").fill(replacement);
          await resetPage.getByRole("button", { name: "Set new password" }).click();
          await expect(resetPage).toHaveURL(/\/login\?reset=1/);
          await resetPage.goto(resetLink);
          await resetPage.getByLabel(/^New password/).fill(password);
          await resetPage.getByLabel("Confirm new password").fill(password);
          await resetPage.getByRole("button", { name: "Set new password" }).click();
          await expect(resetPage.getByText("This reset link is invalid or has expired.", { exact: false })).toBeVisible();
        } finally {
          await guest.close();
        }

        await page.goto("/dashboard");
        await expect(page).toHaveURL(/\/login\?next=/);
        await login(page, email, replacement);
        await expect(page).toHaveURL(/\/dashboard/);
        expect(smtp.messages).toHaveLength(driver === "smtp" ? 2 : 0);
      } finally {
        await context.close();
        server.kill("SIGTERM");
        await stopped;
        await smtp.close();
      }
    });
  }
});
