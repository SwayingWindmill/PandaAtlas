const { withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const HALF_AN_HOUR = 1_800_000;

/**
 * Adds to the Android widgets of expo-widgets what it has no setting for: they look at the clock every half hour, which is as often
 * as Android allows, the list of widgets shows a picture of each, and `empty` are what they show before the app has made one. Mods run last to first, so this stands before expo-widgets.
 */
module.exports = function withWidgetExtras(config, { previews, empty }) {
  return withDangerousMod(config, [
    "android",
    (config) => {
      const res = path.join(config.modRequest.platformProjectRoot, "app/src/main/res");
      fs.mkdirSync(path.join(res, "drawable-nodpi"), { recursive: true });
      for (const file of empty) fs.copyFileSync(path.join(config.modRequest.projectRoot, file), path.join(res, "drawable-nodpi", path.basename(file)));
      for (const [widget, preview] of Object.entries(previews)) {
        const info = path.join(res, "xml", `${widget}_info.xml`);
        const picture = `preview_${widget}`;
        fs.copyFileSync(path.join(config.modRequest.projectRoot, preview), path.join(res, "drawable-nodpi", `${picture}${path.extname(preview)}`));
        const xml = fs.readFileSync(info, "utf8");
        const more = xml.replace('android:updatePeriodMillis="0"', `android:updatePeriodMillis="${HALF_AN_HOUR}"\n  android:previewImage="@drawable/${picture}"`);
        if (more === xml) throw new Error(`expo-widgets no longer writes updatePeriodMillis="0" in ${info}`);
        fs.writeFileSync(info, more);
      }
      return config;
    },
  ]);
};
