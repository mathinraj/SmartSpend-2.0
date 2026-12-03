// Icons for the app shortcuts shown when the launcher icon is long-pressed (src/lib/app-shortcuts.ts).
// Each is an adaptive icon: a white Material Symbols (rounded) glyph on SpendTrak purple, with a
// monochrome layer for themed icons. Material Symbols are Apache-2.0 licensed by Google.
const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");

const BACKGROUND = "#6C5CE7";

/** Material Symbols path data, in their 960-unit viewBox (0 -960 960 960). */
const GLYPHS = {
  "add": "M450-450H230q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h220v-220q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v220h220q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H510v220q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37v-220Z",
  "income": "M450-274v-496q0-13 8.5-21.5T480-800q13 0 21.5 8.5T510-770v496l227-227q9-9 21-9t21 9q9 9 9 21t-9 21L501-181q-5 5-10 7t-11 2q-6 0-11-2t-10-7L181-459q-9-9-9-21t9-21q9-9 21-9t21 9l227 227Z",
  "sms": "M240-240 131-131q-14 14-32.5 6.34Q80-132.31 80-152v-668q0-24 18-42t42-18h680q24 0 42 18t18 42v520q0 24-18 42t-42 18H240Zm-26-60h606v-520H140v600l74-80Zm-74 0v-520 520Zm194.5-234.5Q346-546 346-563t-11.5-28.5Q323-603 306-603t-28.5 11.5Q266-580 266-563t11.5 28.5Q289-523 306-523t28.5-11.5Zm177 0Q523-546 523-563t-11.5-28.5Q500-603 483-603t-28.5 11.5Q443-580 443-563t11.5 28.5Q466-523 483-523t28.5-11.5Zm170 0Q693-546 693-563t-11.5-28.5Q670-603 653-603t-28.5 11.5Q613-580 613-563t11.5 28.5Q636-523 653-523t28.5-11.5Z",
  "share": "M686-80q-47.5 0-80.75-33.25T572-194q0-8 5-34L278-403q-16.28 17.34-37.64 27.17Q219-366 194-366q-47.5 0-80.75-33T80-480q0-48 33.25-81T194-594q24 0 45 9.3 21 9.29 37 25.7l301-173q-2-8-3.5-16.5T572-766q0-47.5 33.25-80.75T686-880q47.5 0 80.75 33.25T800-766q0 47.5-33.25 80.75T686-652q-23.27 0-43.64-9Q622-670 606-685L302-516q3 8 4.5 17.5t1.5 18q0 8.5-1 16t-3 15.5l303 173q16-15 36.09-23.5 20.1-8.5 43.07-8.5Q734-308 767-274.75T800-194q0 47.5-33.25 80.75T686-80Zm.04-60q22.96 0 38.46-15.54 15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5Zm-492-286q22.96 0 38.46-15.54 15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5ZM724.5-727.54q15.5-15.53 15.5-38.5 0-22.96-15.54-38.46-15.53-15.5-38.5-15.5-22.96 0-38.46 15.54-15.5 15.53-15.5 38.5 0 22.96 15.54 38.46 15.53 15.5 38.5 15.5 22.96 0 38.46-15.54ZM686-194ZM194-480Zm492-286Z",
  "analytics": "M510-510h309q-11-122-98.5-211.5T510-819v309Zm-60 369v-678q-131 11-220.5 109T140-480q0 132 89.5 230T450-141Zm60 0q123-8 210.5-97.5T819-450H510v309Zm-30-339Zm0 400q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"
};

/** The glyph, 44dp, centred in the 108dp adaptive icon canvas. */
function glyph(d) {
  const size = 44;
  const offset = (108 - size) / 2;
  const scale = size / 960;
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
  <group android:translateX="${offset}" android:translateY="${offset + size}" android:scaleX="${scale}" android:scaleY="${scale}">
    <path android:fillColor="#FFFFFF" android:pathData="${d}"/>
  </group>
</vector>
`;
}

const adaptive = (name) => `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background><color android:color="${BACKGROUND}"/></background>
  <foreground android:drawable="@drawable/${name}_glyph"/>
  <monochrome android:drawable="@drawable/${name}_glyph"/>
</adaptive-icon>
`;

/** Before Android 8 (no adaptive icons): a purple circle with the glyph. */
const legacy = (name) => `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:top="4dp" android:bottom="4dp" android:left="4dp" android:right="4dp">
    <shape android:shape="oval"><solid android:color="${BACKGROUND}"/></shape>
  </item>
  <item android:drawable="@drawable/${name}_glyph"/>
</layer-list>
`;

module.exports = function withShortcutIcons(config) {
  return withDangerousMod(config, [
    "android",
    (config) => {
      const res = path.join(config.modRequest.platformProjectRoot, "app/src/main/res");
      const drawable = path.join(res, "drawable");
      const drawable26 = path.join(res, "drawable-v26");
      fs.mkdirSync(drawable, { recursive: true });
      fs.mkdirSync(drawable26, { recursive: true });
      // Looked up by name at runtime, so release builds' resource shrinking must not drop them.
      const raw = path.join(res, "raw");
      fs.mkdirSync(raw, { recursive: true });
      fs.writeFileSync(
        path.join(raw, "shortcut_icons_keep.xml"),
        '<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@drawable/shortcut_*" />\n'
      );
      for (const [key, d] of Object.entries(GLYPHS)) {
        const name = `shortcut_${key}`;
        fs.writeFileSync(path.join(drawable, `${name}_glyph.xml`), glyph(d));
        fs.writeFileSync(path.join(drawable, `${name}.xml`), legacy(name));
        fs.writeFileSync(path.join(drawable26, `${name}.xml`), adaptive(name));
      }
      return config;
    },
  ]);
};
