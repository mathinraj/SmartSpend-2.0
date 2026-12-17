import type { StringTable } from './types';

/** Selecting several bank messages at once, and the shorter category and profile forms. */
const bulk: StringTable = {
  hi: {
    // Bank messages, several at once
    Select: 'चुनें',
    'Select all': 'सभी चुनें',
    '{count} selected': '{count} चुने गए',
    'Touch and hold to select several messages': 'कई मैसेज चुनने के लिए दबाकर रखें',
    'Ignore 1 message?': '1 मैसेज अनदेखा करें?',
    'Ignore {count} messages?': '{count} मैसेज अनदेखा करें?',
    'They won’t be added. You can still see them in Messages looked at.': 'ये जोड़े नहीं जाएँगे। आप इन्हें “देखे गए मैसेज” में अब भी देख सकते हैं।',
    'Choose one kind of message': 'एक ही तरह के मैसेज चुनें',
    'A category can be set for spending or for income messages, not both at once. Card bill payments and ATM withdrawals don’t need one.':
      'श्रेणी खर्च या आय के मैसेज के लिए चुनी जा सकती है, दोनों के लिए एक साथ नहीं। कार्ड बिल भुगतान और ATM निकासी को श्रेणी की ज़रूरत नहीं।',
    'For 1 message': '1 मैसेज के लिए',
    'For {count} messages': '{count} मैसेज के लिए',
    'Nothing added yet': 'अभी कुछ नहीं जोड़ा गया',
    '1 added': '1 जोड़ा गया',
    '{count} added': '{count} जोड़े गए',
    '1 message still needs an account or category.': '1 मैसेज के लिए अभी खाता या श्रेणी चुननी है।',
    '{count} messages still need an account or category.': '{count} मैसेज के लिए अभी खाता या श्रेणी चुननी है।',

    // Shorter forms
    'Name and icon': 'नाम और आइकन',
    Avatar: 'अवतार',
    'Pick a picture for your profile': 'अपनी प्रोफ़ाइल के लिए तस्वीर चुनें',
    'Pick one to use instead of your photo': 'अपनी फ़ोटो की जगह इस्तेमाल करने के लिए एक चुनें',
  },
  ta: {
    // Bank messages, several at once
    Select: 'தேர்ந்தெடு',
    'Select all': 'அனைத்தையும் தேர்ந்தெடு',
    '{count} selected': '{count} தேர்ந்தெடுக்கப்பட்டன',
    'Touch and hold to select several messages': 'பல செய்திகளைத் தேர்ந்தெடுக்க அழுத்திப் பிடிக்கவும்',
    'Ignore 1 message?': '1 செய்தியைப் புறக்கணிக்கவா?',
    'Ignore {count} messages?': '{count} செய்திகளைப் புறக்கணிக்கவா?',
    'They won’t be added. You can still see them in Messages looked at.': 'இவை சேர்க்கப்படாது. “பார்த்த செய்திகள்” பகுதியில் இன்னும் பார்க்கலாம்.',
    'Choose one kind of message': 'ஒரே வகைச் செய்திகளைத் தேர்ந்தெடுங்கள்',
    'A category can be set for spending or for income messages, not both at once. Card bill payments and ATM withdrawals don’t need one.':
      'செலவு அல்லது வருமானச் செய்திகளுக்கு வகையை அமைக்கலாம், இரண்டுக்கும் ஒரே நேரத்தில் அல்ல. கார்டு பில் செலுத்துதல், ATM பணம் எடுத்தலுக்கு வகை தேவையில்லை.',
    'For 1 message': '1 செய்திக்கு',
    'For {count} messages': '{count} செய்திகளுக்கு',
    'Nothing added yet': 'இன்னும் எதுவும் சேர்க்கப்படவில்லை',
    '1 added': '1 சேர்க்கப்பட்டது',
    '{count} added': '{count} சேர்க்கப்பட்டன',
    '1 message still needs an account or category.': '1 செய்திக்கு இன்னும் கணக்கு அல்லது வகை தேவை.',
    '{count} messages still need an account or category.': '{count} செய்திகளுக்கு இன்னும் கணக்கு அல்லது வகை தேவை.',

    // Shorter forms
    'Name and icon': 'பெயர் மற்றும் ஐகான்',
    Avatar: 'அவதார்',
    'Pick a picture for your profile': 'உங்கள் சுயவிவரத்துக்கு ஒரு படத்தைத் தேர்ந்தெடுங்கள்',
    'Pick one to use instead of your photo': 'உங்கள் புகைப்படத்துக்குப் பதிலாகப் பயன்படுத்த ஒன்றைத் தேர்ந்தெடுங்கள்',
  },
};

export default bulk;
