import type { StringTable } from './types';

/** Analytics insights and drill-downs, SMS auto-categorize rules, and smaller Home and Settings bits. */
const insights: StringTable = {
  hi: {
    // Analytics
    Insights: 'जानकारी',
    'Nothing recorded that day.': 'उस दिन कुछ दर्ज नहीं हुआ।',
    'Tap a category to see what’s inside it.': 'अंदर क्या है देखने के लिए किसी श्रेणी पर टैप करें।',
    'No subcategory': 'कोई उप-श्रेणी नहीं',
    'Biggest expenses': 'सबसे बड़े खर्च',
    'Biggest income': 'सबसे बड़ी आय',
    'See all {count} in History': 'इतिहास में सभी {count} देखें',
    'Category over time': 'समय के साथ श्रेणी',
    'Average {average} a month. Most in {month}: {amount}.': 'औसतन {average} हर महीने। सबसे ज़्यादा {month} में: {amount}।',
    'No spending here in the last 12 months.': 'पिछले 12 महीनों में यहाँ कोई खर्च नहीं।',
    'You spent {percent}% less than the period before.': 'आपने पिछली अवधि से {percent}% कम खर्च किया।',
    'You spent {percent}% more than the period before.': 'आपने पिछली अवधि से {percent}% ज़्यादा खर्च किया।',
    'About the same as the period before.': 'पिछली अवधि जितना ही।',
    '{category} is {percent}% of your spending.': 'आपके खर्च का {percent}% {category} पर है।',
    'Your biggest day was {date}: {amount}.': 'सबसे ज़्यादा खर्च {date} को हुआ: {amount}।',
    'Weekends cost {times}× a weekday.': 'सप्ताहांत का खर्च आम दिन से {times} गुना है।',
    'Weekdays cost {times}× a weekend day.': 'आम दिनों का खर्च सप्ताहांत से {times} गुना है।',
    '1 day with no spending.': '1 दिन कोई खर्च नहीं।',
    '{count} days with no spending.': '{count} दिन कोई खर्च नहीं।',

    // Auto-categorize
    'Auto-categorize': 'अपने-आप श्रेणी',
    'Auto-categorize bank messages': 'बैंक मैसेज की श्रेणी अपने-आप चुनें',
    'Pick a category from the merchant name, so most messages are ready to add in one tap.':
      'व्यापारी के नाम से श्रेणी चुनी जाती है, ताकि ज़्यादातर मैसेज एक टैप में जोड़े जा सकें।',
    'Your rules': 'आपके नियम',
    'Checked first. For example, “Uber” → Daily commute instead of Taxi.': 'सबसे पहले देखे जाते हैं। जैसे, “Uber” → टैक्सी की जगह रोज़ का सफ़र।',
    'Add a rule': 'नियम जोड़ें',
    'Learned from you': 'आपसे सीखा',
    'What you picked before for these merchants. Tap to change or forget one.': 'इन व्यापारियों के लिए आपने पहले जो चुना था। बदलने या भुलाने के लिए टैप करें।',
    'Built-in': 'पहले से मौजूद',
    'Common merchants SpendTrak knows. Tap a group to send it to another category.': 'आम व्यापारी जिन्हें SpendTrak जानता है। किसी समूह को दूसरी श्रेणी में भेजने के लिए टैप करें।',
    changed: 'बदला गया',
    'New rule': 'नया नियम',
    'Edit rule': 'नियम बदलें',
    'Delete rule': 'नियम हटाएँ',
    'Use the default': 'डिफ़ॉल्ट इस्तेमाल करें',
    'Forget this merchant': 'इस व्यापारी को भूल जाएँ',
    'When the merchant name has': 'जब व्यापारी के नाम में हो',
    'e.g. Uber': 'जैसे Uber',
    'On · 1 rule of your own': 'चालू · आपका 1 नियम',
    'On · {count} rules of your own': 'चालू · आपके {count} नियम',

    // Home and Settings
    'You’re looking at sample data. Remove it when you’re ready to add your own.': 'आप सैंपल डेटा देख रहे हैं। अपना डेटा जोड़ने को तैयार हों तो इसे हटा दें।',
    'Remove “{search}”?': '“{search}” हटाएँ?',
    'It won’t show in your recent searches.': 'यह हाल की खोजों में नहीं दिखेगा।',
  },
  ta: {
    // Analytics
    Insights: 'நுண்ணறிவுகள்',
    'Nothing recorded that day.': 'அன்று எதுவும் பதிவாகவில்லை.',
    'Tap a category to see what’s inside it.': 'உள்ளே என்ன உள்ளது என்று பார்க்க ஒரு வகையைத் தட்டவும்.',
    'No subcategory': 'துணை வகை இல்லை',
    'Biggest expenses': 'பெரிய செலவுகள்',
    'Biggest income': 'பெரிய வருமானம்',
    'See all {count} in History': 'வரலாற்றில் அனைத்து {count}-ஐயும் பார்',
    'Category over time': 'காலப்போக்கில் வகை',
    'Average {average} a month. Most in {month}: {amount}.': 'மாதம் சராசரி {average}. அதிகம் {month}-இல்: {amount}.',
    'No spending here in the last 12 months.': 'கடந்த 12 மாதங்களில் இங்கே செலவு இல்லை.',
    'You spent {percent}% less than the period before.': 'முந்தைய காலத்தை விட {percent}% குறைவாகச் செலவழித்தீர்கள்.',
    'You spent {percent}% more than the period before.': 'முந்தைய காலத்தை விட {percent}% அதிகமாகச் செலவழித்தீர்கள்.',
    'About the same as the period before.': 'முந்தைய காலத்தைப் போலவே.',
    '{category} is {percent}% of your spending.': 'உங்கள் செலவில் {percent}% {category}.',
    'Your biggest day was {date}: {amount}.': 'அதிகம் செலவான நாள் {date}: {amount}.',
    'Weekends cost {times}× a weekday.': 'வார இறுதி நாட்கள் வார நாளை விட {times} மடங்கு செலவு.',
    'Weekdays cost {times}× a weekend day.': 'வார நாட்கள் வார இறுதியை விட {times} மடங்கு செலவு.',
    '1 day with no spending.': '1 நாள் செலவே இல்லை.',
    '{count} days with no spending.': '{count} நாட்கள் செலவே இல்லை.',

    // Auto-categorize
    'Auto-categorize': 'தானியங்கு வகைப்படுத்தல்',
    'Auto-categorize bank messages': 'வங்கிச் செய்திகளைத் தானாக வகைப்படுத்து',
    'Pick a category from the merchant name, so most messages are ready to add in one tap.':
      'வணிகர் பெயரிலிருந்து வகை தேர்ந்தெடுக்கப்படும், எனவே பெரும்பாலான செய்திகளை ஒரே தட்டில் சேர்க்கலாம்.',
    'Your rules': 'உங்கள் விதிகள்',
    'Checked first. For example, “Uber” → Daily commute instead of Taxi.': 'முதலில் சரிபார்க்கப்படும். எ.கா., “Uber” → டாக்ஸிக்குப் பதில் தினசரிப் பயணம்.',
    'Add a rule': 'விதியைச் சேர்',
    'Learned from you': 'உங்களிடமிருந்து கற்றது',
    'What you picked before for these merchants. Tap to change or forget one.': 'இந்த வணிகர்களுக்கு முன்பு நீங்கள் தேர்ந்தெடுத்தவை. மாற்ற அல்லது மறக்க தட்டவும்.',
    'Built-in': 'உள்ளமைந்தவை',
    'Common merchants SpendTrak knows. Tap a group to send it to another category.': 'SpendTrak அறிந்த பொதுவான வணிகர்கள். ஒரு குழுவை வேறு வகைக்கு அனுப்ப தட்டவும்.',
    changed: 'மாற்றப்பட்டது',
    'New rule': 'புதிய விதி',
    'Edit rule': 'விதியைத் திருத்து',
    'Delete rule': 'விதியை நீக்கு',
    'Use the default': 'இயல்புநிலையைப் பயன்படுத்து',
    'Forget this merchant': 'இந்த வணிகரை மற',
    'When the merchant name has': 'வணிகர் பெயரில் இருந்தால்',
    'e.g. Uber': 'எ.கா. Uber',
    'On · 1 rule of your own': 'இயக்கத்தில் · உங்கள் 1 விதி',
    'On · {count} rules of your own': 'இயக்கத்தில் · உங்கள் {count} விதிகள்',

    // Home and Settings
    'You’re looking at sample data. Remove it when you’re ready to add your own.': 'நீங்கள் மாதிரித் தரவைப் பார்க்கிறீர்கள். உங்கள் தரவைச் சேர்க்கத் தயாரானதும் இதை நீக்குங்கள்.',
    'Remove “{search}”?': '“{search}”-ஐ நீக்கவா?',
    'It won’t show in your recent searches.': 'இது சமீபத்திய தேடல்களில் காட்டப்படாது.',
  },
};

export default insights;
