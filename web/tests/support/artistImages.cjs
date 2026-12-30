const fs = require("node:fs");
const path = require("node:path");
const artists = require("../data/artists.json");

const colors = ["#b8dedd", "#ffd5b8", "#d5cef5", "#f5d1de", "#c8e4bd", "#f8e09f"];

function artistPhoto(name) {
  return "artist-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".png";
}

async function writeArtistImages(publicDir) {
  const upload = path.join(publicDir, "upload");
  fs.mkdirSync(upload, { recursive: true });
  const { chromium } = require("@playwright/test");
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    const page = await browser.newPage();
    for (const [index, { name }] of artists.entries()) {
      const png = await page.evaluate(({ name, color }) => {
        const canvas = document.createElement("canvas");
        canvas.width = 800;
        canvas.height = 600;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#202939";
        ctx.font = "54px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Artist " + name, 400, 300, 740);
        return canvas.toDataURL("image/png").split(",")[1];
      }, { name, color: colors[index % colors.length] });
      fs.writeFileSync(path.join(upload, artistPhoto(name)), png, "base64");
    }
  } finally {
    await browser.close();
  }
}

module.exports = { artistPhoto, writeArtistImages };
