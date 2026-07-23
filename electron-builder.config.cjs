const fs = require("node:fs");
const path = require("node:path");

const localElectronDist = path.join(__dirname, "node_modules", "electron", "dist");
const useLocalElectronDist =
  process.env.CI !== "true" && fs.existsSync(path.join(localElectronDist, "electron.exe"));

module.exports = {
  appId: "io.github.hoodiegirl.ultimate",
  productName: "Hoodie Girl Ultimate",
  asar: true,
  compression: "maximum",
  electronLanguages: ["en-US", "zh-CN"],
  directories: {
    output: "release",
    buildResources: "assets/pet"
  },
  files: [
    "src/**/*",
    "assets/pet/**/*",
    "package.json",
    "LICENSE",
    "README.md"
  ],
  ...(useLocalElectronDist
    ? {
        electronDist: async () => localElectronDist
      }
    : {}),
  win: {
    icon: "assets/pet/icon.ico",
    target: ["portable"],
    artifactName: "${productName}-${version}-portable.${ext}"
  },
  portable: {
    artifactName: "${productName}-${version}-portable.${ext}",
    requestExecutionLevel: "user"
  }
};
