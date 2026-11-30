import type { RecoverySummary } from './summary'

type RecoveryCopy = {
  titles: Record<RecoverySummary['level'], string>
  stopped: string
  why: string
  reasons: Record<RecoverySummary['reasons'][number], string>
  uncertainty: string
  next: string
  safety: string
  bank: string
  report: string
  spoken: string
  listen: string
  playing: string
  failed: string
  dial: string
  portal: string
  home: string
  back: string
}

export const recoveryGuidance: Record<'en-IN' | 'hi-IN', RecoveryCopy> = {
  'en-IN': {
    titles: { caution: 'Take care', warning: 'This could be a scam', critical: 'An urgent warning was raised' },
    stopped: 'Monitoring has stopped. If the call is still going, hang up.',
    why: 'Why we asked you to be careful',
    reasons: {
      authority_impersonation: 'The caller claimed to be an official.', legal_threat: 'The caller threatened arrest or legal action.',
      secrecy_isolation: 'The caller asked you to keep the call secret.', financial_manipulation: 'The caller pressured you to send money.',
      credential_theft: 'The caller asked for an OTP, PIN or private information.', urgency: 'The caller pressured you to act quickly.',
      parcel_scam: 'The caller claimed there was a problem with a parcel.', coercion: 'The caller pressured you to stay on the line.',
      cbi: 'The caller claimed to be from the CBI.', digitalArrest: 'The caller threatened a so-called digital arrest.',
      safeAccount: 'The caller asked you to send money to a so-called safe account.',
    },
    uncertainty: 'These signs suggest you should be careful. They do not prove that a scam occurred.',
    next: 'What to do now',
    safety: 'Keep your OTP, PIN and bank details private. Do not send any more money. Call someone you trust on their usual number.',
    bank: 'If you sent money or shared bank details, call your bank on its official fraud support number straight away.',
    report: 'For suspected financial cyber fraud in India, call 1930. You can also report a suspicious call on the official website.',
    spoken: 'If the call is still going, hang up. Do not share your O T P, P I N or bank details, or send money. Call someone you trust. If you sent money or shared bank details, call your bank on its official number immediately. To report suspected financial cyber fraud in India, call one nine three zero.',
    listen: 'Listen to the guidance', playing: 'Playing the guidance…', failed: 'Speech audio is unavailable. Read the instructions here.',
    dial: 'Call 1930', portal: 'Official reporting website', home: 'Back to Maata-Saayam', back: 'Back to monitoring',
  },
  'hi-IN': {
    titles: { caution: 'सावधान रहें', warning: 'यह धोखाधड़ी हो सकती है', critical: 'तुरंत ध्यान देने की चेतावनी मिली' },
    stopped: 'निगरानी बंद है। अगर कॉल अभी चल रही है, तो फ़ोन काट दें।',
    why: 'हमने सावधान रहने को क्यों कहा?',
    reasons: {
      authority_impersonation: 'फ़ोन करने वाले ने खुद को अधिकारी बताया।', legal_threat: 'फ़ोन करने वाले ने गिरफ्तारी या कानूनी कार्रवाई की धमकी दी।',
      secrecy_isolation: 'फ़ोन करने वाले ने कहा कि इस कॉल के बारे में किसी को न बताएं।', financial_manipulation: 'फ़ोन करने वाले ने पैसे भेजने का दबाव डाला।',
      credential_theft: 'फ़ोन करने वाले ने ओटीपी, पिन या निजी जानकारी माँगी।', urgency: 'फ़ोन करने वाले ने जल्दी फैसला लेने का दबाव डाला।',
      parcel_scam: 'फ़ोन करने वाले ने कहा कि किसी पार्सल में समस्या है।', coercion: 'फ़ोन करने वाले ने कॉल काटने से मना किया।',
      cbi: 'फ़ोन करने वाले ने खुद को सीबीआई से बताया।', digitalArrest: 'फ़ोन करने वाले ने तथाकथित डिजिटल गिरफ्तारी की धमकी दी।',
      safeAccount: 'फ़ोन करने वाले ने एक खाते को सुरक्षित बताकर उसमें पैसे भेजने को कहा।',
    },
    uncertainty: 'ये संकेत सावधान रहने के लिए हैं। इनसे धोखाधड़ी साबित नहीं होती।',
    next: 'अब क्या करें?',
    safety: 'अपना ओटीपी, पिन या बैंक की जानकारी किसी को न दें। और पैसे न भेजें। किसी भरोसेमंद व्यक्ति को उनके जाने-पहचाने नंबर पर फ़ोन करें।',
    bank: 'अगर आपने पैसे भेजे या बैंक की जानकारी दे दी, तो तुरंत अपने बैंक के आधिकारिक धोखाधड़ी सहायता नंबर पर फ़ोन करें।',
    report: 'भारत में ऑनलाइन वित्तीय धोखाधड़ी का शक हो, तो 1930 पर फ़ोन करें। संदिग्ध कॉल की शिकायत आधिकारिक वेबसाइट पर भी कर सकते हैं।',
    spoken: 'अगर कॉल चल रही है तो फ़ोन काट दें। अपना ओटीपी, पिन या बैंक की जानकारी किसी को न दें और पैसे न भेजें। किसी भरोसेमंद व्यक्ति को फ़ोन करें। अगर पैसे भेजे या बैंक की जानकारी दी है, तो तुरंत बैंक के आधिकारिक नंबर पर फ़ोन करें। भारत में ऑनलाइन वित्तीय धोखाधड़ी की शिकायत के लिए एक नौ तीन शून्य पर फ़ोन करें।',
    listen: 'निर्देश सुनें', playing: 'निर्देश सुनाए जा रहे हैं…', failed: 'आवाज़ उपलब्ध नहीं है। यहाँ दिए निर्देश पढ़ें।',
    dial: '1930 पर फ़ोन करें', portal: 'शिकायत की आधिकारिक वेबसाइट', home: 'माटा सायम के मुख्य पेज पर लौटें', back: 'निगरानी पर लौटें',
  },
}
