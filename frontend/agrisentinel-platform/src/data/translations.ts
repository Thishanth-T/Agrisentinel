import { SupportedLanguage } from '../types/agrisentinel';

export interface FarmerCopy {
  langName: string;
  nativeName: string;
  audioPrefix: string | null;
  speechLang: string;
  heading: string;
  subtitle: string;
  fieldLabel: string;
  statusNormal: string;
  statusAlert: string;
  statusOffline: string;
  moistureLabel: string;
  tempLabel: string;
  rainLabel: string;
  weatherLabel: string;
  evidenceLabel: string;
  listenBtn: string;
  stopBtn: string;
  explainHeading: string;
  explainNormal: string;
  explainAlert: string;
  claimNote: string;
  voiceNote: string;
}

export const FARMER_TRANSLATIONS: Record<SupportedLanguage, FarmerCopy> = {
  en: {
    langName: 'English',
    nativeName: 'English',
    audioPrefix: null,
    speechLang: 'en-IN',
    heading: 'Your Field, in Plain Words',
    subtitle: 'Designed for low-literacy, mobile-first field checks without technical jargon.',
    fieldLabel: 'Field Status',
    statusNormal: 'Conditions look steady',
    statusAlert: 'Attention needed on your plot',
    statusOffline: 'Waiting for field signal',
    moistureLabel: 'Soil Moisture',
    tempLabel: 'Air Temperature',
    rainLabel: 'Rainfall Measured',
    weatherLabel: 'District Weather',
    evidenceLabel: 'Proof Status',
    listenBtn: 'Listen to Audio Summary',
    stopBtn: 'Stop Audio',
    explainHeading: 'What this means today',
    explainNormal:
      'Your on-field sensor readings are within safe crop thresholds. Soil moisture and rainfall are recorded and signed directly from your plot.',
    explainAlert:
      'Your field crossed a weather threshold while nearby stations may show calm skies. AgriSentinel has preserved the signed proof record for review.',
    claimNote:
      'Note: Claim intent records are simulated proofs for review — not automatic bank payouts.',
    voiceNote:
      'Browser speech preview active for English. Pre-recorded audio clips are available for Tamil, Telugu, and Hindi.',
  },
  ta: {
    langName: 'Tamil',
    nativeName: 'தமிழ்',
    audioPrefix: 'ta',
    speechLang: 'ta-IN',
    heading: 'உங்கள் நிலத்தின் நேரடி நிலை',
    subtitle: 'தொழில்நுட்ப சொற்கள் இன்றி எளிய தமிழில் வயலின் பாதுகாப்பு தகவல்.',
    fieldLabel: 'வயல் நிலை',
    statusNormal: 'பயிர் சூழல் சீராக உள்ளது',
    statusAlert: 'கவனம் தேவை — வரம்பு மீறப்பட்டது',
    statusOffline: 'சாதன இணைப்பு காத்திருக்கிறது',
    moistureLabel: 'மண் ஈரப்பதம்',
    tempLabel: 'வெப்பநிலை',
    rainLabel: 'பதிவான மழை',
    weatherLabel: 'மாவட்ட வானிலை',
    evidenceLabel: 'சான்று நிலை',
    listenBtn: 'தமிழ் குரல் செய்தியை கேட்க',
    stopBtn: 'நிறுத்து',
    explainHeading: 'இன்று இதன் பொருள்',
    explainNormal:
      'உங்கள் நிலத்தின் ஈரப்பதம் மற்றும் வெப்பநிலை பாதுகாப்பான அளவில் உள்ளன. அனைத்து தரவும் டிஜிட்டல் கையொப்பத்துடன் பாதுகாக்கப்பட்டுள்ளது.',
    explainAlert:
      'தூரத்து வானிலை நிலையம் சாதாரணமாக காட்டினாலும், உங்கள் வயலில் தீவிர வானிலை மாற்றம் பதிவாகியுள்ளது. ஆதார பதிவு சேமிக்கப்பட்டுள்ளது.',
    claimNote:
      'குறிப்பு: இது காப்பீட்டு மதிப்பாய்வுக்கான மாதிரி கோரிக்கை பதிவு மட்டுமே — நேரடி வங்கி பணப்பரிமாற்றம் அல்ல.',
    voiceNote: 'முன்கூட்டியே பதிவு செய்யப்பட்ட தமிழ் MP3 குரல் கோப்பு / பின்புல TTS இணைப்பு.',
  },
  te: {
    langName: 'Telugu',
    nativeName: 'తెలుగు',
    audioPrefix: 'te',
    speechLang: 'te-IN',
    heading: 'మీ పొలం యొక్క ప్రత్యక్ష స్థితి',
    subtitle: 'సాంకేతిక పదాలు లేకుండా సులభమైన తెలుగులో మీ పొలం వివరాలు.',
    fieldLabel: 'పొలం స్థితి',
    statusNormal: 'పంట పరిస్థితి సాధారణంగా ఉంది',
    statusAlert: 'జాగ్రత్త అవసరం — పరిమితి దాటింది',
    statusOffline: 'సెన్సార్ సిగ్నల్ కోసం వేచి ఉంది',
    moistureLabel: 'నేల తేమ',
    tempLabel: 'ఉష్ణోగ్రత',
    rainLabel: 'నమోదైన వర్షపాతం',
    weatherLabel: 'జిల్లా వాతావరణం',
    evidenceLabel: 'ఆధార స్థితి',
    listenBtn: 'తెలుగు ఆడియో సందేశం వినండి',
    stopBtn: 'ఆపండి',
    explainHeading: 'ఈరోజు దీని అర్థం',
    explainNormal:
      'మీ పొలం లోని నేల తేమ మరియు ఉష్ణోగ్రత సురక్షిత పరిధిలో ఉన్నాయి. అన్ని వివరాలు డిజిటల్ సంతకంతో భద్రపరచబడ్డాయి.',
    explainAlert:
      'దూరంగా ఉన్న వాతావరణ కేంద్రం సాధారణంగా చూపినా, మీ పొలంలో తీవ్ర మార్పు నమోదైంది. ధృవీకరించిన ఆధారం భద్రపరచబడింది.',
    claimNote:
      'గమనిక: ఇది పరిశీలన కోసం రూపొందించిన నమూనా క్లెయిమ్ రికార్డ్ మాత్రమే — నేరుగా బ్యాంక్ చెల్లింపు కాదు.',
    voiceNote: 'తెలుగు MP3 ఆడియో ఫైల్ / బ్యాకెండ్ TTS సేవ అందుబాటులో ఉంది.',
  },
  hi: {
    langName: 'Hindi',
    nativeName: 'हिन्दी',
    audioPrefix: 'hi',
    speechLang: 'hi-IN',
    heading: 'आपके खेत की सीधी स्थिति',
    subtitle: 'बिना तकनीकी शब्दों के सरल हिन्दी में अपने खेत की प्रमाणित जानकारी।',
    fieldLabel: 'खेत की स्थिति',
    statusNormal: 'स्थिति सामान्य है',
    statusAlert: 'ध्यान आवश्यक — सीमा पार हुई',
    statusOffline: 'सेंसर सिग्नल की प्रतीक्षा',
    moistureLabel: 'मिट्टी की नमी',
    tempLabel: 'तापमान',
    rainLabel: 'दर्ज वर्षा',
    weatherLabel: 'ज़िले का मौसम',
    evidenceLabel: 'प्रमाण स्थिति',
    listenBtn: 'हिन्दी ऑडियो संदेश सुनें',
    stopBtn: 'रोकें',
    explainHeading: 'आज इसका अर्थ',
    explainNormal:
      'आपके खेत की नमी और तापमान सुरक्षित सीमा में हैं। सभी रीडिंग डिजिटल हस्ताक्षर के साथ सुरक्षित दर्ज की गई हैं।',
    explainAlert:
      'दूर के मौसम केंद्र में सामान्य स्थिति होने पर भी आपके खेत में मौसम सीमा पार हुई है। प्रमाणित रिकॉर्ड सुरक्षित कर लिया गया है।',
    claimNote:
      'नोट: यह केवल समीक्षा हेतु नमूना दावा रिकॉर्ड है — सीधा बैंक भुगतान नहीं।',
    voiceNote: 'हिन्दी MP3 ऑडियो फ़ाइल / बैकएंड TTS सेवा उपलब्ध है।',
  },
};
