// Drives the installed PACEFERN Windows app through the WebView2 DevTools
// protocol (CDP). Runs only in CI on an interactive Windows runner.
// Set PACEFERN_EXE, PACEFERN_TEST_EMAIL and PACEFERN_TEST_PASSWORD in the env.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const exe = process.env.PACEFERN_EXE;
const email = process.env.PACEFERN_TEST_EMAIL;
const password = process.env.PACEFERN_TEST_PASSWORD;
const port = 9222;
const outDir = process.env.PACEFERN_E2E_OUT || "artifacts/windows-e2e";
const site = "https://pacefern.vercel.app";
const e2eDataDir = path.join(tmpdir(), "pacefern-e2e-webview");

if (!exe || !email || !password) {
  console.error("Missing PACEFERN_EXE, PACEFERN_TEST_EMAIL or PACEFERN_TEST_PASSWORD.");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const summary = {};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Cdp {
  constructor(url) {
    this.url = url;
    this.nextId = 1;
    this.pending = new Map();
    this.aiResponses = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);
      this.ws.addEventListener("open", () => resolve());
      this.ws.addEventListener("error", () => reject(new Error("Could not open CDP WebSocket.")));
      this.ws.addEventListener("message", (event) => this.onMessage(event));
    });
  }

  onMessage(event) {
    let message;
    try {
      const text = typeof event.data === "string" ? event.data : Buffer.from(event.data).toString("utf8");
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (message.id && this.pending.has(message.id)) {
      const { resolve, reject } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message || "CDP error"));
      else resolve(message.result);
      return;
    }
    if (message.method === "Network.responseReceived") {
      const url = message.params?.response?.url || "";
      if (url.includes("/api/ai")) {
        this.aiResponses.push({ url, status: message.params.response.status });
      }
    }
  }

  send(method, params = {}, timeoutMs = 30000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`CDP timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: false,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || "JS error");
    }
    return result.result?.value;
  }

  async screenshot(name) {
    try {
      const shot = await this.send("Page.captureScreenshot", { format: "png" });
      writeFileSync(path.join(outDir, `${name}.png`), Buffer.from(shot.data, "base64"));
    } catch (error) {
      console.warn(`Screenshot ${name} failed: ${error.message}`);
    }
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Already closed.
    }
  }
}

function launch() {
  const child = spawn(exe, [], {
    env: { ...process.env, PACEFERN_CDP_PORT: String(port) },
    stdio: "ignore",
  });
  child.on("exit", (code, signal) => {
    if (code !== 0 && code !== null) console.warn(`PACEFERN exited early: code=${code} signal=${signal}`);
  });
  return child;
}

function stop(child) {
  if (!child || child.exitCode !== null) return;
  spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
}

// Close the app the way a user does (window close), so WebView2 can save the
// cookie database to disk before the process exits. Fall back to a forced stop.
async function closeGracefully(child) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(2000) });
    const info = await response.json();
    if (info.webSocketDebuggerUrl) {
      await new Promise((resolve) => {
        const ws = new WebSocket(info.webSocketDebuggerUrl);
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          try {
            ws.close();
          } catch {
            // Already closed.
          }
          resolve();
        };
        ws.addEventListener("open", () => {
          ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
          setTimeout(done, 500);
        });
        ws.addEventListener("error", done);
        setTimeout(done, 3000);
      });
    }
  } catch {
    // Fall back to a forced stop below.
  }
  const started = Date.now();
  while (child && child.exitCode === null && Date.now() - started < 10000) {
    await sleep(200);
  }
  stop(child);
}

async function findTarget(timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) });
      if (response.ok) {
        const targets = await response.json();
        const page = targets.find((target) => target.type === "page" && target.url.startsWith(site));
        if (page?.webSocketDebuggerUrl) return page;
      }
    } catch {
      // The WebView2 debug endpoint is not up yet.
    }
    await sleep(500);
  }
  throw new Error("WebView2 debugging target did not appear. The app may not have loaded the site.");
}

async function waitFor(check, description, timeoutMs = 30000) {
  const started = Date.now();
  let lastError = "condition not met";
  while (Date.now() - started < timeoutMs) {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      lastError = error.message;
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${description}: ${lastError}`);
}

async function waitForPath(cdp, pathname, timeoutMs = 30000) {
  return waitFor(
    async () => {
      const state = await cdp.eval(`({ path: location.pathname, ready: document.readyState, body: document.body.innerText.slice(0, 2000) })`);
      return state.path === pathname && state.ready === "complete" ? state : null;
    },
    `path ${pathname}`,
    timeoutMs,
  );
}

async function goto(cdp, url, expectedPath) {
  try {
    await cdp.send("Page.navigate", { url });
  } catch {
    // Navigation can replace the execution context and drop the reply.
  }
  await sleep(800);
  return waitForPath(cdp, expectedPath, 45000);
}

async function waitForContent(cdp, description, predicate, timeoutMs = 30000) {
  return waitFor(async () => {
    const text = await cdp.eval("document.querySelector('main')?.innerText || ''");
    return predicate(text) ? text : null;
  }, description, timeoutMs);
}

const fillScript = (selector, value) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return el.value === ${JSON.stringify(value)};
})()`;

async function signIn(cdp) {
  await waitForPath(cdp, "/login", 45000);
  await waitFor(
    () => cdp.eval(`document.querySelector('input[type=email]') && document.querySelector('input[type=password]') && document.querySelector('form') ? true : false`),
    "login form",
  );
  const filled = await cdp.eval(`(() => {
    const fill = (selector, value) => {
      const el = document.querySelector(selector);
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return el.value === value;
    };
    const okEmail = fill('input[type=email]', ${JSON.stringify(email)});
    const okPass = fill('input[type=password]', ${JSON.stringify(password)});
    return { okEmail, okPass };
  })()`);
  if (!filled.okEmail || !filled.okPass) throw new Error("Could not fill the login form.");
  await sleep(300);
  await cdp.eval("document.querySelector('form').requestSubmit(); true");
  const state = await waitFor(
    async () => {
      const s = await cdp.eval(`({ path: location.pathname, alert: document.querySelector('[role=alert]')?.innerText || '', main: document.querySelector('main')?.innerText.slice(0, 300) || '' })`);
      if (s.alert && /invalid|error|failed|confirm/i.test(s.alert)) throw new Error(`Login error shown: ${s.alert}`);
      return s.path === "/dashboard" && s.main.length > 40 ? s : null;
    },
    "dashboard after sign in",
    45000,
  );
  return state;
}

async function run() {
  let app = null;
  let cdp = null;
  try {
    console.log("Launching installed PACEFERN.exe ...");
    rmSync(e2eDataDir, { recursive: true, force: true });
    app = launch();
    const target = await findTarget();
    console.log(`Connected to WebView2 target: ${target.url}`);
    cdp = new Cdp(target.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");

    console.log("Step 1: load login and sign in with the test account.");
    await goto(cdp, `${site}/login`, "/login");
    const loginState = await signIn(cdp);

    console.log("Step 2: verify the dashboard and client-side navigation.");
    const dashboardText = await waitForContent(
      cdp,
      "dashboard content",
      (text) => text.length > 50 && /(Good (morning|afternoon|evening)|SET UP YOUR STUDY SPACE|Today)/i.test(text),
      20000,
    );
    await cdp.screenshot("01-dashboard");
    summary.dashboard = { path: "/dashboard", text: dashboardText.slice(0, 180) };

    const navClick = (href) => `(() => {
      const els = [...document.querySelectorAll('a[href="${href}"]')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
      const el = els[els.length - 1];
      if (!el) return false;
      el.click();
      return true;
    })()`;
    await cdp.eval(navClick("/tasks"));
    const tasksText = await waitForContent(
      cdp,
      "tasks page",
      (text) => /task/i.test(text) && text.length > 80 && !/skeleton/i.test(text),
      20000,
    );
    const tasksPath = await cdp.eval("location.pathname");
    if (tasksPath !== "/tasks") throw new Error(`Expected /tasks, got ${tasksPath}`);
    summary.navigation = { afterTasks: tasksPath, tasksSnippet: tasksText.slice(0, 120) };

    await cdp.eval(navClick("/assistant"));
    const assistantText = await waitForContent(
      cdp,
      "assistant page",
      (text) => /AI STUDY ASSISTANT/i.test(text) && text.length > 150,
      20000,
    );
    const assistantPath = await cdp.eval("location.pathname");
    if (assistantPath !== "/assistant") throw new Error(`Expected /assistant, got ${assistantPath}`);
    summary.navigation.afterAssistant = assistantPath;

    console.log("Step 3: run a real AI assistant request from the app UI.");
    const beforeAnswer = await cdp.eval("document.querySelector('main').innerText.length");
    const subjectFilled = await cdp.eval(fillScript("#ai-subject", "Biology"));
    const chapterFilled = await cdp.eval(fillScript("#ai-chapter", "Photosynthesis"));
    if (!subjectFilled || !chapterFilled) throw new Error("Could not fill the AI assistant form.");
    await sleep(300);
    await cdp.eval(`(() => {
      const buttons = [...document.querySelectorAll('button')].filter((b) => b.innerText.trim() === 'Explain simply');
      if (!buttons.length) return false;
      buttons[buttons.length - 1].click();
      return true;
    })()`);
    const answer = await waitForContent(
      cdp,
      "AI answer",
      (text) => {
        const alert = null;
        return text.length > beforeAnswer + 180 && !/Your answer will appear here/.test(text) && !/Thinking/i.test(text);
      },
      75000,
    );
    const alertText = await cdp.eval("document.querySelector('[role=alert]')?.innerText || ''");
    if (alertText) throw new Error(`AI assistant showed an alert: ${alertText}`);
    if (!/photosynthesis/i.test(answer)) throw new Error("AI answer does not mention the requested topic.");
    if (!cdp.aiResponses.length) throw new Error("No /api/ai request was observed.");
    const aiResponse = cdp.aiResponses[cdp.aiResponses.length - 1];
    if (aiResponse.status !== 200) throw new Error(`AI request returned HTTP ${aiResponse.status}.`);
    await cdp.screenshot("02-assistant-answer");
    summary.ai = {
      status: aiResponse.status,
      beforeLength: beforeAnswer,
      afterLength: answer.length,
      snippet: answer.slice(-220),
    };

    console.log("Step 4: close and relaunch the app, then verify the saved session.");
    cdp.close();
    await closeGracefully(app);
    await sleep(1000);
    app = launch();
    const secondTarget = await findTarget();
    cdp = new Cdp(secondTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");
    await goto(cdp, `${site}/dashboard`, "/dashboard");
    const persisted = await waitForContent(
      cdp,
      "dashboard after relaunch",
      (text) => text.length > 50 && /(Good (morning|afternoon|evening)|SET UP YOUR STUDY SPACE|Today)/i.test(text),
      30000,
    );
    const persistedPath = await cdp.eval("location.pathname");
    if (persistedPath !== "/dashboard") throw new Error(`Session did not persist; landed on ${persistedPath}`);
    summary.sessionPersistence = { path: persistedPath, text: persisted.slice(0, 120) };

    console.log("Step 5: sign out and verify a protected route redirects to login.");
    await cdp.eval(`(() => {
      const els = [...document.querySelectorAll('[aria-label="Sign out"]')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
      const el = els[els.length - 1];
      if (!el) return false;
      el.click();
      return true;
    })()`);
    const afterSignOut = await waitFor(
      async () => {
        const p = await cdp.eval("location.pathname");
        return p === "/login" || p === "/" ? p : null;
      },
      "signed-out page",
      30000,
    );
    await goto(cdp, `${site}/dashboard`, "/");
    const protectedRedirect = await cdp.eval("location.pathname");
    if (protectedRedirect !== "/") throw new Error(`Protected route did not redirect; landed on ${protectedRedirect}`);
    await goto(cdp, `${site}/login`, "/login");
    await waitFor(
      () => cdp.eval("document.querySelector('input[type=email]') ? true : false"),
      "login form after sign out",
    );
    summary.signOut = { afterSignOut, protectedRouteRedirect: protectedRedirect, loginFormReachable: true };
    await cdp.screenshot("03-signed-out");
    writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
    console.log("WINDOWS E2E PASSED");
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    if (cdp) cdp.close();
    stop(app);
  }
}

run().catch((error) => {
  console.error("WINDOWS E2E FAILED:", error.message);
  try {
    writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ error: error.message, ...summary }, null, 2));
  } catch {
    // Ignore summary write errors.
  }
  process.exit(1);
});
