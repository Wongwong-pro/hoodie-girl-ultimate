const path = require("node:path");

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
  electronDist: async () => path.join(__dirname, "node_modules", "electron", "dist"),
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
