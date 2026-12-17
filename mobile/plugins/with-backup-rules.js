// Android Auto Backup rules: back up the database and the app's files (daily backups, profile photo)
// with the user's Google account, so reinstalling or moving to a new phone brings the data back.
// SecureStore's preferences must stay out: they're encrypted with a keystore key that isn't backed up,
// so a restored copy couldn't be read. The app lock PIN lives there, and the app turns the lock off
// when it finds the lock enabled without a PIN (see src/lib/lock.ts).
const fs = require("fs");
const path = require("path");
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

const RULES = `
    <include domain="file" path="."/>
    <include domain="database" path="."/>
    <include domain="sharedpref" path="."/>
    <exclude domain="sharedpref" path="SecureStore"/>
`;

// Android 11 and lower.
const BACKUP_RULES = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>${RULES}</full-backup-content>
`;

// Android 12 and higher: the same rules for cloud backups and for phone-to-phone transfers.
const EXTRACTION_RULES = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>${RULES}  </cloud-backup>
  <device-transfer>${RULES}  </device-transfer>
</data-extraction-rules>
`;

module.exports = function withBackupRules(config) {
  config = withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    app.$["android:allowBackup"] = "true";
    app.$["android:fullBackupContent"] = "@xml/spendtrak_backup_rules";
    app.$["android:dataExtractionRules"] = "@xml/spendtrak_data_extraction_rules";
    return config;
  });
  return withDangerousMod(config, [
    "android",
    (config) => {
      const xml = path.join(config.modRequest.platformProjectRoot, "app/src/main/res/xml");
      fs.mkdirSync(xml, { recursive: true });
      fs.writeFileSync(path.join(xml, "spendtrak_backup_rules.xml"), BACKUP_RULES);
      fs.writeFileSync(path.join(xml, "spendtrak_data_extraction_rules.xml"), EXTRACTION_RULES);
      return config;
    },
  ]);
};
