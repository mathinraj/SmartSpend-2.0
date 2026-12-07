import type { StringTable } from './types';

/** Backup & restore with daily backups, and customizing Home in place. */
const backup: StringTable = {
  hi: {
    // Backup & restore
    'Backup & restore': 'बैकअप और रीस्टोर',
    'Daily backup on': 'रोज़ाना बैकअप चालू',
    'Daily backup off': 'रोज़ाना बैकअप बंद',
    'Daily backup': 'रोज़ाना बैकअप',
    'Back up every day': 'हर दिन बैकअप लें',
    'Saves a data backup once a day while you use SpendTrak. The last {count} are kept.':
      'SpendTrak इस्तेमाल करते समय दिन में एक बार डेटा बैकअप सेव होता है। आख़िरी {count} रखे जाते हैं।',
    'Saved to Downloads/{folder}': 'Downloads/{folder} में सेव होता है',
    'Saved only inside the app': 'सिर्फ़ ऐप के अंदर सेव होता है',
    'Stays even if the app is removed. Tap to change the folder.': 'ऐप हटाने पर भी बना रहता है। फ़ोल्डर बदलने के लिए टैप करें।',
    'Removed if the app is uninstalled. Tap to choose a folder in Downloads.': 'ऐप अनइंस्टॉल करने पर हट जाता है। Downloads में फ़ोल्डर चुनने के लिए टैप करें।',
    'Back up now': 'अभी बैकअप लें',
    'Last backup {time}': 'पिछला बैकअप {time}',
    'No daily backup yet': 'अभी तक कोई रोज़ाना बैकअप नहीं',
    'Last attempt failed: {error}': 'पिछली कोशिश नाकाम रही: {error}',
    'Backup saved': 'बैकअप सेव हो गया',
    'Saved to your {folder} folder.': 'आपके {folder} फ़ोल्डर में सेव हुआ।',
    'Saved in SpendTrak’s storage on this phone.': 'इस फ़ोन पर SpendTrak के स्टोरेज में सेव हुआ।',
    'Backup failed': 'बैकअप नहीं हो सका',
    'Import a backup file': 'बैकअप फ़ाइल इंपोर्ट करें',
    'A .json data backup from this phone, another phone, or the web app': 'इस फ़ोन, किसी और फ़ोन या वेब ऐप का .json डेटा बैकअप',
    'Daily backup · backup folder': 'रोज़ाना बैकअप · बैकअप फ़ोल्डर',
    'Daily backup · inside the app': 'रोज़ाना बैकअप · ऐप के अंदर',
    'Restore from Google Drive': 'Google Drive से रीस्टोर करें',
    'One of the last 7 days’ copies in your Drive': 'आपके Drive में पिछले 7 दिनों की कॉपी में से एक',
    'Restore the backup from {date}?': '{date} का बैकअप रीस्टोर करें?',
    'Merge adds only records you don’t have now. Replace deletes your current accounts, transactions, planned payments, and splits first.':
      '“मिलाएँ” से सिर्फ़ वे रिकॉर्ड जुड़ते हैं जो अभी आपके पास नहीं हैं। “सब बदलें” पहले आपके मौजूदा खाते, लेन-देन, प्लान किए भुगतान और बँटवारे मिटा देता है।',

    // Customizing Home
    'Customizing Home': 'होम कस्टमाइज़ हो रहा है',
    'Hold ≡ to move a section. Changes save as you go.': 'सेक्शन खिसकाने के लिए ≡ दबाकर रखें। बदलाव साथ-साथ सेव होते हैं।',
    'Show {section} on Home': 'होम पर {section} दिखाएँ',
    'Hidden from Home': 'होम पर छिपा है',
    '{what}. Nothing to show yet, so Home skips it for now.': '{what}। अभी दिखाने को कुछ नहीं है, इसलिए होम पर यह फ़िलहाल नहीं दिखता।',
  },
  ta: {
    // Backup & restore
    'Backup & restore': 'காப்புப்பிரதி & மீட்டெடுப்பு',
    'Daily backup on': 'தினசரி காப்புப்பிரதி இயக்கத்தில்',
    'Daily backup off': 'தினசரி காப்புப்பிரதி நிறுத்தத்தில்',
    'Daily backup': 'தினசரி காப்புப்பிரதி',
    'Back up every day': 'ஒவ்வொரு நாளும் காப்புப்பிரதி எடு',
    'Saves a data backup once a day while you use SpendTrak. The last {count} are kept.':
      'SpendTrak-ஐப் பயன்படுத்தும்போது நாளுக்கு ஒருமுறை தரவுக் காப்புப்பிரதி சேமிக்கப்படும். கடைசி {count} வைக்கப்படும்.',
    'Saved to Downloads/{folder}': 'Downloads/{folder}-இல் சேமிக்கப்படுகிறது',
    'Saved only inside the app': 'ஆப்பிற்குள் மட்டும் சேமிக்கப்படுகிறது',
    'Stays even if the app is removed. Tap to change the folder.': 'ஆப்பை நீக்கினாலும் இருக்கும். கோப்புறையை மாற்ற தட்டவும்.',
    'Removed if the app is uninstalled. Tap to choose a folder in Downloads.': 'ஆப்பை நீக்கினால் அழிந்துவிடும். Downloads-இல் ஒரு கோப்புறையைத் தேர்வுசெய்ய தட்டவும்.',
    'Back up now': 'இப்போதே காப்புப்பிரதி எடு',
    'Last backup {time}': 'கடைசி காப்புப்பிரதி {time}',
    'No daily backup yet': 'இன்னும் தினசரி காப்புப்பிரதி இல்லை',
    'Last attempt failed: {error}': 'கடைசி முயற்சி தோல்வியடைந்தது: {error}',
    'Backup saved': 'காப்புப்பிரதி சேமிக்கப்பட்டது',
    'Saved to your {folder} folder.': 'உங்கள் {folder} கோப்புறையில் சேமிக்கப்பட்டது.',
    'Saved in SpendTrak’s storage on this phone.': 'இந்த போனில் SpendTrak சேமிப்பகத்தில் சேமிக்கப்பட்டது.',
    'Backup failed': 'காப்புப்பிரதி தோல்வியடைந்தது',
    'Import a backup file': 'காப்புப்பிரதிக் கோப்பை இறக்குமதி செய்',
    'A .json data backup from this phone, another phone, or the web app': 'இந்த போன், வேறு போன் அல்லது வெப் ஆப்பின் .json தரவுக் காப்புப்பிரதி',
    'Daily backup · backup folder': 'தினசரி காப்புப்பிரதி · காப்புப்பிரதிக் கோப்புறை',
    'Daily backup · inside the app': 'தினசரி காப்புப்பிரதி · ஆப்பிற்குள்',
    'Restore from Google Drive': 'Google Drive-இலிருந்து மீட்டெடு',
    'One of the last 7 days’ copies in your Drive': 'உங்கள் Drive-இல் உள்ள கடந்த 7 நாட்களின் நகல்களில் ஒன்று',
    'Restore the backup from {date}?': '{date} காப்புப்பிரதியை மீட்டெடுக்கவா?',
    'Merge adds only records you don’t have now. Replace deletes your current accounts, transactions, planned payments, and splits first.':
      '“இணை” இப்போது உங்களிடம் இல்லாத பதிவுகளை மட்டும் சேர்க்கும். “அனைத்தையும் மாற்று” முதலில் உங்கள் தற்போதைய கணக்குகள், பரிவர்த்தனைகள், திட்டமிட்ட கட்டணங்கள், பகிர்வுகளை நீக்கும்.',

    // Customizing Home
    'Customizing Home': 'முகப்பைத் தனிப்பயனாக்குகிறீர்கள்',
    'Hold ≡ to move a section. Changes save as you go.': 'பகுதியை நகர்த்த ≡ ஐ அழுத்திப் பிடிக்கவும். மாற்றங்கள் உடனுக்குடன் சேமிக்கப்படும்.',
    'Show {section} on Home': 'முகப்பில் {section} காட்டு',
    'Hidden from Home': 'முகப்பில் மறைக்கப்பட்டுள்ளது',
    '{what}. Nothing to show yet, so Home skips it for now.': '{what}. இப்போது காட்ட எதுவும் இல்லை, எனவே முகப்பில் இது தற்போது தோன்றாது.',
  },
};

export default backup;
