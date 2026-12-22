import { readFileSync } from "node:fs";

const { TAG: tag, GH_TOKEN, TELEGRAM_BOT_TOKEN, PUBLISH } = process.env;
const channel = "@nexusaq";
const repo = "aqsyloo/Nexus";
if (!/^v\d+\.\d+\.\d+(-(beta|rc)\.[1-9]\d{0,3})?$/.test(tag) || !GH_TOKEN || !TELEGRAM_BOT_TOKEN)
  throw Error("Check tag and workflow secrets");

async function github(path, body) {
  const res = await fetch(
    "https://api.github.com/repos/" + repo + "/releases/" + path,
    {
      method: body === undefined ? "GET" : "PATCH",
      headers: {
        Authorization: "Bearer " + GH_TOKEN,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify({ body }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!res.ok) throw Error("GitHub release request failed, HTTP " + res.status);
  return res.json();
}

async function telegram(
  method,
  body,
  retries = method.startsWith("get") ? 2 : 0,
) {
  // Avoid logging request URLs, which include the bot credential.
  const data = await fetch(
    "https://api.telegram.org/bot" + TELEGRAM_BOT_TOKEN + "/" + method,
    {
      method: "POST",
      headers: { Connection: "close" },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    },
  )
    .then((r) => r.json())
    .catch(async (err) => {
      if (retries) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return { ok: true, result: await telegram(method, body, retries - 1) };
      }
      throw Error(
        "No confirmed response from " +
          method +
          " (" +
          (err.cause?.code || err.name) +
          ")",
      );
    });
  if (!data.ok)
    throw Error(method + " rejected, Telegram error " + data.error_code);
  return data.result;
}

function caption(notes) {
  const features =
    tag === "v0.6.0"
      ? [
          "Compare gaming sessions with average FPS, 1% lows and 0.1% lows. Record with PresentMon or import a CSV.",
          "Inspect up to 30 minutes of system activity and export the selected range.",
          "Check battery wear, set temperature alerts and test ping and packet loss.",
          "Try the new Tide theme and daily update checks.",
        ]
      : notes
          .split(/\r?\n/)
          .filter((s) => s.startsWith("- "))
          .map((s) => s.slice(2).replace(/[*`]/g, ""));
  let text =
    "Nexus " +
    tag +
    " is here!\n\n" +
    (tag === "v0.6.0"
      ? "Did your settings improve frame stability? Compare two runs to see where frame times spiked.\n\n"
      : "");
  for (const item of features.slice(0, 5)) {
    if (text.length + item.length > 800) break;
    text += "• " + item + "\n";
  }
  if (tag === "v0.6.0")
    text +=
      "\nLive capture requires ETW permissions. Sensor availability varies by device.\n";
  text += installer
    ? "\nWindows x64 · Setup or portable ZIP\n\n#Nexus #Windows #Update"
    : "\nWindows x64 · Portable\nExtract the ZIP and run Nexus.exe.\n\n#Nexus #Windows #Update";
  if (/[^\x20-\x7e\n•·–—’“”…]/u.test(text))
    throw Error("Review English release copy");
  return text;
}

const release = await github("tags/" + tag);
const download =
  "https://github.com/" +
  repo +
  "/releases/download/" +
  tag +
  "/Nexus-Windows-x64.zip";
if (
  release.tag_name !== tag ||
  release.draft ||
  release.prerelease !== (tag.includes("-beta.")||tag.includes("-rc.")) ||
  !release.assets.some(
    (a) => a.browser_download_url === download && a.state === "uploaded",
  )
)
  throw Error("A published Windows ZIP is required");
const installer =
  release.assets.find(
    (a) =>
      a.state === "uploaded" &&
      a.browser_download_url ===
        download.replace("Nexus-Windows-x64.zip", "Nexus-Setup-x64.exe"),
  ) ||
  release.assets.find(
    (a) =>
      a.state === "uploaded" &&
      a.browser_download_url === download.replace(/\.zip$/, ".msi"),
  );
const notes = release.body || "";
if (notes.includes("<!-- nexus-telegram:")) {
  console.log(
    "Already sent or reserved. Check the channel before clearing any pending marker.",
  );
  process.exit(0);
}
const bot = await telegram("getMe");
const member = await telegram(
  "getChatMember",
  new URLSearchParams({ chat_id: channel, user_id: String(bot.id) }),
);
if (!member.can_post_messages)
  throw Error("Grant the bot permission to post in " + channel);
console.log("Verified @" + bot.username + " can post to " + channel);
const form = new FormData();
form.set("chat_id", channel);
form.set(
  "photo",
  new Blob([readFileSync("card.png")], { type: "image/png" }),
  "card.png",
);
form.set("caption", caption(notes));
form.set(
  "reply_markup",
  JSON.stringify({
    inline_keyboard: [
      [
        ...(installer
          ? [{ text: "Installer", url: installer.browser_download_url }]
          : []),
        { text: installer ? "Portable ZIP" : "Download", url: download },
        { text: "GitHub", url: release.html_url },
      ],
    ],
  }),
);
if (PUBLISH === "true") {
  // Reserve before sending. Never automatically retry an ambiguous Telegram response.
  const pending = notes + "\n\n<!-- nexus-telegram:pending -->";
  await github(release.id, pending);
  const post = await telegram("sendPhoto", form);
  const url = "https://t.me/nexusaq/" + post.message_id;
  console.log(url);
  await github(
    release.id,
    pending.replace("nexus-telegram:pending", "nexus-telegram:" + url),
  );
} else console.log("Preview only", form.get("caption"));
