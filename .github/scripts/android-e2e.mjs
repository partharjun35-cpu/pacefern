// Drives the installed PACEFERN Android app through its WebView DevTools
// socket (adb forward + CDP). Run on a machine with an emulator or phone.
// Requires PACEFERN_TEST_EMAIL and PACEFERN_TEST_PASSWORD in the env.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const adb =
  process.env.ADB ||
  path.join(process.env.ANDROID_HOME || "", "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
const email = process.env.PACEFERN_TEST_EMAIL;
const password = process.env.PACEFERN_TEST_PASSWORD;
const outDir = process.env.PACEFERN_E2E_OUT || "artifacts/android-test";
const site = "https://pacefern.vercel.app";
const port = 9223;

if (!email || !password) {
  console.error("Missing PACEFERN_TEST_EMAIL or PACEFERN_TEST_PASSWORD.");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const summary = {};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function runAdb(args, timeout = 30000) {
  const result = spawnSync(adb, args, { encoding: "utf8", timeout });
  return { status: result.status, stdout: result.stdout || "", stderr: result.stderr || "" };
}

function adbOk(args, timeout) {
  const result = runAdb(args, timeout);
  if (result.status !== 0) throw new Error(`adb ${args.join(" ")} failed: ${result.stderr.trim() || result.stdout.trim()}`);
  return result.stdout;
}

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
      if (url.includes("/api/ai")) this.aiResponses.push({ url, status: message.params.response.status });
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

function deviceShot(name) {
  try {
    const result = spawnSync(adb, ["exec-out", "screencap", "-p"], { maxBuffer: 20 * 1024 * 1024, timeout: 20000 });
    if (result.status === 0 && result.stdout?.length) writeFileSync(path.join(outDir, `${name}.png`), result.stdout);
  } catch {
    // Screenshot is supporting evidence only.
  }
}

async function connectToApp(timeoutMs = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const sockets = runAdb(["shell", "cat", "/proc/net/unix"]);
    const match = sockets.stdout.match(/webview_devtools_remote_(\d+)/);
    if (match) {
      runAdb(["forward", `tcp:${port}`, `localabstract:webview_devtools_remote_${match[1]}`]);
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2500) });
        if (response.ok) {
          const targets = await response.json();
          const target = targets.find((item) => item.type === "page" && item.url.startsWith(site));
          if (target?.webSocketDebuggerUrl) {
            const cdp = new Cdp(target.webSocketDebuggerUrl);
            await cdp.connect();
            await cdp.send("Runtime.enable");
            await cdp.send("Page.enable");
            await cdp.send("Network.enable");
            return { cdp, pid: match[1], targetUrl: target.url };
          }
        }
      } catch {
        // The forward or page target is not ready yet.
      }
    }
    await sleep(700);
  }
  throw new Error("Android WebView debugging target did not appear.");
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

async function waitForPath(cdp, pathname, timeoutMs = 45000) {
  return waitFor(
    async () => {
      const state = await cdp.eval(`({ path: location.pathname, ready: document.readyState })`);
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
  await waitForPath(cdp, "/login", 60000);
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
  return waitFor(
    async () => {
      const s = await cdp.eval(`({ path: location.pathname, alert: document.querySelector('[role=alert]')?.innerText || '', main: document.querySelector('main')?.innerText.slice(0, 300) || '' })`);
      if (s.alert && /invalid|error|failed|confirm/i.test(s.alert)) throw new Error(`Login error shown: ${s.alert}`);
      return s.path === "/dashboard" && s.main.length > 40 ? s : null;
    },
    "dashboard after sign in",
    60000,
  );
}

const clickVisible = (selector) => `(() => {
  const els = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const el = els[els.length - 1];
  if (!el) return false;
  el.click();
  return true;
})()`;

async function openMobileNav(cdp) {
  const opened = await cdp.eval(clickVisible('[aria-label="Open navigation"]'));
  if (!opened) throw new Error("Visible 'Open navigation' button not found.");
  await waitFor(
    () => cdp.eval(`[...document.querySelectorAll('a[href="/tasks"]')].some((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0; })`),
    "mobile navigation drawer",
    10000,
  );
}

async function navTo(cdp, href, expectedText) {
  await openMobileNav(cdp);
  const clicked = await cdp.eval(clickVisible(`a[href="${href}"]`));
  if (!clicked) throw new Error(`Visible link to ${href} not found in the drawer.`);
  await waitForPath(cdp, href, 30000);
  await waitFor(
    () => cdp.eval(`(() => { const m = document.querySelector('main'); return m && m.innerText.length > 60 && !m.querySelector('.skeleton'); })()`),
    `${href} content`,
    30000,
  );
  const text = await cdp.eval("document.querySelector('main').innerText");
  if (expectedText && !expectedText.test(text)) throw new Error(`${href} is missing expected text ${expectedText}.`);
  return text;
}

async function run() {
  let cdp = null;
  try {
    console.log("Starting PACEFERN with a clean app state ...");
    adbOk(["shell", "am", "force-stop", "com.pacefern.app"]);
    adbOk(["shell", "pm", "clear", "com.pacefern.app"]);
    adbOk(["shell", "am", "start", "-n", "com.pacefern.app/.MainActivity"]);
    await sleep(5000);
    console.log("Connecting to PACEFERN on the Android device ...");
    const first = await connectToApp();
    cdp = first.cdp;
    console.log(`Connected to app WebView: ${first.targetUrl}`);

    console.log("Step 1: load login and sign in with the test account.");
    await goto(cdp, `${site}/login`, "/login");
    await signIn(cdp);
    const dashboardText = await waitForContent(
      cdp,
      "dashboard content",
      (text) => text.length > 50 && /(Good (morning|afternoon|evening)|SET UP YOUR STUDY SPACE|Today)/i.test(text),
      20000,
    );
    await cdp.screenshot("01-dashboard-webview");
    deviceShot("01-dashboard-device");
    summary.dashboard = { path: "/dashboard", text: dashboardText.slice(0, 160) };

    console.log("Step 2: navigate with the mobile drawer: dashboard -> tasks -> assistant.");
    const tasksText = await navTo(cdp, "/tasks", /task/i);
    summary.navigation = { afterTasks: "/tasks", tasksSnippet: tasksText.slice(0, 120) };

    const assistantText = await navTo(cdp, "/assistant", /AI STUDY ASSISTANT/i);
    summary.navigation.afterAssistant = "/assistant";
    if (!/Understand it your way/i.test(assistantText)) throw new Error("Assistant page heading did not render.");

    console.log("Step 3: test the Android hardware back button uses WebView history.");
    adbOk(["shell", "input", "keyevent", "4"]);
    await waitForPath(cdp, "/tasks", 20000);
    const foreground = adbOk(["shell", "dumpsys", "activity", "activities"]);
    if (!/topResumedActivity=.*com\.pacefern\.app\/.MainActivity/.test(foreground)) {
      throw new Error("Hardware back exited the app instead of returning to the previous page.");
    }
    summary.hardwareBack = { from: "/assistant", to: "/tasks", appStillForeground: true };
    await navTo(cdp, "/assistant", /AI STUDY ASSISTANT/i);

    console.log("Step 4: run a real AI assistant request from the app UI.");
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
      (text) => text.length > beforeAnswer + 180 && !/Your answer will appear here/.test(text) && !/Thinking/i.test(text),
      90000,
    );
    const alertText = await cdp.eval("document.querySelector('[role=alert]')?.innerText || ''");
    if (alertText) throw new Error(`AI assistant showed an alert: ${alertText}`);
    if (!/photosynthesis/i.test(answer)) throw new Error("AI answer does not mention the requested topic.");
    if (!cdp.aiResponses.length) throw new Error("No /api/ai request was observed.");
    const aiResponse = cdp.aiResponses[cdp.aiResponses.length - 1];
    if (aiResponse.status !== 200) throw new Error(`AI request returned HTTP ${aiResponse.status}.`);
    await cdp.screenshot("02-assistant-answer-webview");
    deviceShot("02-assistant-answer-device");
    summary.ai = {
      status: aiResponse.status,
      beforeLength: beforeAnswer,
      afterLength: answer.length,
      snippet: answer.slice(-220),
    };

    console.log("Step 5: force-stop and relaunch the app, then verify the saved session.");
    cdp.close();
    adbOk(["shell", "am", "force-stop", "com.pacefern.app"]);
    await sleep(2500);
    adbOk(["shell", "am", "start", "-n", "com.pacefern.app/.MainActivity"]);
    const second = await connectToApp();
    cdp = second.cdp;
    await sleep(3500);
    await goto(cdp, `${site}/dashboard`, "/dashboard");
    const persisted = await waitForContent(
      cdp,
      "dashboard after relaunch",
      (text) => text.length > 50 && /(Good (morning|afternoon|evening)|SET UP YOUR STUDY SPACE|Today)/i.test(text),
      45000,
    );
    const persistedPath = await cdp.eval("location.pathname");
    if (persistedPath !== "/dashboard") throw new Error(`Session did not persist; landed on ${persistedPath}`);
    summary.sessionPersistence = { path: persistedPath, text: persisted.slice(0, 120) };
    deviceShot("03-session-restored");

    console.log("Step 6: sign out and verify a protected route redirects to login.");
    await openMobileNav(cdp);
    const signedOut = await cdp.eval(clickVisible('[aria-label="Sign out"]'));
    if (!signedOut) throw new Error("Visible Sign out button not found.");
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
    await waitFor(() => cdp.eval("document.querySelector('input[type=email]') ? true : false"), "login form after sign out");
    summary.signOut = { afterSignOut, protectedRouteRedirect: protectedRedirect, loginFormReachable: true };
    deviceShot("04-signed-out");

    writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
    console.log("ANDROID E2E PASSED");
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    if (cdp) cdp.close();
  }
}

run().catch((error) => {
  console.error("ANDROID E2E FAILED:", error.message);
  try {
    deviceShot("failure-device");
    writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ error: error.message, ...summary }, null, 2));
  } catch {
    // Ignore evidence write errors.
  }
  process.exit(1);
});
