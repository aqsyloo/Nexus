import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const tag = process.env.TAG;
if (!/^v\d+\.\d+\.\d+(-(beta|rc)\.[1-9]\d{0,3})?$/.test(tag)) throw Error("Invalid release tag");
const logo = readFileSync("src/nexus.png").toString("base64");
const page = `<!doctype html><meta charset="utf-8"><style>
* {box-sizing:border-box}
body {margin:0;width:1200px;height:630px;overflow:hidden;color:white;font:600 24px Arial,sans-serif;
background:radial-gradient(ellipse at 86% 76%,#61269777,transparent 42%),radial-gradient(ellipse at 65% 28%,#10599288,transparent 50%),#080f22}
main{height:100%;padding:72px 80px;background:linear-gradient(90deg,#080f22 15%,transparent 80%),repeating-linear-gradient(90deg,#a4eaff0b 0 1px,transparent 1px 60px),repeating-linear-gradient(#a4eaff0b 0 1px,transparent 1px 60px)}
img{position:absolute;width:448px;height:448px;object-fit:contain;right:80px;top:91px;filter:drop-shadow(0 10px 28px #2b8aff44)}
header{display:flex;align-items:center;gap:18px;letter-spacing:5px;font-size:21px;color:#8edefb}
header:before{content:"";width:48px;height:4px;background:#67e7fa}
h1{font-size:136px;letter-spacing:-7px;margin:71px 0 0;line-height:1.04}
strong{font-size:${tag.length > 9 ? 65 : 94}px;letter-spacing:-3px;background:linear-gradient(110deg,#5fe9ff,#be81ff);background-clip:text;color:transparent}
footer{position:absolute;bottom:73px;display:flex;align-items:center;gap:22px;color:#b5c5e1;font-weight:400}
i{width:5px;height:5px;border-radius:50%;background:#79deff}
</style><main><header>NEW RELEASE</header><h1>Nexus</h1><strong>${tag}</strong>
<footer>Windows x64<i></i>${tag === "v1.0.0" ? "Beyond 1.0" : tag.includes("-rc.") ? "Beyond RC" : tag.includes("-beta.") ? "Beyond Beta" : tag === "v0.9.9" ? "Wallpaper Studio" : tag === "v0.9.8" ? "Desktop Studio" : tag === "v0.9.7" ? "Wallpaper Engine" : tag === "v0.9.6" ? "Nexus Setup" : tag === "v0.9.5" ? "Nexus Studio" : tag === "v0.9.0" ? "System Care" : "Release notes"}<i></i>@nexusaq</footer><img src="data:image/png;base64,${logo}"></main>`;
writeFileSync("card.html", page);
execFileSync(
  process.env.CHROME || "google-chrome",
  [
    "--headless",
    "--disable-gpu",
    "--no-first-run",
    "--disable-background-networking",
    "--user-data-dir=" + resolve("profile"),
    "--window-size=1200,630",
    "--force-device-scale-factor=1",
    "--screenshot=" + resolve("card.png"),
    pathToFileURL(resolve("card.html")).href,
  ],
  { timeout: 45000 },
);
