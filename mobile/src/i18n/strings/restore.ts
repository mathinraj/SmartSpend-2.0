import type { StringTable } from './types';

/** Restoring a backup during onboarding, Settings search and tiles, and the new-user hints on Home. */
const restore: StringTable = {
  hi: {
    // Restore during onboarding
    'Restore your data': 'अपना डेटा वापस लाएँ',
    'Used SpendTrak before? Bring back your accounts, transactions and settings from a backup.':
      'पहले SpendTrak इस्तेमाल किया है? अपने खाते, लेन-देन और सेटिंग्स बैकअप से वापस लाएँ।',
    'Backup found': 'बैकअप मिला',
    'Found on this phone': 'इसी फ़ोन पर मिला',
    'Found in your backup folder': 'आपके बैकअप फ़ोल्डर में मिला',
    'From the file you chose': 'आपकी चुनी फ़ाइल से',
    'Sign in with the Google account you synced with': 'उसी Google खाते से साइन इन करें जिससे आपने सिंक किया था',
    'Find in your backup folder': 'अपने बैकअप फ़ोल्डर में ढूँढें',
    'Downloads/spendtrak-backup, where daily backups and exports are saved': 'Downloads/spendtrak-backup, जहाँ रोज़ाना बैकअप और एक्सपोर्ट सेव होते हैं',
    'Choose a backup file': 'बैकअप फ़ाइल चुनें',
    'Skip, I’m new to SpendTrak': 'छोड़ें, SpendTrak मेरे लिए नया है',
    'Looking for your backup…': 'आपका बैकअप ढूँढ रहे हैं…',
    'Restoring your data…': 'आपका डेटा वापस ला रहे हैं…',
    'Restoring from Google Drive…': 'Google Drive से वापस ला रहे हैं…',
    'Couldn’t restore': 'वापस नहीं ला सके',
    'No SpendTrak data in this Google account': 'इस Google खाते में SpendTrak का कोई डेटा नहीं है',
    'Google Drive sync stays on, so what you add from now on is backed up there. You can change the account in Settings.':
      'Google Drive सिंक चालू रहेगा, इसलिए अब से आप जो जोड़ेंगे उसका बैकअप वहाँ होगा। खाता सेटिंग्स में बदल सकते हैं।',
    'There’s no SpendTrak backup in that folder.': 'उस फ़ोल्डर में SpendTrak का कोई बैकअप नहीं है।',

    // App lock after a restore
    'App lock is off': 'ऐप लॉक बंद है',
    'Your data was restored, but the PIN stays on the phone where it was set. Set a new one in Settings → App lock.':
      'आपका डेटा वापस आ गया, पर PIN उसी फ़ोन पर रहता है जहाँ वह बनाया गया था। सेटिंग्स → ऐप लॉक में नया PIN बनाएँ।',

    // Settings
    'Search settings': 'सेटिंग्स खोजें',
    'Excel, PDF and CSV reports': 'Excel, PDF और CSV रिपोर्ट',
    'No settings match “{query}”': '“{query}” से मेल खाती कोई सेटिंग नहीं',
    Never: 'कभी नहीं',
    'Google Drive': 'Google Drive',
    'Free, private and without ads. Send it to friends and family who want to keep an eye on their money.':
      'मुफ़्त, निजी और बिना विज्ञापन। इसे उन दोस्तों और परिवार को भेजें जो अपने पैसों पर नज़र रखना चाहते हैं।',

    // Home
    'New here? Explore SpendTrak with sample data first. You can remove it anytime.':
      'नए हैं? पहले सैंपल डेटा के साथ SpendTrak देखें। इसे कभी भी हटा सकते हैं।',
    'Try it': 'आज़माएँ',
  },
  ta: {
    // Restore during onboarding
    'Restore your data': 'உங்கள் தரவை மீட்டெடுங்கள்',
    'Used SpendTrak before? Bring back your accounts, transactions and settings from a backup.':
      'முன்பு SpendTrak பயன்படுத்தினீர்களா? உங்கள் கணக்குகள், பரிவர்த்தனைகள், அமைப்புகளைக் காப்புப்பிரதியிலிருந்து மீட்டெடுங்கள்.',
    'Backup found': 'காப்புப்பிரதி கிடைத்தது',
    'Found on this phone': 'இந்த போனில் கிடைத்தது',
    'Found in your backup folder': 'உங்கள் காப்புப்பிரதிக் கோப்புறையில் கிடைத்தது',
    'From the file you chose': 'நீங்கள் தேர்ந்தெடுத்த கோப்பிலிருந்து',
    'Sign in with the Google account you synced with': 'ஒத்திசைத்த அதே Google கணக்கில் உள்நுழையவும்',
    'Find in your backup folder': 'காப்புப்பிரதிக் கோப்புறையில் தேடு',
    'Downloads/spendtrak-backup, where daily backups and exports are saved': 'Downloads/spendtrak-backup, தினசரி காப்புப்பிரதிகளும் ஏற்றுமதிகளும் சேமிக்கப்படும் இடம்',
    'Choose a backup file': 'காப்புப்பிரதிக் கோப்பைத் தேர்வுசெய்',
    'Skip, I’m new to SpendTrak': 'தவிர், SpendTrak எனக்குப் புதிது',
    'Looking for your backup…': 'உங்கள் காப்புப்பிரதியைத் தேடுகிறோம்…',
    'Restoring your data…': 'உங்கள் தரவை மீட்டெடுக்கிறோம்…',
    'Restoring from Google Drive…': 'Google Drive-இலிருந்து மீட்டெடுக்கிறோம்…',
    'Couldn’t restore': 'மீட்டெடுக்க முடியவில்லை',
    'No SpendTrak data in this Google account': 'இந்த Google கணக்கில் SpendTrak தரவு இல்லை',
    'Google Drive sync stays on, so what you add from now on is backed up there. You can change the account in Settings.':
      'Google Drive ஒத்திசைவு இயக்கத்தில் இருக்கும், எனவே இனி நீங்கள் சேர்ப்பவை அங்கே காப்புப்பிரதி எடுக்கப்படும். கணக்கை அமைப்புகளில் மாற்றலாம்.',
    'There’s no SpendTrak backup in that folder.': 'அந்தக் கோப்புறையில் SpendTrak காப்புப்பிரதி இல்லை.',

    // App lock after a restore
    'App lock is off': 'ஆப் பூட்டு நிறுத்தப்பட்டுள்ளது',
    'Your data was restored, but the PIN stays on the phone where it was set. Set a new one in Settings → App lock.':
      'உங்கள் தரவு மீட்டெடுக்கப்பட்டது, ஆனால் PIN அமைக்கப்பட்ட போனிலேயே இருக்கும். அமைப்புகள் → ஆப் பூட்டில் புதிய PIN அமைக்கவும்.',

    // Settings
    'Search settings': 'அமைப்புகளைத் தேடு',
    'Excel, PDF and CSV reports': 'Excel, PDF, CSV அறிக்கைகள்',
    'No settings match “{query}”': '“{query}”-க்குப் பொருந்தும் அமைப்பு இல்லை',
    Never: 'ஒருபோதும் இல்லை',
    'Google Drive': 'Google Drive',
    'Free, private and without ads. Send it to friends and family who want to keep an eye on their money.':
      'இலவசம், தனிப்பட்டது, விளம்பரம் இல்லை. தங்கள் பணத்தைக் கவனிக்க விரும்பும் நண்பர்களுக்கும் குடும்பத்தினருக்கும் அனுப்புங்கள்.',

    // Home
    'New here? Explore SpendTrak with sample data first. You can remove it anytime.':
      'புதியவரா? முதலில் மாதிரித் தரவுடன் SpendTrak-ஐப் பாருங்கள். எப்போது வேண்டுமானாலும் நீக்கலாம்.',
    'Try it': 'முயன்று பார்',
  },
};

export default restore;
