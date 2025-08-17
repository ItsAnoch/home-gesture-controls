import puppeteer, { Page } from "puppeteer";

const browser = await puppeteer.launch({
    headless: false,
    executablePath: "/usr/lib/chromium/chromium",
});

const [ page ] = await browser.pages() as [ Page ];

await page.goto("http://localhost:5500");