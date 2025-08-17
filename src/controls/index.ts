import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";

puppeteer.use(StealthPlugin()); // enable stealth evasions

const browser = await puppeteer.launch({
  executablePath: "/usr/lib/chromium/chromium",
  headless: false,
  userDataDir: "/home/anoch/.config/chromium",
  args: [
    "--profile-directory=Default",
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-blink-features=AutomationControlled",
    // "--use-fake-ui-for-media-stream", // allow the camera
  ],
});

const googleHome = await browser.newPage();
await googleHome.goto("https://home.google.com/home/1-358c923d39afa9451aefbf21cec94d3b269f2b18e2a4d142923dfc5e522ee296/automations");

await googleHome.waitForSelector('mat-card', { timeout: 30000 });
// Optional: see page console logs
googleHome.on('console', (msg) => console.log('[page]', msg.text()));

async function getAutomationButton(automationName: string) {
  const lastIdx = await googleHome.$$eval(
      'mat-card',
      (cards, targetName) => {
        const norm = (s: string) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
        const t = norm(targetName);

        const matches = [];
        for (let i = 0; i < cards.length; i++) {
          // Try both class variants just in case
          const el = cards[i].querySelector('.automation-name');

          if (el && norm(el.textContent) === t) matches.push(i);
        }
        return matches.length ? matches[matches.length - 1] : -1; // last match
      },
      automationName
  );

  if (typeof lastIdx === "undefined" || lastIdx < 0) throw new Error('No matching automation found');

  const cards = await googleHome.$$('mat-card');
  const card = cards[lastIdx];

  return await card?.$("button");
}

const toggleLights = await getAutomationButton("toggle master lights");

const controllerPage = await browser.newPage();
await controllerPage.bringToFront();
await controllerPage.goto("http://localhost:3000");

type LandmarkSelectedEvent = {
  type: 'landmark-selected';
  id: number;          // internal numeric ID of the landmark
  name: string;        // CURRENT (possibly edited) name of the landmark
  angle: number;       // degrees between pointing direction and landmark
  thresholdDeg: number;
  heldSeconds: number; // seconds held before selection fired
  ts: number;          // epoch millis
};

// Expose a function the page can call.
// If this script is a child process, forward via process.send; otherwise log it.
await controllerPage.exposeFunction("sendEventToParent", async (data: LandmarkSelectedEvent) => {
  if (data.type !== "landmark-selected") return;
  
  await googleHome.bringToFront();
  await toggleLights?.click();
  await controllerPage.bringToFront();
});